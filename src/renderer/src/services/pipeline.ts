import type { Result } from '@shared/ipc';
import type { PipelineProgress, VoicePreviewInput, VoicePreviewResult } from '@shared/pipeline';
import { ProjectServiceError, getErrorMessage } from './projects';

function getBridge() {
  if (!window.reelForge) {
    throw new ProjectServiceError(
      'BRIDGE_UNAVAILABLE',
      'The ReelForge desktop bridge is unavailable. Start the app through Electron.',
    );
  }
  return window.reelForge;
}

function unwrap<T>(result: Result<T>): T {
  if (!result.ok) throw new ProjectServiceError(result.error.code, result.error.message);
  return result.data;
}

export const pipelineService = {
  async start(projectId: string): Promise<PipelineProgress> {
    return unwrap(await getBridge().pipeline.start(projectId));
  },
  async cancel(projectId: string): Promise<void> {
    unwrap(await getBridge().pipeline.cancel(projectId));
  },
  async status(projectId: string): Promise<PipelineProgress | null> {
    return unwrap(await getBridge().pipeline.status(projectId));
  },
  async openVideo(projectId: string): Promise<void> {
    unwrap(await getBridge().pipeline.openVideo(projectId));
  },
  async showInFolder(projectId: string): Promise<void> {
    unwrap(await getBridge().pipeline.showInFolder(projectId));
  },
  async previewVoice(input: VoicePreviewInput): Promise<VoicePreviewResult> {
    return unwrap(await getBridge().pipeline.previewVoice(input));
  },
  onProgress(listener: (progress: PipelineProgress) => void): () => void {
    return window.reelForge?.pipeline.onProgress(listener) ?? (() => undefined);
  },
};

export { getErrorMessage };
