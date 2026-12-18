import { copyFile, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  storedProjectsSchema,
  type CreateProjectInput,
  type Project,
  type ProjectUpdate,
} from '../../shared/projects';

export interface ProjectRepository {
  list(): Promise<Project[]>;
  get(id: string): Promise<Project | null>;
  create(input: CreateProjectInput): Promise<Project>;
  update(id: string, patch: ProjectUpdate): Promise<Project | null>;
  delete(id: string): Promise<boolean>;
}

/**
 * Phase 1 JSON implementation of the project repository.
 *
 * The interface is intentionally small so it can be replaced by a SQLite-backed
 * implementation in Phase 2 without changing the rest of the main process or the
 * renderer-facing API.
 */
export class JsonProjectRepository implements ProjectRepository {
  private projects: Project[] | null = null;
  private loadPromise: Promise<Project[]> | null = null;
  private mutationQueue: Promise<void> = Promise.resolve();

  constructor(private readonly filePath: string) {}

  async list(): Promise<Project[]> {
    const projects = await this.ensureLoaded();
    return [...projects].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  async get(id: string): Promise<Project | null> {
    const projects = await this.ensureLoaded();
    return projects.find((project) => project.id === id) ?? null;
  }

  async create(input: CreateProjectInput): Promise<Project> {
    return this.runExclusive(async () => {
      const projects = await this.ensureLoaded();
      const project: Project = {
        id: randomUUID(),
        title: input.title,
        originalContent: input.originalContent,
        contentType: input.contentType,
        language: input.language,
        duration: input.duration,
        voice: input.voice,
        format: input.format,
        status: 'draft',
        createdAt: new Date().toISOString(),
      };
      const nextProjects = [project, ...projects];

      await this.writeProjects(nextProjects);
      this.projects = nextProjects;

      return project;
    });
  }

  async update(id: string, patch: ProjectUpdate): Promise<Project | null> {
    return this.runExclusive(async () => {
      const projects = await this.ensureLoaded();
      const index = projects.findIndex((project) => project.id === id);
      if (index === -1) return null;

      const updated: Project = { ...projects[index], ...patch };
      const nextProjects = [...projects];
      nextProjects[index] = updated;

      await this.writeProjects(nextProjects);
      this.projects = nextProjects;
      return updated;
    });
  }

  async delete(id: string): Promise<boolean> {
    return this.runExclusive(async () => {
      const projects = await this.ensureLoaded();
      const nextProjects = projects.filter((project) => project.id !== id);

      if (nextProjects.length === projects.length) {
        return false;
      }

      await this.writeProjects(nextProjects);
      this.projects = nextProjects;
      return true;
    });
  }

  private async ensureLoaded(): Promise<Project[]> {
    if (this.projects) {
      return this.projects;
    }

    if (!this.loadPromise) {
      this.loadPromise = this.load()
        .then((projects) => {
          this.projects = projects;
          return projects;
        })
        .finally(() => {
          this.loadPromise = null;
        });
    }

    return this.loadPromise;
  }

  private async load(): Promise<Project[]> {
    try {
      const raw = await readFile(this.filePath, 'utf8');
      const parsed: unknown = JSON.parse(raw);
      const result = storedProjectsSchema.safeParse(parsed);

      if (!result.success) {
        await this.backupCorruptFile();
        console.error(
          'ReelForge project data was invalid and has been backed up.',
          result.error.issues,
        );
        return [];
      }

      return result.data.projects;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return [];
      }

      if (error instanceof SyntaxError) {
        await this.backupCorruptFile();
        console.error('ReelForge project data was not valid JSON and has been backed up.');
        return [];
      }

      throw error;
    }
  }

  private async backupCorruptFile(): Promise<void> {
    try {
      await mkdir(path.dirname(this.filePath), { recursive: true });
      const backupPath = `${this.filePath}.corrupt-${Date.now()}.json`;
      await copyFile(this.filePath, backupPath);
    } catch (error) {
      console.error('Could not back up the invalid ReelForge project data file.', error);
    }
  }

  private runExclusive<T>(operation: () => Promise<T>): Promise<T> {
    const run = this.mutationQueue.then(operation, operation);
    this.mutationQueue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private async writeProjects(projects: Project[]): Promise<void> {
    await mkdir(path.dirname(this.filePath), { recursive: true });

    const payload = JSON.stringify({ version: 1, projects }, null, 2);
    const temporaryPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;

    await writeFile(temporaryPath, payload, 'utf8');

    try {
      await rename(temporaryPath, this.filePath);
    } catch {
      // Windows can briefly lock the destination during an antivirus scan.
      await rm(this.filePath, { force: true });
      await rename(temporaryPath, this.filePath);
    }
  }
}
