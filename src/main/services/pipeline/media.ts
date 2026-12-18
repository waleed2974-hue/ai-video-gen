import path from 'node:path';
import type { ProviderManager } from '../provider-manager';
import { downloadToFile, fetchWithTimeout, httpError, throwIfCancelled } from './tools';

export interface ClipCandidate {
  id: string;
  url: string;
  width: number;
  height: number;
  duration: number;
  source: string;
}

export interface SceneMedia {
  /** Downloaded clip, or null when a plain background should be used. */
  file: string | null;
  source: string;
}

async function searchPexels(
  apiKey: string,
  query: string,
  signal: AbortSignal,
): Promise<ClipCandidate[]> {
  const url = new URL('https://api.pexels.com/videos/search');
  url.searchParams.set('query', query);
  url.searchParams.set('orientation', 'portrait');
  url.searchParams.set('per_page', '10');

  const response = await fetchWithTimeout(url.toString(), { headers: { Authorization: apiKey } }, 30_000, signal);
  if (!response.ok) throw await httpError('Pexels', response);

  const body = (await response.json()) as {
    videos?: Array<{
      id: number;
      duration: number;
      video_files?: Array<{ link: string; width: number | null; height: number | null; file_type?: string }>;
    }>;
  };

  const candidates: ClipCandidate[] = [];
  for (const video of body.videos ?? []) {
    // Prefer a file around 1080 px wide: sharp enough, not huge to download.
    const files = (video.video_files ?? [])
      .filter((f) => f.file_type === 'video/mp4' && f.width && f.height)
      .sort((a, b) => Math.abs((a.width ?? 0) - 1080) - Math.abs((b.width ?? 0) - 1080));
    const file = files[0];
    if (file) {
      candidates.push({
        id: `pexels-${video.id}`,
        url: file.link,
        width: file.width ?? 0,
        height: file.height ?? 0,
        duration: video.duration,
        source: 'Pexels',
      });
    }
  }
  return candidates;
}

async function searchPixabay(
  apiKey: string,
  query: string,
  signal: AbortSignal,
): Promise<ClipCandidate[]> {
  const url = new URL('https://pixabay.com/api/videos/');
  url.searchParams.set('key', apiKey);
  url.searchParams.set('q', query.slice(0, 100));
  url.searchParams.set('per_page', '10');
  url.searchParams.set('safesearch', 'true');

  const response = await fetchWithTimeout(url.toString(), {}, 30_000, signal);
  if (!response.ok) throw await httpError('Pixabay', response);

  const body = (await response.json()) as {
    hits?: Array<{
      id: number;
      duration: number;
      videos?: Record<string, { url: string; width: number; height: number }>;
    }>;
  };

  const candidates: ClipCandidate[] = [];
  for (const hit of body.hits ?? []) {
    const file = hit.videos?.medium?.url ? hit.videos.medium : hit.videos?.small;
    if (file?.url) {
      candidates.push({
        id: `pixabay-${hit.id}`,
        url: file.url,
        width: file.width,
        height: file.height,
        duration: hit.duration,
        source: 'Pixabay',
      });
    }
  }
  // Portrait clips crop best into 9:16.
  return candidates.sort((a, b) => Number(b.height > b.width) - Number(a.height > a.width));
}

const SEARCHERS: Record<string, typeof searchPexels> = {
  pexels: searchPexels,
  pixabay: searchPixabay,
};

/**
 * Find and download one stock clip per scene. Clips are not reused between
 * scenes when another match exists. Scenes without a clip get a plain
 * background during rendering.
 */
export async function fetchSceneMedia(
  manager: ProviderManager,
  queries: string[],
  fallbackQuery: string,
  workDir: string,
  signal: AbortSignal,
  onProgress: (done: number, total: number) => void,
): Promise<{ media: SceneMedia[]; providers: string[]; warnings: string[] }> {
  const warnings: string[] = [];
  const usedIds = new Set<string>();
  const usedProviders = new Set<string>();
  const media: SceneMedia[] = [];

  const providers = [];
  for (const provider of await manager.getUsableProviders('video-media')) {
    const config = await manager.getRuntimeConfig(provider.id);
    if (config?.apiKey && SEARCHERS[provider.id]) {
      providers.push({ id: provider.id, name: provider.name, apiKey: config.apiKey });
    }
  }

  if (providers.length === 0) {
    warnings.push('No stock video provider is set up (add a free Pexels key in Settings). Using plain backgrounds.');
  }

  const failedProviders = new Set<string>();

  for (const [index, query] of queries.entries()) {
    throwIfCancelled(signal);
    let chosen: SceneMedia | null = null;

    for (const provider of providers) {
      if (chosen || failedProviders.has(provider.id)) continue;

      for (const q of [query, fallbackQuery]) {
        if (chosen) break;
        try {
          const candidates = await SEARCHERS[provider.id](provider.apiKey, q, signal);
          const pick =
            candidates.find((c) => !usedIds.has(c.id) && c.duration >= 3) ??
            candidates.find((c) => c.duration >= 3) ??
            candidates[0];
          if (!pick) continue;

          const file = path.join(workDir, `clip_${index}.mp4`);
          await downloadToFile(pick.url, file, signal);
          usedIds.add(pick.id);
          usedProviders.add(provider.name);
          chosen = { file, source: provider.name };
        } catch (error) {
          throwIfCancelled(signal);
          const message = error instanceof Error ? error.message : String(error);
          warnings.push(`${provider.name}: ${message}`);
          // A bad key or used-up quota will not fix itself for the next scene.
          if (/rejected the API key|limit reached/.test(message)) failedProviders.add(provider.id);
          break;
        }
      }
    }

    media.push(chosen ?? { file: null, source: 'Plain background' });
    onProgress(index + 1, queries.length);
  }

  return { media, providers: [...usedProviders], warnings };
}
