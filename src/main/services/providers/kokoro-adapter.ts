import { BaseProviderAdapter, type AdapterConfig } from './base-adapter';
import type { ProviderConnectionTestResult } from '../../../shared/provider-config';

/** Kokoro-FastAPI (free, local). Default http://localhost:8880. */
export class KokoroAdapter extends BaseProviderAdapter {
  testConnection(config: AdapterConfig): Promise<ProviderConnectionTestResult> {
    return this.testLocalServer(config, ['/health', '/v1/audio/voices', '/']);
  }
}
