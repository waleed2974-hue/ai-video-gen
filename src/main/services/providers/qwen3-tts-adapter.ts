import { BaseProviderAdapter } from './base-adapter';
import type {
  ProviderConnectionTestResult,
  ProviderDefinition,
} from '../../../shared/provider-config';

export class Qwen3TtsAdapter extends BaseProviderAdapter {
  constructor(definition: ProviderDefinition) {
    super(definition);
  }

  async testConnection(config: {
    apiKey: string | null;
    customEndpoint: string | null;
    model: string | null;
  }): Promise<ProviderConnectionTestResult> {
    const start = Date.now();

    if (!config.apiKey) {
      return {
        id: this.id,
        success: false,
        latencyMs: null,
        error: 'API key is required for Qwen3-TTS.',
        testedAt: new Date().toISOString(),
      };
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15_000);

      const endpoint = config.customEndpoint || 'https://api.qwen3-tts.example.com/v1';
      const model = config.model || this.defaultModel || 'qwen3-tts';

      const response = await fetch(`${endpoint}/audio/speech`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          input: 'ping',
          voice: 'default',
        }),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      const latencyMs = Date.now() - start;

      if (!response.ok) {
        const body = await response.text().catch(() => '');
        return {
          id: this.id,
          success: false,
          latencyMs,
          error: `Qwen3-TTS API returned ${response.status}: ${body.slice(0, 200)}.`,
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
          error instanceof Error ? error.message : 'Qwen3-TTS connection test failed.',
        testedAt: new Date().toISOString(),
      };
    }
  }
}
