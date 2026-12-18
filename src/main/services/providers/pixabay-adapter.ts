import { BaseProviderAdapter, type AdapterConfig } from './base-adapter';
import type { ProviderConnectionTestResult } from '../../../shared/provider-config';

/** Pixabay free API. */
export class PixabayAdapter extends BaseProviderAdapter {
  async testConnection(config: AdapterConfig): Promise<ProviderConnectionTestResult> {
    if (!config.apiKey) return this.missingKey();

    const start = Date.now();
    try {
      const url = new URL('https://pixabay.com/api/videos/');
      url.searchParams.set('key', config.apiKey);
      url.searchParams.set('q', 'nature');
      url.searchParams.set('per_page', '3');

      const response = await this.fetchWithTimeout(url.toString(), {}, 10_000);
      // Pixabay answers 400 "Invalid or missing API key" for bad keys.
      if (response.status === 400) return this.fail(start, this.describeHttpStatus(401));
      if (!response.ok) return this.fail(start, this.describeHttpStatus(response.status));
      return this.ok(start);
    } catch (error) {
      return this.fail(start, this.describeNetworkError(error));
    }
  }
}
