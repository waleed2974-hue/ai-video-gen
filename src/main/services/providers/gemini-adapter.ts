import { BaseProviderAdapter, type AdapterConfig } from './base-adapter';
import type { ProviderConnectionTestResult } from '../../../shared/provider-config';

/**
 * Google Gemini free tier. The test reads model info only, so it never uses
 * generation quota. The key is sent in a header, not in the URL.
 */
export class GeminiAdapter extends BaseProviderAdapter {
  async testConnection(config: AdapterConfig): Promise<ProviderConnectionTestResult> {
    if (!config.apiKey) return this.missingKey();

    const start = Date.now();
    const model = this.model(config).replace(/^models\//, '');

    try {
      const response = await this.fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}`,
        { headers: { 'x-goog-api-key': config.apiKey } },
      );

      if (response.status === 404) {
        return this.fail(
          start,
          `Key works, but model "${model}" was not found. Leave Model empty to use the default (gemini-flash-latest).`,
        );
      }
      if (response.status === 400) {
        // Gemini returns 400 (API_KEY_INVALID) for bad keys.
        return this.fail(start, this.describeHttpStatus(401));
      }
      if (!response.ok) return this.fail(start, this.describeHttpStatus(response.status));

      return this.ok(start);
    } catch (error) {
      return this.fail(start, this.describeNetworkError(error));
    }
  }
}
