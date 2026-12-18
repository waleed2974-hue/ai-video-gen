import type { Project, Scene } from '../../../shared/projects';
import { CONTENT_TYPE_LABELS } from '../../../shared/projects';
import type { ProviderManager } from '../provider-manager';
import { clamp, fetchWithTimeout, httpError, throwIfCancelled } from './tools';

export interface ScriptResult {
  scenes: Scene[];
  provider: string;
  /** Problems with providers that were tried before the one that worked. */
  warnings: string[];
}

const WORDS_PER_SECOND = 2.4;

const LANGUAGE_RULES: Record<Project['language'], string> = {
  auto: 'Write the narration in the same language as the source text.',
  english: 'Write the narration in English.',
  urdu: 'Write the narration in Urdu using Urdu (Arabic) script.',
  hindi: 'Write the narration in Hindi using Devanagari script.',
  'roman-urdu': 'Write the narration in Roman Urdu (Urdu words written with English letters).',
};

export function targetWords(duration: number): number {
  return Math.max(12, Math.round(duration * WORDS_PER_SECOND));
}

export function targetScenes(duration: number): number {
  return clamp(Math.round(duration / 7), 2, 15);
}

function buildPrompt(project: Project): { system: string; user: string } {
  const words = targetWords(project.duration);
  const scenes = targetScenes(project.duration);

  const system =
    'You write voice-over scripts for vertical short-form videos (TikTok, Reels, Shorts). ' +
    'You always answer with valid JSON only, no markdown.';

  const user = [
    `Turn the source text into a ${project.duration}-second ${CONTENT_TYPE_LABELS[project.contentType].toLowerCase()} video.`,
    `Rules:`,
    `- About ${words} words of narration in total, split into exactly ${scenes} scenes.`,
    `- Start with a strong hook in the first scene. End with a short closing line.`,
    `- ${LANGUAGE_RULES[project.language]}`,
    `- Narration must be plain spoken text: no emojis, hashtags, stage directions or scene labels.`,
    `- For each scene give "search": 2 to 4 simple ENGLISH words describing footage to find on a stock video site (for example "city night traffic").`,
    `Answer with JSON exactly like: {"scenes":[{"narration":"...","search":"..."}]}`,
    ``,
    `Title: ${project.title}`,
    `Source text:`,
    project.originalContent.slice(0, 12_000),
  ].join('\n');

  return { system, user };
}

/** Pull the scenes array out of a model answer, tolerating extra text around the JSON. */
export function parseScenes(text: string): Scene[] {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('The AI answer did not contain a script.');

  const parsed = JSON.parse(text.slice(start, end + 1)) as {
    scenes?: Array<{ narration?: unknown; search?: unknown; text?: unknown; query?: unknown }>;
  };

  const scenes = (parsed.scenes ?? [])
    .map((scene) => ({
      narration: String(scene.narration ?? scene.text ?? '').replace(/\s+/g, ' ').trim(),
      search: String(scene.search ?? scene.query ?? '').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim(),
    }))
    .filter((scene) => scene.narration.length > 0);

  if (scenes.length === 0) throw new Error('The AI answer had no usable scenes.');
  return scenes.map((scene) => ({ ...scene, search: scene.search || 'abstract background' }));
}

async function callGroq(manager: ProviderManager, project: Project, signal: AbortSignal): Promise<string> {
  const config = await manager.getRuntimeConfig('groq');
  if (!config?.apiKey) throw new Error('Groq has no API key.');
  const { system, user } = buildPrompt(project);

  const response = await fetchWithTimeout(
    `${config.endpoint}/chat/completions`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.model,
        temperature: 0.7,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    },
    90_000,
    signal,
  );
  if (!response.ok) throw await httpError('Groq', response);
  const body = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return body.choices?.[0]?.message?.content ?? '';
}

async function callGemini(manager: ProviderManager, project: Project, signal: AbortSignal): Promise<string> {
  const config = await manager.getRuntimeConfig('gemini');
  if (!config?.apiKey) throw new Error('Gemini has no API key.');
  const { system, user } = buildPrompt(project);
  const model = config.model.replace(/^models\//, '');

  const response = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: { 'x-goog-api-key': config.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { temperature: 0.7, responseMimeType: 'application/json' },
      }),
    },
    90_000,
    signal,
  );
  if (!response.ok) throw await httpError('Gemini', response);
  const body = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
}

async function callOllama(manager: ProviderManager, project: Project, signal: AbortSignal): Promise<string> {
  const config = await manager.getRuntimeConfig('ollama');
  if (!config) throw new Error('Ollama is not available.');
  const { system, user } = buildPrompt(project);

  const response = await fetchWithTimeout(
    `${config.endpoint}/api/chat`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.model,
        stream: false,
        format: 'json',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    },
    5 * 60_000,
    signal,
  );
  if (!response.ok) throw await httpError('Ollama', response);
  const body = (await response.json()) as { message?: { content?: string } };
  return body.message?.content ?? '';
}

const WRITERS: Record<string, (m: ProviderManager, p: Project, s: AbortSignal) => Promise<string>> = {
  groq: callGroq,
  gemini: callGemini,
  ollama: callOllama,
};

const STOP_WORDS = new Set(
  'the a an and or but if of to in on at for with from by is are was were be been it this that these those you your we our they their he she his her as not no can will just about into over than then so very more most also has have had do does did what when where who why how which there here all any some'.split(
    ' ',
  ),
);

/** Simple keyword pick for stock-video searches when no AI is available. */
function keywords(text: string, fallback: string): string {
  const words = (text.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !STOP_WORDS.has(w));
  const unique = [...new Set(words)].sort((a, b) => b.length - a.length).slice(0, 3);
  return unique.length ? unique.join(' ') : fallback;
}

/**
 * Offline fallback: use the user's own text as the narration, trimmed to the
 * target length and split into scenes by sentence.
 */
export function scriptFromText(project: Project): Scene[] {
  const maxWords = targetWords(project.duration);
  const sentences = project.originalContent
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?۔।])\s+/u)
    .map((s) => s.trim())
    .filter(Boolean);

  const picked: string[] = [];
  let count = 0;
  for (const sentence of sentences) {
    const words = sentence.split(' ').length;
    if (count > 0 && count + words > maxWords) break;
    picked.push(words > maxWords ? sentence.split(' ').slice(0, maxWords).join(' ') : sentence);
    count += Math.min(words, maxWords);
  }

  const sceneCount = clamp(Math.min(targetScenes(project.duration), picked.length), 1, 15);
  const perScene = Math.ceil(picked.length / sceneCount);
  const fallbackQuery = CONTENT_TYPE_LABELS[project.contentType].toLowerCase();
  const scenes: Scene[] = [];

  for (let i = 0; i < picked.length; i += perScene) {
    const narration = picked.slice(i, i + perScene).join(' ');
    scenes.push({ narration, search: keywords(narration, fallbackQuery) });
  }
  return scenes;
}

export async function generateScript(
  manager: ProviderManager,
  project: Project,
  signal: AbortSignal,
): Promise<ScriptResult> {
  const warnings: string[] = [];
  const providers = await manager.getUsableProviders('content-writing');

  for (const provider of providers) {
    const writer = WRITERS[provider.id];
    if (!writer) continue;
    throwIfCancelled(signal);

    try {
      const scenes = parseScenes(await writer(manager, project, signal));
      return { scenes, provider: provider.name, warnings };
    } catch (error) {
      throwIfCancelled(signal);
      warnings.push(`${provider.name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return { scenes: scriptFromText(project), provider: 'Your text (no AI)', warnings };
}
