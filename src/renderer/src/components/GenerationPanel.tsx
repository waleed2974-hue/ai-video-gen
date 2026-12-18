import { useEffect } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Clapperboard,
  ExternalLink,
  FolderOpen,
  Loader2,
  MinusCircle,
  RotateCcw,
  Sparkles,
  Square,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  createInitialSteps,
  projectVideoUrl,
  type PipelineStepState,
} from '@shared/pipeline';
import type { Project } from '@shared/projects';
import { usePipelineStore } from '../stores/pipeline-store';
import { useProvidersStore } from '../stores/providers-store';

function StepIcon({ step }: { step: PipelineStepState }) {
  switch (step.status) {
    case 'running':
      return <Loader2 className="size-4 animate-spin text-ember-soft" />;
    case 'done':
      return <CheckCircle2 className="size-4 text-mint" />;
    case 'failed':
      return <XCircle className="size-4 text-coral" />;
    case 'skipped':
      return <MinusCircle className="size-4 text-subtle" />;
    default:
      return <Circle className="size-4 text-subtle" />;
  }
}

export function GenerationPanel({ project }: { project: Project }) {
  const progress = usePipelineStore((state) => state.progress[project.id]);
  const error = usePipelineStore((state) => state.error);
  const start = usePipelineStore((state) => state.start);
  const cancel = usePipelineStore((state) => state.cancel);
  const refresh = usePipelineStore((state) => state.refresh);
  const openVideo = usePipelineStore((state) => state.openVideo);
  const showInFolder = usePipelineStore((state) => state.showInFolder);
  const clearError = usePipelineStore((state) => state.clearError);
  const installFfmpeg = useProvidersStore((state) => state.installFfmpeg);
  const isInstallingFfmpeg = useProvidersStore((state) => state.isInstallingFfmpeg);

  async function installAndRetry() {
    const result = await installFfmpeg();
    if (result.ok) await start(project.id);
  }

  useEffect(() => {
    void refresh(project.id);
  }, [project.id, refresh]);

  const running = progress?.running ?? project.status === 'processing';
  const isReady = !running && project.status === 'ready' && Boolean(project.outputPath);
  const failed = !running && project.status === 'failed';
  const steps = progress?.steps ?? createInitialSteps();
  const showSteps = Boolean(progress) || running;

  return (
    <section className="panel overflow-hidden" data-testid="generation-panel">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/60 px-5 py-4">
        <div>
          <p className="eyebrow">Production</p>
          <h2 className="section-title mt-1">
            {running ? 'Making your video…' : isReady ? 'Your video is ready' : 'Make the video'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {running ? (
            <button
              type="button"
              className="btn btn-secondary h-9 text-[11px]"
              onClick={() => void cancel(project.id)}
              data-testid="cancel-generation"
            >
              <Square className="size-3.5" />
              Cancel
            </button>
          ) : (
            <button
              type="button"
              className={`btn h-9 text-[11px] ${isReady ? 'btn-ghost' : 'btn-primary'}`}
              onClick={() => void start(project.id)}
              data-testid="start-generation"
            >
              {isReady || failed ? <RotateCcw className="size-3.5" /> : <Sparkles className="size-3.5" />}
              {isReady ? 'Make again' : failed ? 'Try again' : 'Make video'}
            </button>
          )}
        </div>
      </div>

      <div className="p-5">
        {error ? (
          <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-coral/25 bg-coral/[0.06] p-3" role="alert">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-coral" />
            <p className="flex-1 text-[11px] leading-5 text-muted">{error}</p>
            <button type="button" className="text-[10px] text-subtle hover:text-ink" onClick={clearError}>
              Dismiss
            </button>
          </div>
        ) : null}

        {failed && project.errorMessage ? (
          <div className="mb-4 rounded-lg border border-coral/25 bg-coral/[0.06] p-3" data-testid="generation-error">
            <p className="text-[12px] font-semibold text-ink">The video could not be made</p>
            <p className="mt-1 text-[11px] leading-5 text-muted">{project.errorMessage}</p>
            {/FFmpeg was not found|FFmpeg is not installed/.test(project.errorMessage) ? (
              <button
                type="button"
                className="btn btn-primary mt-3 h-9 text-[11px]"
                onClick={() => void installAndRetry()}
                disabled={isInstallingFfmpeg}
              >
                {isInstallingFfmpeg ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
                {isInstallingFfmpeg ? 'Installing FFmpeg… (1–2 min)' : 'Install FFmpeg and make the video'}
              </button>
            ) : null}
            <br />
            <Link to="/settings" className="mt-2 inline-flex items-center gap-1 text-[11px] text-ember-soft hover:underline">
              Check providers in Settings <ExternalLink className="size-3" />
            </Link>
          </div>
        ) : null}

        {isReady ? (
          <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
            <video
              key={project.generatedAt ?? project.outputPath ?? ''}
              src={projectVideoUrl(project.id, project.generatedAt)}
              controls
              playsInline
              className="aspect-[9/16] w-full rounded-xl border border-line bg-black object-contain"
              data-testid="video-player"
            />
            <div className="min-w-0 space-y-3">
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary h-9 text-[11px]" onClick={() => void openVideo(project.id)}>
                  <Clapperboard className="size-3.5" />
                  Open video
                </button>
                <button type="button" className="btn btn-secondary h-9 text-[11px]" onClick={() => void showInFolder(project.id)}>
                  <FolderOpen className="size-3.5" />
                  Show in folder
                </button>
              </div>
              <p className="break-all text-[10px] leading-4 text-subtle" title={project.outputPath ?? ''}>
                Saved to {project.outputPath}
                {project.videoDuration ? ` · ${Math.round(project.videoDuration)}s` : ''}
              </p>
              {project.providersUsed?.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {project.providersUsed.map((name) => (
                    <span
                      key={name}
                      className="rounded-full border border-line bg-white/[0.03] px-2 py-0.5 text-[10px] text-muted"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              ) : null}
              {project.scenes?.length ? <ScriptPreview project={project} /> : null}
            </div>
          </div>
        ) : null}

        {!isReady && !showSteps && !failed ? (
          <p className="mb-4 text-[12px] leading-6 text-muted">
            ReelForge will write a script, record a voice-over, find matching stock videos, add
            captions and render a 9:16 MP4 — using only free services. Set them up once in{' '}
            <Link to="/settings" className="text-ember-soft hover:underline">Settings</Link>; anything
            missing falls back to a free built-in option.
          </p>
        ) : null}

        {showSteps && !isReady ? (
          <>
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="min-w-0 truncate text-[12px] text-ink" data-testid="generation-message">
                {progress?.message ?? 'Starting…'}
              </p>
              <span className="text-[12px] font-semibold tabular-nums text-ink">{progress?.percent ?? 0}%</span>
            </div>
            <div className="mb-4 h-2 overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-ember transition-[width] duration-300"
                style={{ width: `${progress?.percent ?? 0}%` }}
              />
            </div>
            <ol className="space-y-2" data-testid="generation-steps">
              {steps.map((step) => (
                <li
                  key={step.id}
                  className="flex items-start gap-3 rounded-lg border border-line/60 bg-white/[0.02] px-3 py-2.5"
                >
                  <span className="mt-0.5">
                    <StepIcon step={step} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-medium text-ink">{step.label}</p>
                    {step.detail ? (
                      <p className={`mt-0.5 text-[10px] leading-4 ${step.status === 'failed' ? 'text-coral' : 'text-subtle'}`}>
                        {step.detail}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          </>
        ) : null}
      </div>
    </section>
  );
}

function ScriptPreview({ project }: { project: Project }) {
  return (
    <details className="rounded-lg border border-line/60 bg-white/[0.02] px-3 py-2">
      <summary className="cursor-pointer text-[11px] text-muted">
        Script ({project.scenes!.length} scenes)
      </summary>
      <ol className="mt-2 space-y-2">
        {project.scenes!.map((scene, index) => (
          <li key={index} className="text-[11px] leading-5 text-ink/85">
            <span className="mr-1.5 text-subtle">{index + 1}.</span>
            {scene.narration}
            <span className="ml-1.5 text-[10px] text-subtle">[{scene.search}]</span>
          </li>
        ))}
      </ol>
    </details>
  );
}
