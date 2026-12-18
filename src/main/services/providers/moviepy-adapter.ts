import { BaseProviderAdapter } from './base-adapter';
import type {
  ProviderConnectionTestResult,
  ProviderDefinition,
} from '../../../shared/provider-config';

export class MoviePyAdapter extends BaseProviderAdapter {
  constructor(definition: ProviderDefinition) {
    super(definition);
  }

  async testConnection(_config: {
    apiKey: string | null;
    customEndpoint: string | null;
  }): Promise<ProviderConnectionTestResult> {
    const start = Date.now();

    try {
      // MoviePy is a local Python library. Availability is checked at render time.
      const latencyMs = Date.now() - start;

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
          error instanceof Error ? error.message : 'MoviePy connection test failed.',
        testedAt: new Date().toISOString(),
      };
    }
  }
}
