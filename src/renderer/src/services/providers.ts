import type {
  ProviderConfigInput,
  ProviderConnectionTestResult,
  ProviderId,
  ProviderStatusInfo,
} from '@shared/provider-config';
import type { Result } from '@shared/ipc';
import { ProjectServiceError, getErrorMessage } from './projects';

function getBridge() {
  if (!window.reelForge) {
    throw new ProjectServiceError(
      'BRIDGE_UNAVAILABLE',
      'The ReelForge desktop bridge is unavailable. Start the app through Electron.',
    );
  }

  return window.reelForge;
}

function unwrap<T>(result: Result<T>): T {
  if (!result.ok) {
    throw new ProjectServiceError(result.error.code, result.error.message);
  }

  return result.data;
}

export const providersService = {
  async status(): Promise<ProviderStatusInfo[]> {
    return unwrap(await getBridge().providers.listConfigs());
  },

  async saveConfig(input: ProviderConfigInput): Promise<ProviderStatusInfo> {
    return unwrap(await getBridge().providers.saveConfig(input));
  },

  async deleteConfig(id: ProviderId): Promise<{ deleted: boolean }> {
    return unwrap(await getBridge().providers.deleteConfig(id));
  },

  async testConnection(id: ProviderId): Promise<ProviderConnectionTestResult> {
    return unwrap(await getBridge().providers.testConnection(id));
  },

  async getPrimary(category: string): Promise<ProviderStatusInfo | null> {
    return unwrap(await getBridge().providers.getPrimary(category));
  },

  async getEnabledByCategory(category: string): Promise<ProviderStatusInfo[]> {
    return unwrap(await getBridge().providers.getEnabledByCategory(category));
  },

  async hasAvailable(category: string): Promise<boolean> {
    return unwrap(await getBridge().providers.hasAvailable(category));
  },

  async installFfmpeg(): Promise<{ ok: boolean; message: string }> {
    return unwrap(await getBridge().providers.installFfmpeg());
  },

  async openSignup(id: ProviderId): Promise<void> {
    unwrap(await getBridge().providers.openSignup(id));
  },
};

export { getErrorMessage };
