import { BaseProviderAdapter, type AdapterConfig } from './base-adapter';
import type { ProviderConnectionTestResult } from '../../../shared/provider-config';

/** Ollama (free, local). Checks the server is running and the model is pulled. */
export class OllamaAdapter extends BaseProviderAdapter {
  async testConnection(config: AdapterConfig): Promise<ProviderConnectionTestResult> {
    const start = Date.now();
    const endpoint = this.endpoint(config);
    const model = this.model(config);

    try {
      const response = await this.fetchWithTimeout(`${endpoint}/api/tags`, {}, 5_000);
      if (!response.ok) {
        return this.fail(start, `Ollama answered with error ${response.status}. Restart Ollama and try again.`);
      }

      const body = (await response.json().catch(() => ({}))) as {
        models?: Array<{ name?: string }>;
      };
      const names = (body.models ?? []).map((m) => m.name ?? '');
      const wanted = model.includes(':') ? model : `${model}:latest`;
      const hasModel = names.some((name) => name === model || name === wanted);

      if (!hasModel) {
        const installed = names.length ? ` Installed: ${names.join(', ')}.` : '';
        return this.fail(
          start,
          `Ollama is running but "${model}" is not downloaded. Run: ollama pull ${model}.${installed}`,
        );
      }

      return this.ok(start);
    } catch (error) {
      return this.fail(start, this.describeNetworkError(error, endpoint));
    }
  }
}
