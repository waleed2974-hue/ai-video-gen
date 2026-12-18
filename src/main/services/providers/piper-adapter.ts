import { BaseProviderAdapter, type AdapterConfig } from './base-adapter';
import type { ProviderConnectionTestResult } from '../../../shared/provider-config';

/** Piper HTTP server (free, local). Default http://localhost:5000. */
export class PiperAdapter extends BaseProviderAdapter {
  testConnection(config: AdapterConfig): Promise<ProviderConnectionTestResult> {
    return this.testLocalServer(config, ['/voices', '/']);
  }
}
