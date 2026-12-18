/**
 * Shared types for the video generation pipeline.
 *
 * Flow: script → voice → stock media → captions → render (FFmpeg).
 * Every step uses free providers first and has a free built-in fallback, so a
 * video is always produced as long as FFmpeg is installed.
 */

export const PIPELINE_STEPS = ['script', 'voice', 'media', 'captions', 'render'] as const;

export type PipelineStepId = (typeof PIPELINE_STEPS)[number];

export type PipelineStepStatus = 'pending' | 'running' | 'done' | 'skipped' | 'failed';

export const PIPELINE_STEP_LABELS: Record<PipelineStepId, string> = {
  script: 'Write script',
  voice: 'Record voice-over',
  media: 'Find stock videos',
  captions: 'Make captions',
  render: 'Render video',
};

/** Relative weight of each step for the overall progress bar (sums to 100). */
export const PIPELINE_STEP_WEIGHTS: Record<PipelineStepId, number> = {
  script: 10,
  voice: 25,
  media: 25,
  captions: 10,
  render: 30,
};

export interface PipelineStepState {
  id: PipelineStepId;
  label: string;
  status: PipelineStepStatus;
  /** Short human-readable detail, e.g. "Groq · 8 scenes" or the error text. */
  detail: string | null;
  /** 0–1 progress inside the step. */
  progress: number;
}

export interface PipelineProgress {
  projectId: string;
  running: boolean;
  /** 0–100 overall. */
  percent: number;
  message: string;
  steps: PipelineStepState[];
  error: string | null;
  outputPath: string | null;
  updatedAt: string;
}

export interface VoicePreviewInput {
  text: string;
  voice: 'male' | 'female';
  language: string;
}

export interface VoicePreviewResult {
  /** reelforge-media:// URL the renderer can play. */
  url: string;
  provider: string;
}

export function createInitialSteps(): PipelineStepState[] {
  return PIPELINE_STEPS.map((id) => ({
    id,
    label: PIPELINE_STEP_LABELS[id],
    status: 'pending',
    detail: null,
    progress: 0,
  }));
}

export function computePercent(steps: PipelineStepState[]): number {
  let total = 0;
  for (const step of steps) {
    const weight = PIPELINE_STEP_WEIGHTS[step.id];
    if (step.status === 'done' || step.status === 'skipped') total += weight;
    else if (step.status === 'running') total += weight * Math.min(1, Math.max(0, step.progress));
  }
  return Math.round(total);
}

/** URL used by the renderer to play a finished video through the safe media protocol. */
export function projectVideoUrl(projectId: string, version: string | null | undefined): string {
  return `reelforge-media://video/${projectId}${version ? `?v=${encodeURIComponent(version)}` : ''}`;
}
