import type { DeleteProjectResult, Result } from '@shared/ipc';
import type { CreateProjectInput, Project } from '@shared/projects';

export class ProjectServiceError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ProjectServiceError';
  }
}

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
  if (!result.ok) {
    throw new ProjectServiceError(result.error.code, result.error.message);
  }

  return result.data;
}

export const projectsService = {
  async list(): Promise<Project[]> {
    return unwrap(await getBridge().projects.list());
  },

  async get(id: string): Promise<Project | null> {
    return unwrap(await getBridge().projects.get(id));
  },

  async create(input: CreateProjectInput): Promise<Project> {
    return unwrap(await getBridge().projects.create(input));
  },

  async delete(id: string): Promise<DeleteProjectResult> {
    return unwrap(await getBridge().projects.delete(id));
  },
};

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return 'Something went wrong while updating your local projects.';
}
