import type { ProviderStatus } from './providers';
import type { CreateProjectInput, Project } from './projects';
import type {
  ProviderConfigInput,
  ProviderConnectionTestResult,
  ProviderId,
  ProviderStatusInfo,
} from './provider-config';
import type { PipelineProgress, VoicePreviewInput, VoicePreviewResult } from './pipeline';

export interface IpcError {
  code: string;
  message: string;
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: IpcError };

export interface DeleteProjectResult {
  deleted: boolean;
}

export interface ReelForgeBridge {
  projects: {
    list: () => Promise<Result<Project[]>>;
    get: (id: string) => Promise<Result<Project | null>>;
    create: (input: CreateProjectInput) => Promise<Result<Project>>;
    delete: (id: string) => Promise<Result<DeleteProjectResult>>;
  };
  providers: {
    status: () => Promise<Result<ProviderStatus[]>>;
    listConfigs: () => Promise<Result<ProviderStatusInfo[]>>;
    saveConfig: (input: ProviderConfigInput) => Promise<Result<ProviderStatusInfo>>;
    deleteConfig: (id: ProviderId) => Promise<Result<{ deleted: boolean }>>;
    testConnection: (id: ProviderId) => Promise<Result<ProviderConnectionTestResult>>;
    getPrimary: (category: string) => Promise<Result<ProviderStatusInfo | null>>;
    getEnabledByCategory: (category: string) => Promise<Result<ProviderStatusInfo[]>>;
    hasAvailable: (category: string) => Promise<Result<boolean>>;
    openSignup: (id: ProviderId) => Promise<Result<{ opened: boolean }>>;
    installFfmpeg: () => Promise<Result<{ ok: boolean; message: string }>>;
  };
  pipeline: {
    start: (projectId: string) => Promise<Result<PipelineProgress>>;
    cancel: (projectId: string) => Promise<Result<{ cancelled: boolean }>>;
    status: (projectId: string) => Promise<Result<PipelineProgress | null>>;
    openVideo: (projectId: string) => Promise<Result<{ opened: boolean }>>;
    showInFolder: (projectId: string) => Promise<Result<{ opened: boolean }>>;
    previewVoice: (input: VoicePreviewInput) => Promise<Result<VoicePreviewResult>>;
    /** Subscribe to live progress. Returns an unsubscribe function. */
    onProgress: (listener: (progress: PipelineProgress) => void) => () => void;
  };
}
