import { BaseProviderAdapter } from './base-adapter';
import type {
  ProviderConnectionTestResult,
  ProviderDefinition,
} from '../../../shared/provider-config';

export class FasterWhisperAdapter extends BaseProviderAdapter {
  constructor(definition: ProviderDefinition) {
    super(definition);
  }

  async testConnection(config: {
    apiKey: string | null;
    customEndpoint: string | null;
  }): Promise<ProviderConnectionTestResult> {
    const start = Date.now();

    const endpoint = config.customEndpoint || 'http://localhost:8080';

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15_000);

      const response = await fetch(`${endpoint}/health`, {
        signal: controller.signal,
      });

      clearTimeout(timeout);

      const latencyMs = Date.now() - start;

      if (!response.ok) {
        return {
          id: this.id,
          success: false,
          latencyMs,
          error: `Faster-Whisper returned ${response.status}. Is the server running at ${endpoint}?`,
          testedAt: new Date().toISOString(),
        };
      }

      return {
        id: this.id,
        success: true,
        latencyMs,
        error: null,
        testedAt: new Date().toISOString(),
      };
    } catch (error) {
      return {
        id: this.id,
        success: false,
        latencyMs: Date.now() - start,
        error:
          error instanceof Error
            ? `Faster-Whisper connection failed: ${error.message}`
            : 'Faster-Whisper connection test failed.',
        testedAt: new Date().toISOString(),
      };
    }
  }
}
