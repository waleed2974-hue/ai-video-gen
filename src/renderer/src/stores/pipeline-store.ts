import { create } from 'zustand';
import type { PipelineProgress } from '@shared/pipeline';
import { getErrorMessage, pipelineService } from '../services/pipeline';
import { useProjectsStore } from './projects-store';

interface PipelineState {
  progress: Record<string, PipelineProgress>;
  error: string | null;
  /** Subscribe to live progress from the main process (call once). */
  connect: () => () => void;
  start: (projectId: string) => Promise<void>;
  cancel: (projectId: string) => Promise<void>;
  refresh: (projectId: string) => Promise<void>;
  openVideo: (projectId: string) => Promise<void>;
  showInFolder: (projectId: string) => Promise<void>;
  clearError: () => void;
}

export const usePipelineStore = create<PipelineState>((set) => {
  const apply = (progress: PipelineProgress) => {
    set((state) => ({ progress: { ...state.progress, [progress.projectId]: progress } }));
  };

  const wrap = async (action: () => Promise<void>) => {
    set({ error: null });
    try {
      await action();
    } catch (error) {
      set({ error: getErrorMessage(error) });
    }
  };

  return {
    progress: {},
    error: null,

    connect: () => {
      let wasRunning = new Set<string>();
      return pipelineService.onProgress((progress) => {
        apply(progress);
        // When a job finishes, reload projects so status and video path update.
        if (!progress.running && wasRunning.has(progress.projectId)) {
          void useProjectsStore.getState().loadProjects(true);
        }
        wasRunning = new Set(wasRunning);
        if (progress.running) wasRunning.add(progress.projectId);
        else wasRunning.delete(progress.projectId);
      });
    },

    start: (projectId) =>
      wrap(async () => {
        apply(await pipelineService.start(projectId));
        await useProjectsStore.getState().loadProjects(true);
      }),

    cancel: (projectId) => wrap(() => pipelineService.cancel(projectId)),

    refresh: async (projectId) => {
      try {
        const progress = await pipelineService.status(projectId);
        if (progress) apply(progress);
      } catch {
        // Status is best-effort.
      }
    },

    openVideo: (projectId) => wrap(() => pipelineService.openVideo(projectId)),
    showInFolder: (projectId) => wrap(() => pipelineService.showInFolder(projectId)),
    clearError: () => set({ error: null }),
  };
});
