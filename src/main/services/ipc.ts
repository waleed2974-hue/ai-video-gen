import { ipcMain, shell, type BrowserWindow, type IpcMainInvokeEvent } from 'electron';
import type { Result } from '../../shared/ipc';
import { createProjectSchema, projectIdSchema } from '../../shared/projects';
import { getProviderStatuses } from './provider-status';
import type { ProjectRepository } from './project-repository';
import type { ProviderManager } from './provider-manager';
import type { VideoPipeline } from './pipeline/video-pipeline';
import { installFfmpeg } from './ffmpeg-locator';
import { z } from 'zod';
import {
  providerConfigInputSchema,
  providerIdSchema,
  connectionTestInputSchema,
} from '../../shared/provider-config';

const IPC_CHANNELS = {
  projectsList: 'projects:list',
  projectsGet: 'projects:get',
  projectsCreate: 'projects:create',
  projectsDelete: 'projects:delete',
  providersStatus: 'providers:status',
  providersListConfigs: 'providers:listConfigs',
  providersSaveConfig: 'providers:saveConfig',
  providersDeleteConfig: 'providers:deleteConfig',
  providersTestConnection: 'providers:testConnection',
  providersGetPrimary: 'providers:getPrimary',
  providersGetEnabledByCategory: 'providers:getEnabledByCategory',
  providersHasAvailable: 'providers:hasAvailable',
  providersOpenSignup: 'providers:openSignup',
  pipelineStart: 'pipeline:start',
  pipelineCancel: 'pipeline:cancel',
  pipelineStatus: 'pipeline:status',
  pipelineOpenVideo: 'pipeline:openVideo',
  pipelineShowInFolder: 'pipeline:showInFolder',
  pipelinePreviewVoice: 'pipeline:previewVoice',
  providersInstallFfmpeg: 'providers:installFfmpeg',
} as const;

const voicePreviewSchema = z.object({
  text: z.string().trim().min(1, 'Type some text to preview.').max(1000, 'Keep the preview under 1,000 characters.'),
  voice: z.enum(['male', 'female']),
  language: z.string().max(20),
});

interface IpcRegistrationOptions {
  getMainWindow: () => BrowserWindow | null;
  repository: ProjectRepository;
  providerManager: ProviderManager;
  pipeline: VideoPipeline;
}

class AppError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

/** Errors whose message is safe and useful to show to the user. */
class PipelineUserError extends Error {}

function success<T>(data: T): Result<T> {
  return { ok: true, data };
}

function failure(code: string, message: string): Result<never> {
  return { ok: false, error: { code, message } };
}

function assertTrustedSender(
  event: IpcMainInvokeEvent,
  getMainWindow: () => BrowserWindow | null,
): void {
  const mainWindow = getMainWindow();

  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) {
    throw new AppError('UNTRUSTED_SENDER', 'This request did not come from the ReelForge window.');
  }

  const senderUrl = event.senderFrame?.url ?? event.sender.getURL();
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  const isAllowed =
    (devUrl && senderUrl.startsWith(devUrl)) ||
    (!devUrl && senderUrl.startsWith('file://'));

  if (!isAllowed) {
    throw new AppError('UNTRUSTED_ORIGIN', 'This request came from an unsupported origin.');
  }
}

async function guarded<T>(
  event: IpcMainInvokeEvent,
  getMainWindow: () => BrowserWindow | null,
  operation: () => Promise<T> | T,
): Promise<Result<T>> {
  try {
    assertTrustedSender(event, getMainWindow);
    return success(await operation());
  } catch (error) {
    if (error instanceof AppError) {
      return failure(error.code, error.message);
    }

    if (error instanceof PipelineUserError) {
      return failure('PIPELINE_ERROR', error.message);
    }

    console.error('Unhandled ReelForge IPC error:', error);
    return failure('INTERNAL_ERROR', 'The local project service encountered an unexpected error.');
  }
}

export function registerIpcHandlers({
  getMainWindow,
  repository,
  providerManager,
  pipeline,
}: IpcRegistrationOptions): void {
  const parseProjectId = (id: unknown): string => {
    const parsed = projectIdSchema.safeParse(id);
    if (!parsed.success) {
      throw new AppError('VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Invalid project id.');
    }
    return parsed.data;
  };

  const readyVideo = async (id: unknown): Promise<string> => {
    const project = await repository.get(parseProjectId(id));
    if (!project?.outputPath) {
      throw new AppError('NOT_FOUND', 'This project does not have a finished video yet.');
    }
    return project.outputPath;
  };

  // Installs FFmpeg with winget (user scope, free), then re-tests it.
  let installing: Promise<{ ok: boolean; message: string }> | null = null;
  ipcMain.handle(IPC_CHANNELS.providersInstallFfmpeg, (event) =>
    guarded(event, getMainWindow, async () => {
      installing ??= installFfmpeg().finally(() => {
        installing = null;
      });
      const result = await installing;
      await providerManager.testProviderConnection('ffmpeg');
      return result;
    }),
  );

  // --- Video pipeline ---
  ipcMain.handle(IPC_CHANNELS.pipelineStart, (event, id: unknown) =>
    guarded(event, getMainWindow, async () => {
      try {
        return await pipeline.start(parseProjectId(id));
      } catch (error) {
        if (error instanceof AppError) throw error;
        throw new PipelineUserError(error instanceof Error ? error.message : String(error));
      }
    }),
  );

  ipcMain.handle(IPC_CHANNELS.pipelineCancel, (event, id: unknown) =>
    guarded(event, getMainWindow, () => ({ cancelled: pipeline.cancel(parseProjectId(id)) })),
  );

  ipcMain.handle(IPC_CHANNELS.pipelineStatus, (event, id: unknown) =>
    guarded(event, getMainWindow, () => pipeline.getStatus(parseProjectId(id))),
  );

  ipcMain.handle(IPC_CHANNELS.pipelineOpenVideo, (event, id: unknown) =>
    guarded(event, getMainWindow, async () => {
      const file = await readyVideo(id);
      const error = await shell.openPath(file);
      if (error) throw new AppError('OPEN_FAILED', `Could not open the video: ${error}`);
      return { opened: true };
    }),
  );

  ipcMain.handle(IPC_CHANNELS.pipelineShowInFolder, (event, id: unknown) =>
    guarded(event, getMainWindow, async () => {
      shell.showItemInFolder(await readyVideo(id));
      return { opened: true };
    }),
  );

  ipcMain.handle(IPC_CHANNELS.pipelinePreviewVoice, (event, input: unknown) =>
    guarded(event, getMainWindow, async () => {
      const parsed = voicePreviewSchema.safeParse(input);
      if (!parsed.success) {
        throw new AppError('VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Invalid preview.');
      }
      try {
        return await pipeline.previewVoice(parsed.data);
      } catch (error) {
        throw new PipelineUserError(error instanceof Error ? error.message : String(error));
      }
    }),
  );

  // --- Project IPC (existing, unchanged) ---
  ipcMain.handle(IPC_CHANNELS.projectsList, (event) =>
    guarded(event, getMainWindow, () => repository.list()),
  );

  ipcMain.handle(IPC_CHANNELS.projectsGet, (event, id: unknown) =>
    guarded(event, getMainWindow, async () => {
      const parsed = projectIdSchema.safeParse(id);
      if (!parsed.success) {
        throw new AppError(
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Invalid project id.',
        );
      }

      return repository.get(parsed.data);
    }),
  );

  ipcMain.handle(IPC_CHANNELS.projectsCreate, (event, input: unknown) =>
    guarded(event, getMainWindow, async () => {
      const parsed = createProjectSchema.safeParse(input);

      if (!parsed.success) {
        throw new AppError(
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Project details are invalid.',
        );
      }

      return repository.create(parsed.data);
    }),
  );

  ipcMain.handle(IPC_CHANNELS.projectsDelete, (event, id: unknown) =>
    guarded(event, getMainWindow, async () => {
      const parsed = projectIdSchema.safeParse(id);
      if (!parsed.success) {
        throw new AppError(
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Invalid project id.',
        );
      }

      pipeline.cancel(parsed.data);
      const deleted = await repository.delete(parsed.data);
      return { deleted };
    }),
  );

  // --- Legacy provider status ---
  ipcMain.handle(IPC_CHANNELS.providersStatus, (event) =>
    guarded(event, getMainWindow, () =>
      getProviderStatuses().map(({ id, name, role, state, note }) => ({
        id,
        name,
        role,
        state,
        note,
      })),
    ),
  );

  // --- New provider config IPC ---
  ipcMain.handle(IPC_CHANNELS.providersListConfigs, (event) =>
    guarded(event, getMainWindow, () => providerManager.getAllProviderStatuses()),
  );

  ipcMain.handle(IPC_CHANNELS.providersSaveConfig, (event, input: unknown) =>
    guarded(event, getMainWindow, async () => {
      const parsed = providerConfigInputSchema.safeParse(input);
      if (!parsed.success) {
        throw new AppError(
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Provider configuration is invalid.',
        );
      }

      return providerManager.saveProviderConfig(parsed.data);
    }),
  );

  ipcMain.handle(IPC_CHANNELS.providersDeleteConfig, (event, id: unknown) =>
    guarded(event, getMainWindow, async () => {
      const parsed = providerIdSchema.safeParse(id);
      if (!parsed.success) {
        throw new AppError(
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Invalid provider id.',
        );
      }

      await providerManager.deleteProviderConfig(parsed.data);
      return { deleted: true };
    }),
  );

  ipcMain.handle(IPC_CHANNELS.providersTestConnection, (event, id: unknown) =>
    guarded(event, getMainWindow, async () => {
      const parsed = connectionTestInputSchema.safeParse(id);
      if (!parsed.success) {
        throw new AppError(
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Invalid provider id.',
        );
      }

      return providerManager.testProviderConnection(parsed.data.id);
    }),
  );

  ipcMain.handle(IPC_CHANNELS.providersGetPrimary, (event, category: unknown) =>
    guarded(event, getMainWindow, async () => {
      if (typeof category !== 'string') {
        throw new AppError('VALIDATION_ERROR', 'Category is required.');
      }
      return providerManager.getPrimaryProvider(category);
    }),
  );

  ipcMain.handle(IPC_CHANNELS.providersGetEnabledByCategory, (event, category: unknown) =>
    guarded(event, getMainWindow, async () => {
      if (typeof category !== 'string') {
        throw new AppError('VALIDATION_ERROR', 'Category is required.');
      }
      return providerManager.getEnabledProviders(category);
    }),
  );

  // Opens the provider's own free sign-up / download page in the default
  // browser. Only URLs from the built-in provider list can be opened.
  ipcMain.handle(IPC_CHANNELS.providersOpenSignup, (event, id: unknown) =>
    guarded(event, getMainWindow, async () => {
      const parsed = providerIdSchema.safeParse(id);
      if (!parsed.success) {
        throw new AppError('VALIDATION_ERROR', 'Invalid provider id.');
      }

      const url = providerManager.getSignupUrl(parsed.data);
      if (!url || !url.startsWith('https://')) {
        throw new AppError('NOT_FOUND', 'This provider has no sign-up page.');
      }

      await shell.openExternal(url);
      return { opened: true };
    }),
  );

  ipcMain.handle(IPC_CHANNELS.providersHasAvailable, (event, category: unknown) =>
    guarded(event, getMainWindow, async () => {
      if (typeof category !== 'string') {
        throw new AppError('VALIDATION_ERROR', 'Category is required.');
      }
      return providerManager.hasAvailableProvider(category);
    }),
  );
}
