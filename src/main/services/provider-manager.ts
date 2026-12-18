import type {
  ProviderCategory,
  ProviderConnectionTestResult,
  ProviderConfig,
  ProviderConfigInput,
  ProviderDefinition,
  ProviderId,
  ProviderState,
  ProviderStatusInfo,
} from '../../shared/provider-config';
import {
  PROVIDER_DEFINITIONS,
  getProviderDefinition,
} from '../../shared/provider-config';
import { JsonProviderConfigRepository } from './provider-config-repository';
import { decrypt } from './provider-encryption';
import {
  BaseProviderAdapter,
  FfmpegAdapter,
  GeminiAdapter,
  GroqAdapter,
  GroqOrpheusAdapter,
  GroqWhisperAdapter,
  KokoroAdapter,
  OllamaAdapter,
  PexelsAdapter,
  PiperAdapter,
  PixabayAdapter,
  WhisperCppAdapter,
} from './providers/index';

type AdapterClass = new (definition: ProviderDefinition) => BaseProviderAdapter;

const ADAPTERS: Record<string, AdapterClass> = {
  pexels: PexelsAdapter,
  pixabay: PixabayAdapter,
  groq: GroqAdapter,
  gemini: GeminiAdapter,
  ollama: OllamaAdapter,
  kokoro: KokoroAdapter,
  piper: PiperAdapter,
  'groq-orpheus': GroqOrpheusAdapter,
  'groq-whisper': GroqWhisperAdapter,
  'whisper-cpp': WhisperCppAdapter,
  ffmpeg: FfmpegAdapter,
};

type KeySource = ProviderStatusInfo['keySource'];

const ALL_DEFINITIONS = PROVIDER_DEFINITIONS as readonly ProviderDefinition[];

/**
 * ProviderManager is the central orchestration layer for all AI providers.
 *
 * Ease-of-use rules:
 * - Recommended providers are enabled as the "Main" choice by default; others
 *   are enabled as "Backup". Nothing needs to be switched on by hand.
 * - Providers that share an envKey share one API key (enter the Groq key once).
 * - A key can also come from an environment variable named after envKey.
 * - Saving a key immediately runs a connection test (see saveProviderConfig).
 *
 * API keys are decrypted only in the main process and never returned.
 */
export class ProviderManager {
  private repository: JsonProviderConfigRepository;
  private adapters: Map<ProviderId, BaseProviderAdapter> = new Map();

  constructor(repository: JsonProviderConfigRepository) {
    this.repository = repository;

    for (const definition of ALL_DEFINITIONS) {
      const Adapter = ADAPTERS[definition.id];
      if (Adapter) this.adapters.set(definition.id, new Adapter(definition));
    }
  }

  /**
   * Get all provider definitions with their current runtime state merged.
   * Never returns API key values.
   */
  async getAllProviderStatuses(): Promise<ProviderStatusInfo[]> {
    await this.repository.ensureLoaded();
    const configs = await this.repository.list();
    const configMap = new Map(configs.map((c) => [c.id, c]));

    return ALL_DEFINITIONS.map((definition) =>
      this.toStatusInfo(definition, configMap.get(definition.id) ?? null, configMap),
    );
  }

  async getProvidersByCategory(category: ProviderCategory): Promise<ProviderStatusInfo[]> {
    const all = await this.getAllProviderStatuses();
    return all.filter((p) => p.category === category);
  }

  /**
   * Get the best provider for a category: a working "Main" provider first,
   * then any working provider, then any enabled provider that has what it needs.
   */
  async getPrimaryProvider(category: ProviderCategory): Promise<ProviderStatusInfo | null> {
    const enabled = await this.getEnabledProviders(category);
    return (
      enabled.find((p) => p.state === 'connected') ??
      enabled.find((p) => p.configured) ??
      null
    );
  }

  /**
   * All enabled providers in a category, ordered: Main before Backup,
   * connected before untested.
   */
  async getEnabledProviders(category: ProviderCategory): Promise<ProviderStatusInfo[]> {
    const providers = await this.getProvidersByCategory(category);
    const score = (p: ProviderStatusInfo) =>
      (p.tier === 'primary' ? 0 : 2) + (p.state === 'connected' ? 0 : 1);

    return providers.filter((p) => p.enabled).sort((a, b) => score(a) - score(b));
  }

  /**
   * Create or update a provider configuration, then test it straight away so the
   * user sees "Connected" or a clear error without an extra click.
   */
  async saveProviderConfig(input: ProviderConfigInput): Promise<ProviderStatusInfo> {
    const definition = getProviderDefinition(input.id);
    if (!definition) {
      throw new Error(`Unknown provider: ${input.id}`);
    }

    const normalized: ProviderConfigInput = {
      ...input,
      customEndpoint: definition.supportsCustomEndpoint ? input.customEndpoint : null,
      model: definition.supportsModelSelection ? input.model : null,
      // Only one "Main" provider per category: demote the others to Backup.
      tier: input.tier === 'disabled' ? 'fallback' : input.tier,
    };

    if (normalized.tier === 'primary' && normalized.enabled) {
      await this.demoteOtherPrimaries(definition);
    }

    const existing = await this.repository.get(input.id);
    if (existing) {
      await this.repository.update(normalized);
    } else {
      await this.repository.create(normalized);
    }

    // Auto-test when the provider has everything it needs. A new key is also
    // tested on every enabled provider that shares it (e.g. all Groq services).
    const statuses = await this.getAllProviderStatuses();
    const status = statuses.find((s) => s.id === input.id)!;
    if (!status.enabled || !status.configured) return status;

    const toTest = statuses.filter(
      (s) =>
        s.id === input.id ||
        (Boolean(input.apiKeyPlain) &&
          s.enabled &&
          definition.envKey !== null &&
          getProviderDefinition(s.id)?.envKey === definition.envKey),
    );
    await Promise.all(toTest.map((s) => this.testProviderConnection(s.id)));

    return (await this.getAllProviderStatuses()).find((s) => s.id === input.id)!;
  }

  /**
   * Reset a provider to its defaults (removes the saved key and settings).
   */
  async deleteProviderConfig(id: ProviderId): Promise<void> {
    await this.repository.delete(id);
  }

  /**
   * Test connection for a provider. Records the result and returns it.
   * Works for local providers even before anything has been saved.
   */
  async testProviderConnection(id: ProviderId): Promise<ProviderConnectionTestResult> {
    const definition = getProviderDefinition(id);
    const adapter = this.adapters.get(id);
    if (!definition || !adapter) {
      throw new Error(`Unknown provider: ${id}`);
    }

    let config = await this.repository.get(id);
    if (!config) {
      // Create a default config so the test result can be remembered.
      config = await this.repository.create(this.defaultInput(definition));
    }

    const apiKey = await this.resolveApiKey(definition);

    const result = await adapter.testConnection({
      apiKey,
      customEndpoint: config.customEndpoint,
      model: config.model,
    });

    await this.repository.recordTestResult(id, result.success, result.error);
    return result;
  }

  /**
   * Get the decrypted API key for a provider (main process only).
   * Used internally before calling provider APIs. Never exposed to renderer.
   */
  async getDecryptedApiKey(id: ProviderId): Promise<string | null> {
    const definition = getProviderDefinition(id);
    return definition ? this.resolveApiKey(definition) : null;
  }

  /**
   * Everything the pipeline needs to call a provider: decrypted key, endpoint and
   * model with defaults applied. Main process only.
   */
  async getRuntimeConfig(id: ProviderId): Promise<{
    id: ProviderId;
    name: string;
    apiKey: string | null;
    endpoint: string;
    model: string;
  } | null> {
    const definition = getProviderDefinition(id);
    if (!definition) return null;
    const config = await this.repository.get(id);

    return {
      id,
      name: definition.name,
      apiKey: await this.resolveApiKey(definition),
      endpoint: (config?.customEndpoint || definition.defaultEndpoint || '')
        .replace(/\/+$/, '')
        .replace(/^(https?:\/\/)localhost(?=[:/]|$)/i, '$1127.0.0.1'),
      model: config?.model || definition.defaultModel || '',
    };
  }

  /**
   * Providers the pipeline should try for a category, best first: enabled,
   * with a key if one is needed, not known to be broken.
   */
  async getUsableProviders(category: ProviderCategory): Promise<ProviderStatusInfo[]> {
    const enabled = await this.getEnabledProviders(category);
    return enabled.filter((p) => p.configured);
  }

  /** The free sign-up / download page for a provider (opened in the browser). */
  getSignupUrl(id: ProviderId): string | null {
    return getProviderDefinition(id)?.signupUrl ?? null;
  }

  getAdapter(id: ProviderId): BaseProviderAdapter | undefined {
    return this.adapters.get(id);
  }

  async hasAvailableProvider(category: ProviderCategory): Promise<boolean> {
    const providers = await this.getProvidersByCategory(category);
    return providers.some((p) => p.enabled && p.state === 'connected');
  }

  // ---------------------------------------------------------------------------

  private defaultInput(definition: ProviderDefinition): ProviderConfigInput {
    return {
      id: definition.id,
      enabled: true,
      tier: definition.recommended ? 'primary' : 'fallback',
      apiKeyPlain: null,
      customEndpoint: null,
      model: null,
    };
  }

  private async demoteOtherPrimaries(definition: ProviderDefinition): Promise<void> {
    const configs = await this.repository.list();
    const configMap = new Map(configs.map((c) => [c.id, c]));

    for (const other of ALL_DEFINITIONS) {
      if (other.id === definition.id || other.category !== definition.category) continue;

      const otherConfig = configMap.get(other.id);
      const otherTier = otherConfig?.tier ?? (other.recommended ? 'primary' : 'fallback');
      if (otherTier !== 'primary') continue;

      const update: ProviderConfigInput = {
        id: other.id,
        enabled: otherConfig?.enabled ?? true,
        tier: 'fallback',
        apiKeyPlain: null,
        customEndpoint: otherConfig?.customEndpoint ?? null,
        model: otherConfig?.model ?? null,
      };

      if (otherConfig) await this.repository.update(update);
      else await this.repository.create(update);
    }
  }

  /** Where this provider's key would come from, without decrypting it. */
  private keySource(
    definition: ProviderDefinition,
    configMap: Map<ProviderId, ProviderConfig>,
  ): KeySource {
    if (definition.envKey === null) return null;
    if (configMap.get(definition.id)?.apiKeyEncrypted) return 'saved';

    const shared = ALL_DEFINITIONS.some(
      (other) =>
        other.id !== definition.id &&
        other.envKey === definition.envKey &&
        Boolean(configMap.get(other.id)?.apiKeyEncrypted),
    );
    if (shared) return 'shared';

    if (process.env[definition.envKey]?.trim()) return 'environment';
    return null;
  }

  /** Own saved key → key saved on a provider with the same envKey → env variable. */
  private async resolveApiKey(definition: ProviderDefinition): Promise<string | null> {
    if (definition.envKey === null) return null;

    const own = await this.repository.get(definition.id);
    if (own?.apiKeyEncrypted) return decrypt(own.apiKeyEncrypted);

    for (const other of ALL_DEFINITIONS) {
      if (other.id === definition.id || other.envKey !== definition.envKey) continue;
      const config = await this.repository.get(other.id);
      if (config?.apiKeyEncrypted) return decrypt(config.apiKeyEncrypted);
    }

    return process.env[definition.envKey]?.trim() || null;
  }

  private toStatusInfo(
    definition: ProviderDefinition,
    config: ProviderConfig | null,
    configMap: Map<ProviderId, ProviderConfig>,
  ): ProviderStatusInfo {
    const requiresKey = definition.envKey !== null;
    const keySource = this.keySource(definition, configMap);
    const configured = !requiresKey || keySource !== null;
    const enabled = config?.enabled ?? true;
    const storedTier = config?.tier ?? (definition.recommended ? 'primary' : 'fallback');
    const tier = storedTier === 'disabled' ? 'fallback' : storedTier;

    let state: ProviderState;
    if (!enabled) {
      state = 'disabled';
    } else if (!configured) {
      state = 'not_configured';
    } else if (config?.lastTestResult === 'passed') {
      state = 'connected';
    } else if (config?.lastTestResult === 'failed') {
      state = 'error';
    } else {
      state = 'configured';
    }

    return {
      id: definition.id,
      name: definition.name,
      category: definition.category,
      type: definition.type,
      role: definition.role,
      state,
      enabled,
      tier,
      configured,
      requiresKey,
      keySource,
      model: config?.model ?? definition.defaultModel,
      customEndpoint: config?.customEndpoint ?? definition.defaultEndpoint,
      lastTestedAt: config?.lastTestedAt ?? null,
      lastTestResult: config?.lastTestResult ?? 'not_tested',
      lastTestError: state === 'error' ? (config?.lastTestError ?? null) : null,
      supportsCustomEndpoint: definition.supportsCustomEndpoint,
      supportsModelSelection: definition.supportsModelSelection,
      configInstructions: definition.configInstructions,
      freeNote: definition.freeNote,
      signupUrl: definition.signupUrl,
      recommended: definition.recommended,
    };
  }
}
