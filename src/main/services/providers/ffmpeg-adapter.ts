import { BaseProviderAdapter, type AdapterConfig } from './base-adapter';
import type { ProviderConnectionTestResult } from '../../../shared/provider-config';
import { FFMPEG_MISSING_MESSAGE, findFfmpeg, resetFfmpegCache } from '../ffmpeg-locator';

/**
 * FFmpeg (free, local). Looks on PATH and in the usual install folders
 * (winget, scoop, chocolatey, C:\\ffmpeg) and runs `ffmpeg -version`.
 */
export class FfmpegAdapter extends BaseProviderAdapter {
  async testConnection(_config: AdapterConfig): Promise<ProviderConnectionTestResult> {
    const start = Date.now();
    resetFfmpegCache();
    const found = await findFfmpeg();
    return found ? this.ok(start) : this.fail(start, FFMPEG_MISSING_MESSAGE);
  }
}
