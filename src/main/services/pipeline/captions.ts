import { readFile } from 'node:fs/promises';
import type { ProviderManager } from '../provider-manager';
import { fetchWithTimeout, httpError, throwIfCancelled } from './tools';

export interface Cue {
  start: number;
  end: number;
  text: string;
}

const MAX_WORDS_PER_CUE = 5;
const MAX_CUE_SECONDS = 2.8;

/**
 * Captions timed from the script: each scene's text is spread over the length
 * of its own voice clip, in short chunks sized by character count.
 */
export function captionsFromScript(narrations: string[], durations: number[]): Cue[] {
  const cues: Cue[] = [];
  let offset = 0;

  narrations.forEach((narration, index) => {
    const duration = durations[index] ?? 0;
    const words = narration.split(/\s+/).filter(Boolean);
    const chunks: string[] = [];
    for (let i = 0; i < words.length; i += MAX_WORDS_PER_CUE) {
      chunks.push(words.slice(i, i + MAX_WORDS_PER_CUE).join(' '));
    }
    const totalChars = chunks.reduce((sum, c) => sum + c.length, 0) || 1;

    let t = offset;
    for (const chunk of chunks) {
      const length = (duration * chunk.length) / totalChars;
      cues.push({ start: t, end: t + length, text: chunk });
      t += length;
    }
    offset += duration;
  });

  return cues;
}

/** Split long cues (from Whisper segments) into short readable pieces. */
function splitLongCues(cues: Cue[]): Cue[] {
  const result: Cue[] = [];
  for (const cue of cues) {
    const words = cue.text.split(/\s+/).filter(Boolean);
    if (words.length <= MAX_WORDS_PER_CUE && cue.end - cue.start <= MAX_CUE_SECONDS) {
      result.push(cue);
      continue;
    }
    const pieces = Math.max(Math.ceil(words.length / MAX_WORDS_PER_CUE), 1);
    const per = Math.ceil(words.length / pieces);
    const span = (cue.end - cue.start) / pieces;
    for (let i = 0; i < pieces; i++) {
      const text = words.slice(i * per, (i + 1) * per).join(' ');
      if (text) result.push({ start: cue.start + i * span, end: cue.start + (i + 1) * span, text });
    }
  }
  return result;
}

function groupWords(words: Array<{ word: string; start: number; end: number }>): Cue[] {
  const cues: Cue[] = [];
  let current: typeof words = [];

  const flush = () => {
    if (current.length === 0) return;
    cues.push({
      start: current[0].start,
      end: current[current.length - 1].end,
      text: current.map((w) => w.word.trim()).join(' '),
    });
    current = [];
  };

  for (const word of words) {
    if (
      current.length >= MAX_WORDS_PER_CUE ||
      (current.length > 0 && word.end - current[0].start > MAX_CUE_SECONDS)
    ) {
      flush();
    }
    current.push(word);
    if (/[.!?]$/.test(word.word.trim())) flush();
  }
  flush();
  return cues;
}

function parseSrt(text: string): Cue[] {
  const toSeconds = (value: string) => {
    const [h, m, rest] = value.split(':');
    return Number(h) * 3600 + Number(m) * 60 + Number(rest.replace(',', '.'));
  };
  const cues: Cue[] = [];
  for (const block of text.replace(/\r/g, '').split(/\n\n+/)) {
    const lines = block.trim().split('\n');
    const timing = lines.find((l) => l.includes('-->'));
    if (!timing) continue;
    const [start, end] = timing.split('-->').map((s) => toSeconds(s.trim()));
    const body = lines.slice(lines.indexOf(timing) + 1).join(' ').trim();
    if (body) cues.push({ start, end, text: body });
  }
  return cues;
}

async function transcribeGroq(
  manager: ProviderManager,
  audioFile: string,
  language: string,
  signal: AbortSignal,
): Promise<Cue[]> {
  const config = await manager.getRuntimeConfig('groq-whisper');
  if (!config?.apiKey) throw new Error('Groq has no API key.');

  const form = new FormData();
  form.append('file', new Blob([await readFile(audioFile)], { type: 'audio/wav' }), 'voice.wav');
  form.append('model', config.model);
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'word');
  form.append('timestamp_granularities[]', 'segment');
  if (language) form.append('language', language);

  const response = await fetchWithTimeout(
    `${config.endpoint}/audio/transcriptions`,
    { method: 'POST', headers: { Authorization: `Bearer ${config.apiKey}` }, body: form },
    180_000,
    signal,
  );
  if (!response.ok) throw await httpError('Groq Whisper', response);

  const body = (await response.json()) as {
    words?: Array<{ word: string; start: number; end: number }>;
    segments?: Array<{ start: number; end: number; text: string }>;
  };
  if (body.words?.length) return groupWords(body.words);
  return splitLongCues((body.segments ?? []).map((s) => ({ start: s.start, end: s.end, text: s.text.trim() })));
}

async function transcribeWhisperCpp(
  manager: ProviderManager,
  audioFile: string,
  language: string,
  signal: AbortSignal,
): Promise<Cue[]> {
  const config = await manager.getRuntimeConfig('whisper-cpp');
  const form = new FormData();
  form.append('file', new Blob([await readFile(audioFile)], { type: 'audio/wav' }), 'voice.wav');
  form.append('response_format', 'srt');
  if (language) form.append('language', language);

  const response = await fetchWithTimeout(
    `${config!.endpoint}/inference`,
    { method: 'POST', body: form },
    10 * 60_000,
    signal,
  );
  if (!response.ok) throw await httpError('Whisper.cpp', response);
  return splitLongCues(parseSrt(await response.text()));
}

const TRANSCRIBERS: Record<string, typeof transcribeGroq> = {
  'groq-whisper': transcribeGroq,
  'whisper-cpp': transcribeWhisperCpp,
};

/**
 * Make caption cues. Speech-to-text gives word-accurate timing for English;
 * for other languages (or if no speech-to-text is set up) the script's own text
 * is used, timed by the voice clip lengths.
 */
export async function makeCaptions(
  manager: ProviderManager,
  options: {
    narrations: string[];
    durations: number[];
    audioFile: string;
    spokenLanguage: 'english' | 'urdu' | 'hindi';
    voiceIsSilent: boolean;
    signal: AbortSignal;
  },
): Promise<{ cues: Cue[]; provider: string; warnings: string[] }> {
  const warnings: string[] = [];
  const scriptCues = () => captionsFromScript(options.narrations, options.durations);

  if (options.voiceIsSilent || options.spokenLanguage !== 'english') {
    return { cues: scriptCues(), provider: 'Timed from script', warnings };
  }

  for (const provider of await manager.getUsableProviders('speech-to-text')) {
    const transcribe = TRANSCRIBERS[provider.id];
    if (!transcribe) continue;
    throwIfCancelled(options.signal);
    try {
      const cues = await transcribe(manager, options.audioFile, 'en', options.signal);
      if (cues.length > 0) return { cues, provider: provider.name, warnings };
      warnings.push(`${provider.name}: no speech found.`);
    } catch (error) {
      throwIfCancelled(options.signal);
      warnings.push(`${provider.name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return { cues: scriptCues(), provider: 'Timed from script', warnings };
}

export function toSrt(cues: Cue[]): string {
  const stamp = (seconds: number) => {
    const ms = Math.max(0, Math.round(seconds * 1000));
    const h = Math.floor(ms / 3_600_000);
    const m = Math.floor((ms % 3_600_000) / 60_000);
    const s = Math.floor((ms % 60_000) / 1000);
    const rest = ms % 1000;
    const pad = (n: number, w = 2) => String(n).padStart(w, '0');
    return `${pad(h)}:${pad(m)}:${pad(s)},${pad(rest, 3)}`;
  };
  return cues
    .map((cue, i) => `${i + 1}\n${stamp(cue.start)} --> ${stamp(cue.end)}\n${cue.text}\n`)
    .join('\n');
}
