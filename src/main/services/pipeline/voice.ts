import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { ProviderManager } from '../provider-manager';
import {
  fetchWithTimeout,
  httpError,
  runCommand,
  runFfmpeg,
  throwIfCancelled,
} from './tools';

export type SpokenLanguage = 'english' | 'urdu' | 'hindi';
export type VoiceGender = 'male' | 'female';

export interface VoiceRequest {
  text: string;
  gender: VoiceGender;
  /** Project language setting (auto / english / urdu / hindi / roman-urdu). */
  language: string;
  /** Output .wav file (44.1 kHz mono). */
  outFile: string;
  /** Folder for temporary files. */
  workDir: string;
  signal: AbortSignal;
}

/** Which language the text is actually written in (by script). */
export function detectSpokenLanguage(text: string, setting: string): SpokenLanguage {
  if (/[؀-ۿ]/.test(text)) return 'urdu';
  if (/[ऀ-ॿ]/.test(text)) return 'hindi';
  if (setting === 'hindi') return 'hindi';
  return 'english';
}

interface VoiceEngine {
  id: string;
  name: string;
  supports(language: SpokenLanguage, model: string): boolean;
  synthesize(manager: ProviderManager, request: VoiceRequest, rawFile: string): Promise<void>;
}

async function saveResponse(response: Response, file: string, name: string): Promise<void> {
  if (!response.ok) throw await httpError(name, response);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length < 100) throw new Error(`${name} returned empty audio.`);
  await writeFile(file, buffer);
}

const kokoro: VoiceEngine = {
  id: 'kokoro',
  name: 'Kokoro TTS',
  supports: (language) => language !== 'urdu',
  async synthesize(manager, request, rawFile) {
    const config = await manager.getRuntimeConfig('kokoro');
    const language = detectSpokenLanguage(request.text, request.language);
    const voice =
      language === 'hindi'
        ? request.gender === 'male' ? 'hm_omega' : 'hf_alpha'
        : request.gender === 'male' ? 'am_michael' : 'af_heart';

    const response = await fetchWithTimeout(
      `${config!.endpoint}/v1/audio/speech`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'kokoro', input: request.text, voice, response_format: 'wav' }),
      },
      180_000,
      request.signal,
    );
    await saveResponse(response, rawFile, 'Kokoro TTS');
  },
};

const piper: VoiceEngine = {
  id: 'piper',
  name: 'Piper TTS',
  // The default Piper voice is English; other languages need a matching voice model.
  supports: (language, model) =>
    language === 'english' ? model.startsWith('en') || model === '' : model.startsWith(language === 'hindi' ? 'hi' : 'ur'),
  async synthesize(manager, request, rawFile) {
    const config = await manager.getRuntimeConfig('piper');
    const response = await fetchWithTimeout(
      `${config!.endpoint}/synthesize`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: request.text, ...(config!.model ? { voice: config!.model } : {}) }),
      },
      180_000,
      request.signal,
    );
    await saveResponse(response, rawFile, 'Piper TTS');
  },
};

/** Groq Orpheus accepts short inputs, so long text is split and joined. */
function splitForTts(text: string, maxChars: number): string[] {
  const parts: string[] = [];
  let current = '';
  for (const word of text.split(/\s+/)) {
    if ((current + ' ' + word).trim().length > maxChars && current) {
      parts.push(current.trim());
      current = word;
    } else {
      current = `${current} ${word}`;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

const orpheus: VoiceEngine = {
  id: 'groq-orpheus',
  name: 'Groq Orpheus',
  supports: (language) => language === 'english',
  async synthesize(manager, request, rawFile) {
    const config = await manager.getRuntimeConfig('groq-orpheus');
    if (!config?.apiKey) throw new Error('Groq has no API key.');
    const voice = request.gender === 'male' ? 'troy' : 'hannah';
    const chunks = splitForTts(request.text, 190);
    const files: string[] = [];

    for (const [index, chunk] of chunks.entries()) {
      throwIfCancelled(request.signal);
      const file = `${rawFile}.part${index}.wav`;
      const response = await fetchWithTimeout(
        `${config.endpoint}/audio/speech`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: config.model, input: chunk, voice, response_format: 'wav' }),
        },
        120_000,
        request.signal,
      );
      await saveResponse(response, file, 'Groq Orpheus');
      files.push(file);
    }

    if (files.length === 1) {
      await runFfmpeg(['-y', '-i', files[0], rawFile], { signal: request.signal });
      return;
    }
    const inputs = files.flatMap((f) => ['-i', f]);
    const filter = `${files.map((_, i) => `[${i}:a]`).join('')}concat=n=${files.length}:v=0:a=1[a]`;
    await runFfmpeg(['-y', ...inputs, '-filter_complex', filter, '-map', '[a]', rawFile], {
      signal: request.signal,
    });
  },
};

const PROVIDER_ENGINES: Record<string, VoiceEngine> = {
  kokoro,
  piper,
  'groq-orpheus': orpheus,
};

/** Windows' built-in voices (System.Speech). Free, offline, always present on Windows. */
async function windowsVoice(request: VoiceRequest, rawFile: string): Promise<void> {
  const script = path.join(request.workDir, 'speak.ps1');
  const textFile = `${rawFile}.txt`;
  await writeFile(
    script,
    [
      'param([string]$TextFile, [string]$OutFile, [string]$Gender)',
      'Add-Type -AssemblyName System.Speech',
      '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer',
      'try { $s.SelectVoiceByHints([System.Speech.Synthesis.VoiceGender]::$Gender) } catch {}',
      '$s.Rate = 0',
      '$s.SetOutputToWaveFile($OutFile)',
      '$s.Speak([System.IO.File]::ReadAllText($TextFile, [System.Text.Encoding]::UTF8))',
      '$s.Dispose()',
    ].join('\r\n'),
    'utf8',
  );
  await writeFile(textFile, request.text, 'utf8');

  const result = await runCommand(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      script,
      '-TextFile',
      textFile,
      '-OutFile',
      rawFile,
      '-Gender',
      request.gender === 'male' ? 'Male' : 'Female',
    ],
    { signal: request.signal, timeoutMs: 180_000 },
  );
  if (result.code !== 0) throw new Error(`Windows voice failed: ${result.stderr.slice(0, 200)}`);
}

/** espeak-ng, if installed (mainly for Linux/macOS development machines). */
async function espeakVoice(request: VoiceRequest, rawFile: string): Promise<void> {
  const language = detectSpokenLanguage(request.text, request.language);
  const voice = { english: 'en-us', urdu: 'ur', hindi: 'hi' }[language] + (request.gender === 'female' ? '+f3' : '+m3');
  const result = await runCommand('espeak-ng', ['-v', voice, '-s', '160', '-w', rawFile, request.text], {
    signal: request.signal,
    timeoutMs: 120_000,
  });
  if (result.code !== 0) throw new Error('espeak-ng failed.');
}

/** Last resort: silence with the right length, so a video is still produced. */
async function silentVoice(request: VoiceRequest, rawFile: string): Promise<void> {
  const words = request.text.split(/\s+/).filter(Boolean).length;
  const seconds = Math.max(2, words / 2.4);
  await runFfmpeg(
    ['-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', seconds.toFixed(2), rawFile],
    { signal: request.signal },
  );
}

/**
 * Produce one voice-over file. Tries the user's enabled free providers first
 * (Main before Backup), then free built-in fallbacks.
 * Returns the name of the engine that worked, plus problems seen on the way.
 */
export async function synthesizeVoice(
  manager: ProviderManager,
  request: VoiceRequest,
  preferred?: string,
): Promise<{ provider: string; warnings: string[] }> {
  const warnings: string[] = [];
  const rawFile = `${request.outFile}.raw.wav`;
  const language = detectSpokenLanguage(request.text, request.language);

  const providers = await manager.getUsableProviders('text-to-speech');
  // Keep using the engine that worked for earlier scenes, so the voice stays the same.
  if (preferred) providers.sort((a, b) => (a.name === preferred ? -1 : b.name === preferred ? 1 : 0));

  const attempts: Array<{ name: string; run: () => Promise<void> }> = [];
  for (const provider of providers) {
    const engine = PROVIDER_ENGINES[provider.id];
    if (!engine) continue;
    const model = (await manager.getRuntimeConfig(provider.id))?.model ?? '';
    if (!engine.supports(language, model)) {
      warnings.push(`${engine.name} cannot speak ${language}; skipped.`);
      continue;
    }
    attempts.push({ name: engine.name, run: () => engine.synthesize(manager, request, rawFile) });
  }

  if (process.platform === 'win32') {
    attempts.push({ name: 'Windows voice', run: () => windowsVoice(request, rawFile) });
  } else {
    attempts.push({ name: 'eSpeak', run: () => espeakVoice(request, rawFile) });
  }
  attempts.push({ name: 'Silent (no voice available)', run: () => silentVoice(request, rawFile) });

  if (preferred) {
    const index = attempts.findIndex((a) => a.name === preferred);
    if (index > 0) attempts.unshift(...attempts.splice(index, 1));
  }

  for (const attempt of attempts) {
    throwIfCancelled(request.signal);
    try {
      await attempt.run();
      // Normalise every engine's output to the same format for rendering.
      await runFfmpeg(['-y', '-i', rawFile, '-ar', '44100', '-ac', '1', request.outFile], {
        signal: request.signal,
      });
      return { provider: attempt.name, warnings };
    } catch (error) {
      throwIfCancelled(request.signal);
      if (error instanceof Error && error.message.startsWith('FFmpeg was not found')) throw error;
      warnings.push(`${attempt.name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  throw new Error(`No voice could be made. ${warnings.join(' | ')}`);
}
