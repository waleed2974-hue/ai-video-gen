import { execFile } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Finds the FFmpeg program even when it is not on PATH.
 *
 * A fresh `winget install Gyan.FFmpeg` only updates PATH for programs started
 * afterwards, so ReelForge (or the terminal that launched it) often can't see
 * it. This checks the usual install folders directly.
 */

let cached: string | null = null;

function canRun(file: string): Promise<boolean> {
  return new Promise((resolve) => {
    execFile(file, ['-version'], { timeout: 15_000, windowsHide: true }, (error, stdout) => {
      resolve(!error && String(stdout).toLowerCase().includes('ffmpeg version'));
    });
  });
}

/** ffmpeg.exe files inside winget's package folders (e.g. Gyan.FFmpeg_…/ffmpeg-7.1-full_build/bin). */
function wingetPackageCandidates(localAppData: string): string[] {
  const root = path.join(localAppData, 'Microsoft', 'WinGet', 'Packages');
  const results: string[] = [];
  try {
    for (const pkg of readdirSync(root)) {
      if (!/ffmpeg/i.test(pkg)) continue;
      const pkgDir = path.join(root, pkg);
      results.push(path.join(pkgDir, 'bin', 'ffmpeg.exe'));
      for (const inner of readdirSync(pkgDir)) {
        results.push(path.join(pkgDir, inner, 'bin', 'ffmpeg.exe'));
      }
    }
  } catch {
    // folder missing
  }
  return results;
}

function candidates(): string[] {
  const list: string[] = [];
  if (process.env.FFMPEG_PATH) list.push(process.env.FFMPEG_PATH);
  list.push('ffmpeg'); // PATH

  if (process.platform === 'win32') {
    const home = os.homedir();
    const localAppData = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
    const programData = process.env.ProgramData || 'C:\\ProgramData';

    list.push(
      path.join(localAppData, 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe'),
      ...wingetPackageCandidates(localAppData),
      path.join(programFiles, 'WinGet', 'Links', 'ffmpeg.exe'),
      path.join(home, 'scoop', 'shims', 'ffmpeg.exe'),
      path.join(programData, 'chocolatey', 'bin', 'ffmpeg.exe'),
      'C:\\ffmpeg\\bin\\ffmpeg.exe',
      path.join(programFiles, 'ffmpeg', 'bin', 'ffmpeg.exe'),
      path.join(home, 'ffmpeg', 'bin', 'ffmpeg.exe'),
      path.join(home, 'Downloads', 'ffmpeg', 'bin', 'ffmpeg.exe'),
    );
  } else {
    list.push('/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/opt/homebrew/bin/ffmpeg');
  }
  return list;
}

/** Full path (or "ffmpeg") of a working FFmpeg, or null if none was found. */
export async function findFfmpeg(): Promise<string | null> {
  if (cached) return cached;
  for (const candidate of candidates()) {
    if (candidate !== 'ffmpeg' && !existsSync(candidate)) continue;
    if (await canRun(candidate)) {
      cached = candidate;
      return candidate;
    }
  }
  return null;
}

/** Forget the cached location (e.g. after installing). */
export function resetFfmpegCache(): void {
  cached = null;
}

export const FFMPEG_MISSING_MESSAGE =
  'FFmpeg was not found. Go to Settings → Video rendering → FFmpeg and press "Install FFmpeg" (or run: winget install Gyan.FFmpeg in PowerShell), then try again.';

/**
 * Install FFmpeg for the current user with winget (free, no admin rights
 * needed). Takes a minute or two because it downloads about 100 MB.
 */
export function installFfmpeg(): Promise<{ ok: boolean; message: string }> {
  if (process.platform !== 'win32') {
    return Promise.resolve({ ok: false, message: 'Automatic install is only available on Windows.' });
  }

  return new Promise((resolve) => {
    execFile(
      'winget',
      [
        'install',
        '--id',
        'Gyan.FFmpeg',
        '-e',
        '--scope',
        'user',
        '--accept-source-agreements',
        '--accept-package-agreements',
        '--disable-interactivity',
      ],
      { timeout: 15 * 60_000, windowsHide: true, maxBuffer: 10 * 1024 * 1024 },
      async (error, stdout, stderr) => {
        resetFfmpegCache();
        const found = await findFfmpeg();
        if (found) {
          resolve({ ok: true, message: `FFmpeg is installed (${found}).` });
          return;
        }
        const output = `${stdout}\n${stderr}`.trim().split(/\r?\n/).filter(Boolean).slice(-2).join(' ');
        if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') {
          resolve({
            ok: false,
            message:
              'winget is not available on this PC. Download FFmpeg from https://www.gyan.dev/ffmpeg/builds/ , unzip it to C:\\ffmpeg so that C:\\ffmpeg\\bin\\ffmpeg.exe exists, then press Test.',
          });
          return;
        }
        resolve({
          ok: false,
          message: `FFmpeg could not be installed automatically. ${output || ''} Try running: winget install Gyan.FFmpeg in PowerShell.`.trim(),
        });
      },
    );
  });
}
