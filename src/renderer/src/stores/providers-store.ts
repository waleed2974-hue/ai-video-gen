import { create } from 'zustand';
import type {
  ProviderCategory,
  ProviderConnectionTestResult,
  ProviderConfigInput,
  ProviderId,
  ProviderStatusInfo,
} from '@shared/provider-config';
import { providersService, getErrorMessage } from '../services/providers';

interface ProvidersState {
  providers: ProviderStatusInfo[];
  isLoading: boolean;
  hasLoaded: boolean;
  error: string | null;
  testResult: ProviderConnectionTestResult | null;
  /** Ids of providers whose connection test is currently running. */
  testingIds: ProviderId[];
  /** True while any test is running (kept for existing callers). */
  isTesting: boolean;
  loadProviders: (force?: boolean) => Promise<void>;
  saveProviderConfig: (input: ProviderConfigInput) => Promise<ProviderStatusInfo>;
  deleteProviderConfig: (id: string) => Promise<void>;
  testProviderConnection: (id: string) => Promise<ProviderConnectionTestResult>;
  testAllProviders: () => Promise<void>;
  openSignup: (id: string) => Promise<void>;
  /** Install FFmpeg with winget; returns a message to show. */
  installFfmpeg: () => Promise<{ ok: boolean; message: string }>;
  isInstallingFfmpeg: boolean;
  getPrimaryProvider: (category: ProviderCategory) => Promise<ProviderStatusInfo | null>;
  getEnabledByCategory: (category: ProviderCategory) => Promise<ProviderStatusInfo[]>;
  hasAvailableProvider: (category: ProviderCategory) => Promise<boolean>;
  clearError: () => void;
  clearTestResult: () => void;
}

export const useProvidersStore = create<ProvidersState>((set, get) => {
  const setTesting = (id: ProviderId, on: boolean) =>
    set((state) => {
      const testingIds = on
        ? [...new Set([...state.testingIds, id])]
        : state.testingIds.filter((t) => t !== id);
      return { testingIds, isTesting: testingIds.length > 0 };
    });

  return {
    providers: [],
    isLoading: false,
    hasLoaded: false,
    error: null,
    testResult: null,
    testingIds: [],
    isTesting: false,
    isInstallingFfmpeg: false,

    installFfmpeg: async () => {
      set({ isInstallingFfmpeg: true, error: null });
      try {
        const result = await providersService.installFfmpeg();
        set({ providers: await providersService.status() });
        if (!result.ok) set({ error: result.message });
        return result;
      } catch (error) {
        const message = getErrorMessage(error);
        set({ error: message });
        return { ok: false, message };
      } finally {
        set({ isInstallingFfmpeg: false });
      }
    },

    loadProviders: async (force = false) => {
      const { isLoading, hasLoaded } = get();
      if (isLoading || (hasLoaded && !force)) return;

      set({ isLoading: true, error: null });

      try {
        const providers = await providersService.status();
        set({ providers, isLoading: false, hasLoaded: true });
      } catch (error) {
        set({ isLoading: false, error: getErrorMessage(error) });
      }
    },

    saveProviderConfig: async (input) => {
      set({ error: null });
      setTesting(input.id, true);

      try {
        // Saving also tests the provider (and any provider sharing its key),
        // so refresh the whole list afterwards.
        const provider = await providersService.saveConfig(input);
        set({ providers: await providersService.status() });
        return provider;
      } catch (error) {
        set({ error: getErrorMessage(error) });
        throw error;
      } finally {
        setTesting(input.id, false);
      }
    },

    deleteProviderConfig: async (id: ProviderId) => {
      set({ error: null });

      try {
        await providersService.deleteConfig(id);
        // The provider stays in the list, back at its default settings.
        set({ providers: await providersService.status() });
      } catch (error) {
        set({ error: getErrorMessage(error) });
        throw error;
      }
    },

    testProviderConnection: async (id: ProviderId) => {
      set({ error: null, testResult: null });
      setTesting(id, true);

      try {
        const result = await providersService.testConnection(id);
        set({ testResult: result, providers: await providersService.status() });
        return result;
      } catch (error) {
        const message = getErrorMessage(error);
        const result = {
          id,
          success: false,
          latencyMs: null,
          error: message,
          testedAt: new Date().toISOString(),
        };
        set({ testResult: result, error: message });
        throw error;
      } finally {
        setTesting(id, false);
      }
    },

    testAllProviders: async () => {
      const ready = get().providers.filter((p) => p.enabled && p.configured);
      await Promise.allSettled(ready.map((p) => get().testProviderConnection(p.id)));
    },

    openSignup: async (id: ProviderId) => {
      try {
        await providersService.openSignup(id);
      } catch (error) {
        set({ error: getErrorMessage(error) });
      }
    },

    getPrimaryProvider: async (category) => providersService.getPrimary(category),

    getEnabledByCategory: async (category) => providersService.getEnabledByCategory(category),

    hasAvailableProvider: async (category) => providersService.hasAvailable(category),

    clearError: () => set({ error: null }),
    clearTestResult: () => set({ testResult: null }),
  };
});
