import { BaseProviderAdapter, type AdapterConfig } from './base-adapter';
import type { ProviderConnectionTestResult } from '../../../shared/provider-config';

/** whisper.cpp server (free, local). Default http://localhost:8080. */
export class WhisperCppAdapter extends BaseProviderAdapter {
  testConnection(config: AdapterConfig): Promise<ProviderConnectionTestResult> {
    return this.testLocalServer(config, ['/health', '/']);
  }
}
