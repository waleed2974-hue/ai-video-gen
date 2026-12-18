import type { ReelForgeBridge } from '@shared/ipc';
import type {
  ProviderConfigInput,
  ProviderConnectionTestResult,
  ProviderStatusInfo,
} from '@shared/provider-config';

declare global {
  interface Window {
    reelForge?: ReelForgeBridge;
  }

  const __APP_VERSION__: string;
}

export {};

export type {
  ProviderConfigInput,
  ProviderConnectionTestResult,
  ProviderStatusInfo,
};
