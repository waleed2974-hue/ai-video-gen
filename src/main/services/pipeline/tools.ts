import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { FFMPEG_MISSING_MESSAGE, findFfmpeg } from '../ffmpeg-locator';

/** Path of the FFmpeg program, or a clear error if it is not installed. */
export async function ffmpegPath(): Promise<string> {
  const found = await findFfmpeg();
  if (!found) throw new Error(FFMPEG_MISSING_MESSAGE);
  return found;
}

export class PipelineCancelled extends Error {
  constructor() {
    super('Video creation was cancelled.');
    this.name = 'PipelineCancelled';
  }
}

export function throwIfCancelled(signal: AbortSignal): void {
  if (signal.aborted) throw new PipelineCancelled();
}

export interface RunResult {
  stdout: string;
  stderr: string;
  code: number | null;
}

/**
 * Run a command without a shell (arguments are passed as-is, so paths with
 * spaces are safe). Kills the process when the signal aborts.
 */
export function runCommand(
  command: string,
  args: string[],
  options: { cwd?: string; signal?: AbortSignal; timeoutMs?: number; onStderr?: (chunk: string) => void } = {},
): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(command, args, { cwd: options.cwd, windowsHide: true });
    } catch (error) {
      reject(error);
      return;
    }

    let stdout = '';
    let stderr = '';
    let settled = false;

    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onAbort);
      fn();
    };

    const onAbort = () => {
      child.kill();
      finish(() => reject(new PipelineCancelled()));
    };

    const timer = setTimeout(() => {
      child.kill();
      finish(() => reject(new Error(`${command} took too long and was stopped.`)));
    }, options.timeoutMs ?? 10 * 60_000);

    options.signal?.addEventListener('abort', onAbort);

    child.stdout?.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr?.on('data', (chunk: Buffer) => {
      const text = chunk.toString();
      stderr += text;
      if (stderr.length > 200_000) stderr = stderr.slice(-100_000);
      options.onStderr?.(text);
    });
    child.on('error', (error) => finish(() => reject(error)));
    child.on('close', (code) => finish(() => resolve({ stdout, stderr, code })));
  });
}

/** Last meaningful lines of FFmpeg's log, for error messages. */
function ffmpegErrorTail(stderr: string): string {
  const lines = stderr
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.slice(-3).join(' · ').slice(0, 400);
}

export async function runFfmpeg(
  args: string[],
  options: { cwd?: string; signal?: AbortSignal; onTime?: (seconds: number) => void } = {},
): Promise<void> {
  let result: RunResult;
  try {
    result = await runCommand(await ffmpegPath(), ['-hide_banner', '-nostdin', ...args], {
      cwd: options.cwd,
      signal: options.signal,
      onStderr: options.onTime
        ? (chunk) => {
            const match = /time=(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(chunk);
            if (match) options.onTime!(Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]));
          }
        : undefined,
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new Error(FFMPEG_MISSING_MESSAGE);
    }
    throw error;
  }

  if (result.code !== 0) {
    throw new Error(`FFmpeg failed: ${ffmpegErrorTail(result.stderr)}`);
  }
}

/** Media duration in seconds, read from FFmpeg's input summary (no ffprobe needed). */
export async function mediaDuration(file: string, signal?: AbortSignal): Promise<number> {
  const result = await runCommand(await ffmpegPath(), ['-hide_banner', '-i', file], { signal, timeoutMs: 60_000 });
  const match = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(result.stderr);
  if (!match) throw new Error(`Could not read the length of ${file}.`);
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

export async function hasFfmpegFilter(name: string): Promise<boolean> {
  try {
    const result = await runCommand(await ffmpegPath(), ['-hide_banner', '-filters'], { timeoutMs: 30_000 });
    return new RegExp(`\\s${name}\\s`).test(result.stdout);
  } catch {
    return false;
  }
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 60_000,
  signal?: AbortSignal,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (signal?.aborted) throw new PipelineCancelled();
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error(`The request to ${new URL(url).host} timed out.`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/** Short readable error text from a failed HTTP response. */
export async function httpError(name: string, response: Response): Promise<Error> {
  const body = await response.text().catch(() => '');
  let detail = body.slice(0, 200);
  try {
    const json = JSON.parse(body) as { error?: { message?: string } | string; message?: string };
    detail =
      (typeof json.error === 'string' ? json.error : json.error?.message) ?? json.message ?? detail;
  } catch {
    // not JSON
  }
  if (response.status === 401 || response.status === 403) {
    return new Error(`${name} rejected the API key.`);
  }
  if (response.status === 429) {
    return new Error(`${name} free-tier limit reached.`);
  }
  return new Error(`${name} error ${response.status}${detail ? `: ${detail}` : ''}`);
}

export async function downloadToFile(
  url: string,
  file: string,
  signal: AbortSignal,
  init: RequestInit = {},
  maxBytes = 80 * 1024 * 1024,
): Promise<void> {
  const response = await fetchWithTimeout(url, init, 120_000, signal);
  if (!response.ok) throw await httpError(new URL(url).host, response);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > maxBytes) throw new Error('Downloaded file is too large.');
  await writeFile(file, buffer);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
