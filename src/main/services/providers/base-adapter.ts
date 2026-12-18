import type {
  ProviderCategory,
  ProviderConnectionTestResult,
  ProviderDefinition,
  ProviderId,
  ProviderType,
} from '../../../shared/provider-config';

export interface AdapterConfig {
  apiKey: string | null;
  customEndpoint: string | null;
  model: string | null;
}

const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * Abstract base class for all provider adapters.
 *
 * Each adapter implements a provider-specific connection test. Core application
 * logic never calls provider APIs directly; it goes through this interface so
 * providers can be swapped without changes.
 *
 * Connection tests only use free, read-only endpoints (model lists, health
 * checks). They never generate text, audio or video, so testing never uses up
 * free-tier quota.
 */
export abstract class BaseProviderAdapter {
  protected readonly definition: ProviderDefinition;

  constructor(definition: ProviderDefinition) {
    this.definition = definition;
  }

  get id(): ProviderId {
    return this.definition.id;
  }

  get name(): string {
    return this.definition.name;
  }

  get category(): ProviderCategory {
    return this.definition.category;
  }

  get type(): ProviderType {
    return this.definition.type;
  }

  get role(): string {
    return this.definition.role;
  }

  get supportsCustomEndpoint(): boolean {
    return this.definition.supportsCustomEndpoint;
  }

  get supportsModelSelection(): boolean {
    return this.definition.supportsModelSelection;
  }

  get defaultModel(): string | null {
    return this.definition.defaultModel;
  }

  get defaultEndpoint(): string | null {
    return this.definition.defaultEndpoint;
  }

  get configInstructions(): string {
    return this.definition.configInstructions;
  }

  /**
   * Test connectivity to the provider using the given configuration.
   * Implementations must NOT log or return the API key value.
   */
  abstract testConnection(config: AdapterConfig): Promise<ProviderConnectionTestResult>;

  /**
   * Optional: perform any provider-specific work needed before generation.
   */
  async prepare?(): Promise<void>;

  // ---------------------------------------------------------------------------
  // Shared helpers
  // ---------------------------------------------------------------------------

  protected endpoint(config: AdapterConfig): string {
    const value = (config.customEndpoint || this.defaultEndpoint || '').trim();
    // "localhost" can resolve to IPv6 (::1) on Windows while local servers
    // often listen on IPv4 only, so use 127.0.0.1 directly.
    return value.replace(/\/+$/, '').replace(/^(https?:\/\/)localhost(?=[:/]|$)/i, '$1127.0.0.1');
  }

  protected model(config: AdapterConfig): string {
    return (config.model || this.defaultModel || '').trim();
  }

  protected ok(start: number): ProviderConnectionTestResult {
    return {
      id: this.id,
      success: true,
      latencyMs: Date.now() - start,
      error: null,
      testedAt: new Date().toISOString(),
    };
  }

  protected fail(start: number | null, error: string): ProviderConnectionTestResult {
    return {
      id: this.id,
      success: false,
      latencyMs: start === null ? null : Date.now() - start,
      error,
      testedAt: new Date().toISOString(),
    };
  }

  protected missingKey(): ProviderConnectionTestResult {
    return this.fail(
      null,
      `No API key yet. Click "Get free key", copy your ${this.name} key, then paste it in Set up.`,
    );
  }

  protected async fetchWithTimeout(
    url: string,
    init: RequestInit = {},
    timeoutMs = DEFAULT_TIMEOUT_MS,
  ): Promise<Response> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timeout);
    }
  }

  /** Turns a network error into a plain-language message. */
  protected describeNetworkError(error: unknown, endpoint?: string): string {
    const message = error instanceof Error ? error.message : String(error);
    // Node puts the real reason in error.cause; with IPv4+IPv6 it is an
    // AggregateError whose message is empty but whose code/errors say why.
    const causeObj = error instanceof Error ? (error.cause as (Error & { code?: string; errors?: Array<{ code?: string; message?: string }> }) | undefined) : undefined;
    const cause = [
      causeObj?.code,
      causeObj?.message,
      ...(causeObj?.errors ?? []).map((e) => `${e.code ?? ''} ${e.message ?? ''}`),
    ]
      .filter(Boolean)
      .join(' ');

    if (error instanceof Error && error.name === 'AbortError') {
      return `${this.name} did not answer in time. Check your internet connection and try again.`;
    }
    if (/ECONNREFUSED/i.test(cause) || /ECONNREFUSED/i.test(message)) {
      return `${this.name} is not running${endpoint ? ` at ${endpoint}` : ''}. Start it (see the setup steps), then press Test again.`;
    }
    if (/ENOTFOUND|EAI_AGAIN/i.test(cause + message)) {
      return `Could not reach ${this.name}. Check your internet connection.`;
    }
    if (endpoint && /^https?:\/\/(127\.0\.0\.1|localhost)/.test(endpoint) && message === 'fetch failed') {
      return `${this.name} is not running at ${endpoint}. Start it (see the setup steps), then press Test again.`;
    }
    return `${this.name} connection failed: ${cause || message}`;
  }

  /** Plain-language message for common HTTP status codes. */
  protected describeHttpStatus(status: number): string {
    if (status === 401 || status === 403) {
      return `${this.name} rejected the API key. Copy it again from your account page and paste it in Set up.`;
    }
    if (status === 429) {
      return `${this.name} free-tier limit reached for now. Wait a little and try again.`;
    }
    if (status >= 500) {
      return `${this.name} is having problems right now (error ${status}). Try again later.`;
    }
    return `${this.name} returned error ${status}.`;
  }

  /**
   * Checks an OpenAI-compatible API (Groq) by listing models. Free and does not
   * use any generation quota. Also confirms the chosen model exists.
   */
  protected async testOpenAiCompatible(config: AdapterConfig): Promise<ProviderConnectionTestResult> {
    if (!config.apiKey) return this.missingKey();

    const start = Date.now();
    const endpoint = this.endpoint(config);
    const model = this.model(config);

    try {
      const response = await this.fetchWithTimeout(`${endpoint}/models`, {
        headers: { Authorization: `Bearer ${config.apiKey}` },
      });

      if (!response.ok) return this.fail(start, this.describeHttpStatus(response.status));

      const body = (await response.json().catch(() => ({}))) as {
        data?: Array<{ id?: string }>;
      };
      const ids = (body.data ?? []).map((m) => m.id).filter((id): id is string => Boolean(id));

      if (model && ids.length > 0 && !ids.includes(model)) {
        const suggestions = ids.slice(0, 6).join(', ');
        return this.fail(
          start,
          `Key works, but model "${model}" is not available. Leave Model empty for the default, or pick one of: ${suggestions}`,
        );
      }

      return this.ok(start);
    } catch (error) {
      return this.fail(start, this.describeNetworkError(error));
    }
  }

  /**
   * Checks that a local server (Kokoro, Piper, Whisper.cpp...) is running.
   * Any HTTP answer below 500 means the server is up; only a refused
   * connection or a timeout counts as failure.
   */
  protected async testLocalServer(
    config: AdapterConfig,
    paths: string[] = ['/health', '/'],
  ): Promise<ProviderConnectionTestResult> {
    const start = Date.now();
    const endpoint = this.endpoint(config);
    let lastError: unknown = null;

    for (const path of paths) {
      try {
        const response = await this.fetchWithTimeout(`${endpoint}${path}`, {}, 5_000);
        if (response.status < 500) return this.ok(start);
      } catch (error) {
        lastError = error;
      }
    }

    return this.fail(
      start,
      lastError
        ? this.describeNetworkError(lastError, endpoint)
        : `${this.name} at ${endpoint} is not responding correctly.`,
    );
  }
}
