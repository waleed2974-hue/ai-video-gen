import { BaseProviderAdapter, type AdapterConfig } from './base-adapter';
import type { ProviderConnectionTestResult } from '../../../shared/provider-config';

/** Free Groq tier. The test only lists models, so it never uses quota. */
export class GroqOrpheusAdapter extends BaseProviderAdapter {
  testConnection(config: AdapterConfig): Promise<ProviderConnectionTestResult> {
    return this.testOpenAiCompatible(config);
  }
}
