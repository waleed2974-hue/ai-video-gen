import { create } from 'zustand';
import type { CreateProjectInput, Project } from '@shared/projects';
import {
  getErrorMessage,
  projectsService,
} from '../services/projects';

interface ProjectsState {
  projects: Project[];
  selectedProjectId: string | null;
  isLoading: boolean;
  hasLoaded: boolean;
  error: string | null;
  loadProjects: (force?: boolean) => Promise<void>;
  createProject: (input: CreateProjectInput) => Promise<Project>;
  deleteProject: (id: string) => Promise<void>;
  openProject: (id: string) => void;
  closeProject: () => void;
  clearError: () => void;
}

export const useProjectsStore = create<ProjectsState>((set, get) => ({
  projects: [],
  selectedProjectId: null,
  isLoading: false,
  hasLoaded: false,
  error: null,

  loadProjects: async (force = false) => {
    const { isLoading, hasLoaded } = get();

    if (isLoading || (hasLoaded && !force)) {
      return;
    }

    set({ isLoading: true, error: null });

    try {
      const projects = await projectsService.list();
      set({ projects, isLoading: false, hasLoaded: true });
    } catch (error) {
      set({
        isLoading: false,
        error: getErrorMessage(error),
      });
    }
  },

  createProject: async (input) => {
    set({ error: null });

    try {
      const project = await projectsService.create(input);
      const hadLoadedProjects = get().hasLoaded;

      set((state) => ({
        projects: [project, ...state.projects.filter((item) => item.id !== project.id)],
        selectedProjectId: project.id,
      }));

      // If the library had not been hydrated yet, fetch the complete authoritative
      // list so an early create cannot hide older projects.
      if (!hadLoadedProjects) {
        await get().loadProjects(true);
      }

      return project;
    } catch (error) {
      const message = getErrorMessage(error);
      set({ error: message });
      throw error;
    }
  },

  deleteProject: async (id) => {
    set({ error: null });

    try {
      await projectsService.delete(id);
      set((state) => ({
        projects: state.projects.filter((project) => project.id !== id),
        selectedProjectId:
          state.selectedProjectId === id ? null : state.selectedProjectId,
      }));
    } catch (error) {
      const message = getErrorMessage(error);
      set({ error: message });
      throw error;
    }
  },

  openProject: (id) => set({ selectedProjectId: id }),
  closeProject: () => set({ selectedProjectId: null }),
  clearError: () => set({ error: null }),
}));
