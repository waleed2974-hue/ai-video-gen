import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { BrowserWindow } from 'electron';
import {
  computePercent,
  createInitialSteps,
  type PipelineProgress,
  type PipelineStepId,
  type VoicePreviewInput,
  type VoicePreviewResult,
} from '../../../shared/pipeline';
import { CONTENT_TYPE_LABELS, type Project } from '../../../shared/projects';
import type { ProjectRepository } from '../project-repository';
import type { ProviderManager } from '../provider-manager';
import { makeCaptions, toSrt } from './captions';
import { fetchSceneMedia } from './media';
import { burnCaptions, concatAudio, concatScenes, padVoice, renderScene } from './render';
import { generateScript } from './script';
import { ffmpegPath, mediaDuration, PipelineCancelled, throwIfCancelled } from './tools';
import { resetFfmpegCache } from '../ffmpeg-locator';
import { detectSpokenLanguage, synthesizeVoice } from './voice';

interface Job {
  controller: AbortController;
  progress: PipelineProgress;
  lastEmit: number;
}

export interface PipelinePaths {
  /** Temporary working folders, one per project. */
  workRoot: string;
  /** Where finished videos are saved (Videos\ReelForge). */
  outputRoot: string;
  /** Short voice previews for Voice Studio. */
  previewRoot: string;
}

const SCENE_PAD_SECONDS = 0.3;
const LAST_SCENE_PAD_SECONDS = 0.8;

function safeFileName(title: string): string {
  const cleaned = title
    .normalize('NFC')
    .replace(/[^\p{L}\p{N} _-]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  return cleaned || 'ReelForge video';
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Runs the full free video pipeline for a project:
 * script → voice → stock media → captions → render.
 *
 * Only one video is made at a time. Progress is pushed to the window on the
 * 'pipeline:progress' channel and the final state is saved on the project.
 */
export class VideoPipeline {
  private jobs = new Map<string, Job>();
  private finished = new Map<string, PipelineProgress>();

  constructor(
    private readonly repository: ProjectRepository,
    private readonly providers: ProviderManager,
    private readonly getWindow: () => BrowserWindow | null,
    private readonly paths: PipelinePaths,
  ) {}

  /** Projects left in "processing" by a crash or app close are marked failed. */
  async recoverInterrupted(): Promise<void> {
    for (const project of await this.repository.list()) {
      if (project.status === 'processing') {
        await this.repository.update(project.id, {
          status: 'failed',
          errorMessage: 'ReelForge was closed while this video was being made. Press "Make video" to try again.',
        });
      }
    }
    await rm(this.paths.workRoot, { recursive: true, force: true }).catch(() => undefined);
  }

  isRunning(): boolean {
    return this.jobs.size > 0;
  }

  getStatus(projectId: string): PipelineProgress | null {
    return this.jobs.get(projectId)?.progress ?? this.finished.get(projectId) ?? null;
  }

  async start(projectId: string): Promise<PipelineProgress> {
    const project = await this.repository.get(projectId);
    if (!project) throw new Error('Project not found.');

    const running = [...this.jobs.keys()][0];
    if (running) {
      throw new Error(
        running === projectId
          ? 'This video is already being made.'
          : 'Another video is being made. Wait for it to finish or cancel it first.',
      );
    }

    const job: Job = {
      controller: new AbortController(),
      lastEmit: 0,
      progress: {
        projectId,
        running: true,
        percent: 0,
        message: 'Starting…',
        steps: createInitialSteps(),
        error: null,
        outputPath: null,
        updatedAt: new Date().toISOString(),
      },
    };
    this.jobs.set(projectId, job);
    this.finished.delete(projectId);

    await this.repository.update(projectId, { status: 'processing', errorMessage: null });
    this.emit(job, true);

    void this.run(project, job);
    return job.progress;
  }

  cancel(projectId: string): boolean {
    const job = this.jobs.get(projectId);
    if (!job) return false;
    job.controller.abort();
    return true;
  }

  cancelAll(): void {
    for (const job of this.jobs.values()) job.controller.abort();
  }

  /** Resolve a reelforge-media:// request to a local file, or null. */
  async resolveMediaFile(kind: string, id: string): Promise<string | null> {
    if (kind === 'video') {
      const project = await this.repository.get(id);
      return project?.outputPath ?? null;
    }
    if (kind === 'preview' && /^[0-9a-f-]{36}$/.test(id)) {
      return path.join(this.paths.previewRoot, `${id}.wav`);
    }
    return null;
  }

  /** Short voice sample for Voice Studio, using the same engines as the pipeline. */
  async previewVoice(input: VoicePreviewInput): Promise<VoicePreviewResult> {
    await mkdir(this.paths.previewRoot, { recursive: true });

    // Keep the preview folder small.
    const old = await readdir(this.paths.previewRoot).catch(() => [] as string[]);
    for (const name of old) {
      await rm(path.join(this.paths.previewRoot, name), { force: true }).catch(() => undefined);
    }

    const id = randomUUID();
    const workDir = path.join(this.paths.previewRoot, `${id}-work`);
    await mkdir(workDir, { recursive: true });
    const controller = new AbortController();

    try {
      const result = await synthesizeVoice(this.providers, {
        text: input.text.slice(0, 1000),
        gender: input.voice,
        language: input.language,
        outFile: path.join(this.paths.previewRoot, `${id}.wav`),
        workDir,
        signal: controller.signal,
      });
      return { url: `reelforge-media://preview/${id}`, provider: result.provider };
    } finally {
      await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  // ---------------------------------------------------------------------------

  private emit(job: Job, force = false): void {
    const now = Date.now();
    if (!force && now - job.lastEmit < 250) return;
    job.lastEmit = now;
    job.progress.percent = computePercent(job.progress.steps);
    job.progress.updatedAt = new Date().toISOString();

    const window = this.getWindow();
    if (window && !window.isDestroyed()) {
      window.webContents.send('pipeline:progress', job.progress);
    }
  }

  private step(job: Job, id: PipelineStepId) {
    const state = job.progress.steps.find((s) => s.id === id)!;
    return {
      start: (message: string) => {
        state.status = 'running';
        state.progress = 0;
        job.progress.message = message;
        this.emit(job, true);
      },
      progress: (fraction: number, message?: string) => {
        state.progress = Math.min(1, Math.max(0, fraction));
        if (message) job.progress.message = message;
        this.emit(job);
      },
      done: (detail: string) => {
        state.status = 'done';
        state.progress = 1;
        state.detail = detail;
        this.emit(job, true);
      },
      fail: (detail: string) => {
        state.status = 'failed';
        state.detail = detail;
      },
    };
  }

  private async run(project: Project, job: Job): Promise<void> {
    const signal = job.controller.signal;
    const workDir = path.join(this.paths.workRoot, project.id);
    const providersUsed = new Set<string>();
    const warnings: string[] = [];
    let currentStep: PipelineStepId = 'script';

    try {
      await rm(workDir, { recursive: true, force: true });
      await mkdir(workDir, { recursive: true });

      // Fail fast with a clear message if FFmpeg is missing.
      resetFfmpegCache();
      await ffmpegPath();

      // 1. Script -------------------------------------------------------------
      currentStep = 'script';
      const scriptStep = this.step(job, 'script');
      scriptStep.start('Writing the script…');
      const script = await generateScript(this.providers, project, signal);
      warnings.push(...script.warnings);
      providersUsed.add(script.provider);
      const scenes = script.scenes;
      await this.repository.update(project.id, { scenes });
      scriptStep.done(`${script.provider} · ${scenes.length} scenes`);

      // 2. Voice --------------------------------------------------------------
      currentStep = 'voice';
      const voiceStep = this.step(job, 'voice');
      voiceStep.start('Recording the voice-over…');
      const paddedVoices: string[] = [];
      const durations: number[] = [];
      const voiceEngines = new Set<string>();
      let preferredEngine: string | undefined;

      for (const [index, scene] of scenes.entries()) {
        throwIfCancelled(signal);
        voiceStep.progress(index / scenes.length, `Recording voice ${index + 1} of ${scenes.length}…`);
        const raw = path.join(workDir, `voice_${index}.wav`);
        const result = await synthesizeVoice(
          this.providers,
          { text: scene.narration, gender: project.voice, language: project.language, outFile: raw, workDir, signal },
          preferredEngine,
        );
        preferredEngine = result.provider;
        voiceEngines.add(result.provider);
        warnings.push(...result.warnings);

        const length = await mediaDuration(raw, signal);
        const pad = index === scenes.length - 1 ? LAST_SCENE_PAD_SECONDS : SCENE_PAD_SECONDS;
        const padded = path.join(workDir, `voice_${index}_pad.wav`);
        durations.push(await padVoice(raw, padded, length, pad, signal));
        paddedVoices.push(padded);
      }
      voiceEngines.forEach((engine) => providersUsed.add(engine));
      const totalSeconds = durations.reduce((a, b) => a + b, 0);
      voiceStep.done(`${[...voiceEngines].join(', ')} · ${Math.round(totalSeconds)}s`);

      // 3. Stock media ----------------------------------------------------------
      currentStep = 'media';
      const mediaStep = this.step(job, 'media');
      mediaStep.start('Finding stock videos…');
      const media = await fetchSceneMedia(
        this.providers,
        scenes.map((s) => s.search),
        CONTENT_TYPE_LABELS[project.contentType].toLowerCase(),
        workDir,
        signal,
        (done, total) => mediaStep.progress(done / total, `Downloaded clip ${done} of ${total}…`),
      );
      warnings.push(...media.warnings);
      media.providers.forEach((p) => providersUsed.add(p));
      const clipCount = media.media.filter((m) => m.file).length;
      mediaStep.done(
        clipCount > 0
          ? `${media.providers.join(', ')} · ${clipCount} of ${scenes.length} clips`
          : 'No stock clips · plain backgrounds',
      );

      // 4. Captions -------------------------------------------------------------
      currentStep = 'captions';
      const captionStep = this.step(job, 'captions');
      captionStep.start('Making captions…');
      const fullVoice = path.join(workDir, 'voice_full.wav');
      await concatAudio(paddedVoices, fullVoice, signal);
      const captions = await makeCaptions(this.providers, {
        narrations: scenes.map((s) => s.narration),
        durations,
        audioFile: fullVoice,
        spokenLanguage: detectSpokenLanguage(scenes.map((s) => s.narration).join(' '), project.language),
        voiceIsSilent: voiceEngines.has('Silent (no voice available)'),
        signal,
      });
      warnings.push(...captions.warnings);
      providersUsed.add(captions.provider);
      await writeFile(path.join(workDir, 'captions.srt'), toSrt(captions.cues), 'utf8');
      captionStep.done(`${captions.provider} · ${captions.cues.length} lines`);

      // 5. Render ----------------------------------------------------------------
      currentStep = 'render';
      const renderStep = this.step(job, 'render');
      renderStep.start('Rendering scenes…');
      const sceneFiles: string[] = [];
      for (const [index] of scenes.entries()) {
        throwIfCancelled(signal);
        renderStep.progress((index / scenes.length) * 0.6, `Rendering scene ${index + 1} of ${scenes.length}…`);
        const output = path.join(workDir, `scene_${index}.mp4`);
        await renderScene({
          index,
          clip: media.media[index]?.file ?? null,
          voice: paddedVoices[index],
          duration: durations[index],
          output,
          signal,
        });
        sceneFiles.push(output);
      }

      renderStep.progress(0.62, 'Joining scenes…');
      await concatScenes(sceneFiles, workDir, path.join(workDir, 'joined.mp4'), signal);

      await mkdir(this.paths.outputRoot, { recursive: true });
      const baseName = `${safeFileName(project.title)} - ${project.id.slice(0, 8)}`;
      const outputPath = path.join(this.paths.outputRoot, `${baseName}.mp4`);
      const captionsPath = path.join(this.paths.outputRoot, `${baseName}.srt`);

      renderStep.progress(0.65, 'Adding captions and finishing…');
      const burned = await burnCaptions({
        workDir,
        input: 'joined.mp4',
        srtName: 'captions.srt',
        output: outputPath,
        totalSeconds,
        signal,
        onProgress: (fraction) => renderStep.progress(0.65 + fraction * 0.35),
      });
      if (!burned) warnings.push('This FFmpeg build cannot draw captions; they were saved as a separate .srt file.');
      await copyFile(path.join(workDir, 'captions.srt'), captionsPath);

      const size = (await stat(outputPath)).size;
      renderStep.done(`MP4 · ${Math.round(totalSeconds)}s · ${(size / 1024 / 1024).toFixed(1)} MB`);

      // Done ------------------------------------------------------------------------
      await this.repository.update(project.id, {
        status: 'ready',
        outputPath,
        captionsPath,
        errorMessage: null,
        generatedAt: new Date().toISOString(),
        videoDuration: Math.round(totalSeconds * 10) / 10,
        providersUsed: [...providersUsed],
      });

      if (warnings.length) console.warn(`ReelForge: video made with notes:\n- ${warnings.join('\n- ')}`);

      job.progress.running = false;
      job.progress.outputPath = outputPath;
      job.progress.message = 'Your video is ready!';
      this.emit(job, true);
    } catch (error) {
      const cancelled = error instanceof PipelineCancelled || signal.aborted;
      const message = cancelled ? 'Video creation was cancelled.' : errorText(error);
      this.step(job, currentStep).fail(message);

      await this.repository
        .update(project.id, { status: cancelled ? 'draft' : 'failed', errorMessage: cancelled ? null : message })
        .catch(() => undefined);

      if (!cancelled) console.error('ReelForge video pipeline failed:', message);

      job.progress.running = false;
      job.progress.error = message;
      job.progress.message = message;
      this.emit(job, true);
    } finally {
      this.finished.set(project.id, job.progress);
      this.jobs.delete(project.id);
      await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}
