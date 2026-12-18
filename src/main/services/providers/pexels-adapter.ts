import { BaseProviderAdapter, type AdapterConfig } from './base-adapter';
import type { ProviderConnectionTestResult } from '../../../shared/provider-config';

/** Pexels free API. */
export class PexelsAdapter extends BaseProviderAdapter {
  async testConnection(config: AdapterConfig): Promise<ProviderConnectionTestResult> {
    if (!config.apiKey) return this.missingKey();

    const start = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        'https://api.pexels.com/videos/popular?per_page=1',
        { headers: { Authorization: config.apiKey } },
        10_000,
      );
      if (!response.ok) return this.fail(start, this.describeHttpStatus(response.status));
      return this.ok(start);
    } catch (error) {
      return this.fail(start, this.describeNetworkError(error));
    }
  }
}
