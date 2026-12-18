import { copyFile, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import {
  StoredProviderConfigs,
  type ProviderConfig,
  type ProviderConfigInput,
  type ProviderId,
} from '../../shared/provider-config';
import { encrypt } from './provider-encryption';

const STORAGE_VERSION = 1;

/**
 * JSON-backed repository for provider configurations.
 *
 * API keys are encrypted at rest using AES-256-GCM with a key derived from
 * the installation. The renderer never sees plaintext keys.
 *
 * The interface is small so a SQLite-backed implementation can replace it
 * in a future phase without changing the main process or renderer.
 */
export class JsonProviderConfigRepository {
  private filePath: string;
  private configs: Map<ProviderId, ProviderConfig> | null = null;
  private loadPromise: Promise<void> | null = null;
  private mutationQueue: Promise<void> = Promise.resolve();

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  async list(): Promise<ProviderConfig[]> {
    await this.ensureLoaded();
    return [...this.configs!.values()];
  }

  async get(id: ProviderId): Promise<ProviderConfig | null> {
    await this.ensureLoaded();
    return this.configs!.get(id) ?? null;
  }

  async create(input: ProviderConfigInput): Promise<ProviderConfig> {
    return this.runExclusive(async () => {
      await this.ensureLoaded();

      const config: ProviderConfig = {
        id: input.id,
        enabled: input.enabled,
        tier: input.tier,
        apiKeyEncrypted: input.apiKeyPlain ? await encrypt(input.apiKeyPlain.trim()) : null,
        customEndpoint: input.customEndpoint?.trim() || null,
        model: input.model?.trim() || null,
        lastTestedAt: null,
        lastTestResult: null,
        lastTestError: null,
        updatedAt: new Date().toISOString(),
      };

      this.configs!.set(input.id, config);
      await this.writeConfigs();

      return config;
    });
  }

  async update(input: ProviderConfigInput): Promise<ProviderConfig> {
    return this.runExclusive(async () => {
      await this.ensureLoaded();

      const existing = this.configs!.get(input.id);
      if (!existing) {
        throw new Error(`Provider config not found: ${input.id}`);
      }

      // Empty endpoint/model means "use the default", so they can be cleared.
      const customEndpoint = input.customEndpoint?.trim() || null;
      const model = input.model?.trim() || null;
      const settingsChanged =
        Boolean(input.apiKeyPlain) ||
        customEndpoint !== existing.customEndpoint ||
        model !== existing.model;

      const config: ProviderConfig = {
        id: input.id,
        enabled: input.enabled,
        tier: input.tier,
        // Only re-encrypt if a new key was provided; preserve existing otherwise.
        apiKeyEncrypted: input.apiKeyPlain
          ? await encrypt(input.apiKeyPlain.trim())
          : existing.apiKeyEncrypted,
        customEndpoint,
        model,
        // A changed key/endpoint/model makes the old test result meaningless.
        lastTestedAt: settingsChanged ? null : existing.lastTestedAt,
        lastTestResult: settingsChanged ? null : existing.lastTestResult,
        lastTestError: settingsChanged ? null : existing.lastTestError,
        updatedAt: new Date().toISOString(),
      };

      this.configs!.set(input.id, config);
      await this.writeConfigs();

      return config;
    });
  }

  async delete(id: ProviderId): Promise<boolean> {
    return this.runExclusive(async () => {
      await this.ensureLoaded();

      if (!this.configs!.has(id)) return false;

      this.configs!.delete(id);
      await this.writeConfigs();
      return true;
    });
  }

  async recordTestResult(
    id: ProviderId,
    success: boolean,
    error: string | null,
  ): Promise<void> {
    await this.runExclusive(async () => {
      await this.ensureLoaded();

      const existing = this.configs!.get(id);
      if (!existing) return;

      const updated: ProviderConfig = {
        ...existing,
        lastTestedAt: new Date().toISOString(),
        lastTestResult: success ? 'passed' : 'failed',
        lastTestError: error,
      };

      this.configs!.set(id, updated);
      await this.writeConfigs();
    });
  }

  async ensureLoaded(): Promise<void> {
    if (this.configs) return;

    if (!this.loadPromise) {
      this.loadPromise = this.load().finally(() => {
        this.loadPromise = null;
      });
    }

    await this.loadPromise;
  }

  private async load(): Promise<void> {
    try {
      const raw = await readFile(this.filePath, 'utf8');
      const parsed: unknown = JSON.parse(raw);

      const result = zStoredProviderConfigs.safeParse(parsed);
      if (!result.success) {
        await this.backupCorruptFile();
        console.error(
          'ReelForge provider config data was invalid and has been backed up.',
          result.error.issues,
        );
        this.configs = new Map();
        return;
      }

      const configs = new Map<ProviderId, ProviderConfig>();
      for (const [id, config] of Object.entries(result.data.configs)) {
        configs.set(id as ProviderId, config as ProviderConfig);
      }

      this.configs = configs;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        this.configs = new Map();
        return;
      }

      if (error instanceof SyntaxError) {
        await this.backupCorruptFile();
        console.error(
          'ReelForge provider config data was not valid JSON and has been backed up.',
        );
        this.configs = new Map();
        return;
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
      console.error(
        'Could not back up the invalid ReelForge provider config data file.',
        error,
      );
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

  private async writeConfigs(configs?: Map<ProviderId, ProviderConfig>): Promise<void> {
    await mkdir(path.dirname(this.filePath), { recursive: true });

    const data = configs ?? this.configs!;
    const payload: StoredProviderConfigs = {
      version: STORAGE_VERSION,
      configs: Object.fromEntries([...data.entries()]),
    };

    const json = JSON.stringify(payload, null, 2);
    const temporaryPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;

    await writeFile(temporaryPath, json, 'utf8');

    try {
      await rename(temporaryPath, this.filePath);
    } catch {
      await rm(this.filePath, { force: true });
      await rename(temporaryPath, this.filePath);
    }
  }
}

const zProviderConfig = z.object({
  id: z.string(),
  enabled: z.boolean(),
  tier: z.enum(['primary', 'fallback', 'disabled']),
  apiKeyEncrypted: z.string().nullable(),
  customEndpoint: z.string().nullable(),
  model: z.string().nullable(),
  lastTestedAt: z.string().nullable(),
  lastTestResult: z.enum(['passed', 'failed', 'not_tested']).nullable(),
  lastTestError: z.string().nullable(),
  updatedAt: z.string(),
});

const zStoredProviderConfigs = z.object({
  version: z.number(),
  configs: z.record(z.string(), zProviderConfig),
});
