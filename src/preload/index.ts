import { contextBridge, ipcRenderer } from 'electron';
import type { IpcRendererEvent } from 'electron';
import type { ReelForgeBridge } from '../shared/ipc';
import type { PipelineProgress } from '../shared/pipeline';

// Channel names are intentionally inlined. The sandboxed preload must not load
// runtime code from local modules; shared imports here are type-only.
const api: ReelForgeBridge = {
  projects: {
    list: () => ipcRenderer.invoke('projects:list'),
    get: (id) => ipcRenderer.invoke('projects:get', id),
    create: (input) => ipcRenderer.invoke('projects:create', input),
    delete: (id) => ipcRenderer.invoke('projects:delete', id),
  },
  providers: {
    status: () => ipcRenderer.invoke('providers:status'),
    listConfigs: () => ipcRenderer.invoke('providers:listConfigs'),
    saveConfig: (input) => ipcRenderer.invoke('providers:saveConfig', input),
    deleteConfig: (id) => ipcRenderer.invoke('providers:deleteConfig', id),
    testConnection: (id) => ipcRenderer.invoke('providers:testConnection', { id }),
    getPrimary: (category) => ipcRenderer.invoke('providers:getPrimary', category),
    getEnabledByCategory: (category) =>
      ipcRenderer.invoke('providers:getEnabledByCategory', category),
    hasAvailable: (category) => ipcRenderer.invoke('providers:hasAvailable', category),
    openSignup: (id) => ipcRenderer.invoke('providers:openSignup', id),
    installFfmpeg: () => ipcRenderer.invoke('providers:installFfmpeg'),
  },
  pipeline: {
    start: (projectId) => ipcRenderer.invoke('pipeline:start', projectId),
    cancel: (projectId) => ipcRenderer.invoke('pipeline:cancel', projectId),
    status: (projectId) => ipcRenderer.invoke('pipeline:status', projectId),
    openVideo: (projectId) => ipcRenderer.invoke('pipeline:openVideo', projectId),
    showInFolder: (projectId) => ipcRenderer.invoke('pipeline:showInFolder', projectId),
    previewVoice: (input) => ipcRenderer.invoke('pipeline:previewVoice', input),
    onProgress: (listener) => {
      const handler = (_event: IpcRendererEvent, progress: PipelineProgress) => listener(progress);
      ipcRenderer.on('pipeline:progress', handler);
      return () => {
        ipcRenderer.removeListener('pipeline:progress', handler);
      };
    },
  },
};

contextBridge.exposeInMainWorld('reelForge', api);
