import { app, BrowserWindow, protocol, session } from 'electron';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { VideoPipeline } from './services/pipeline/video-pipeline';
import { registerIpcHandlers } from './services/ipc';
import { JsonProjectRepository } from './services/project-repository';
import { JsonProviderConfigRepository } from './services/provider-config-repository';
import { ProviderManager } from './services/provider-manager';

const isDevelopment = Boolean(process.env.VITE_DEV_SERVER_URL);

if (process.env.REELFORGE_SMOKE === '1') {
  app.setPath(
    'userData',
    path.join(app.getPath('temp'), 'reelforge-smoke-profile'),
  );
}

app.setName('ReelForge AI');

// Finished videos and voice previews are served to the window through this
// read-only scheme instead of exposing file:// paths.
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'reelforge-media',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
  },
]);

const MEDIA_TYPES: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.wav': 'audio/wav',
};

/** Serve a local media file with HTTP range support (needed for video seeking). */
async function serveMediaFile(file: string, request: Request): Promise<Response> {
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) return new Response('Not found', { status: 404 });

  const type = MEDIA_TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
  const range = /bytes=(\d*)-(\d*)/.exec(request.headers.get('range') ?? '');

  if (range) {
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Math.min(Number(range[2]), info.size - 1) : info.size - 1;
    if (start >= info.size || start > end) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${info.size}` } });
    }
    const stream = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
    return new Response(stream, {
      status: 206,
      headers: {
        'Content-Type': type,
        'Content-Length': String(end - start + 1),
        'Content-Range': `bytes ${start}-${end}/${info.size}`,
        'Accept-Ranges': 'bytes',
      },
    });
  }

  const stream = Readable.toWeb(createReadStream(file)) as ReadableStream;
  return new Response(stream, {
    headers: { 'Content-Type': type, 'Content-Length': String(info.size), 'Accept-Ranges': 'bytes' },
  });
}

let mainWindow: BrowserWindow | null = null;
let providerManager: ProviderManager | null = null;
let pipeline: VideoPipeline | null = null;

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1180,
    minHeight: 720,
    show: false,
    center: true,
    title: 'ReelForge AI',
    backgroundColor: '#07080d',
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', '..', 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      webviewTag: false,
      spellcheck: false,
    },
  });

  mainWindow = window;
  window.center();
  window.setMenuBarVisibility(false);

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  window.webContents.on('will-navigate', (event, url) => {
    const currentUrl = window.webContents.getURL();
    const currentBase = currentUrl.split('#')[0];

    if (url !== currentBase) {
      event.preventDefault();
    }
  });

  window.webContents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });

  window.once('ready-to-show', () => {
    window.show();
    window.focus();
  });

  window.on('closed', () => {
    if (mainWindow === window) {
      mainWindow = null;
    }
  });

  if (isDevelopment && process.env.VITE_DEV_SERVER_URL) {
    void window.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    void window.loadFile(path.join(__dirname, '..', '..', 'dist', 'index.html'));
  }
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();

if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    app.setAppUserModelId('com.reelforge.ai');

    session.defaultSession.setPermissionRequestHandler(
      (_webContents, _permission, callback) => callback(false),
    );
    session.defaultSession.setPermissionCheckHandler(() => false);

    const repository = new JsonProjectRepository(
      path.join(app.getPath('userData'), 'data', 'projects.json'),
    );

    const configRepository = new JsonProviderConfigRepository(
      path.join(app.getPath('userData'), 'data', 'provider-configs.json'),
    );

    providerManager = new ProviderManager(configRepository);

    pipeline = new VideoPipeline(repository, providerManager, () => mainWindow, {
      workRoot: path.join(app.getPath('userData'), 'work'),
      previewRoot: path.join(app.getPath('userData'), 'previews'),
      outputRoot:
        process.env.REELFORGE_SMOKE === '1'
          ? path.join(app.getPath('userData'), 'videos')
          : path.join(app.getPath('videos'), 'ReelForge'),
    });
    await pipeline.recoverInterrupted();

    const mediaPipeline = pipeline;
    protocol.handle('reelforge-media', async (request) => {
      const url = new URL(request.url);
      const id = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
      const file = await mediaPipeline.resolveMediaFile(url.hostname, id);
      return file ? serveMediaFile(file, request) : new Response('Not found', { status: 404 });
    });

    registerIpcHandlers({
      getMainWindow: () => mainWindow,
      repository,
      providerManager,
      pipeline,
    });

    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('before-quit', () => {
    pipeline?.cancelAll();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
