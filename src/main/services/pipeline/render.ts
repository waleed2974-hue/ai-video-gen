import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { hasFfmpegFilter, runFfmpeg } from './tools';

export const WIDTH = 1080;
export const HEIGHT = 1920;
const FPS = 30;

/** Calm background colours for scenes without a stock clip. */
const BACKGROUNDS = ['0x1b1f3a', '0x23243a', '0x14303a', '0x2a1b35', '0x1f2d24', '0x332318'];

const VIDEO_ENCODE = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-r', String(FPS)];
const AUDIO_ENCODE = ['-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-ac', '2'];

/**
 * Pad a voice clip with a little silence so scenes don't cut mid-breath.
 * Returns the exact length of the padded file.
 */
export async function padVoice(
  input: string,
  output: string,
  voiceSeconds: number,
  padSeconds: number,
  signal: AbortSignal,
): Promise<number> {
  const total = Number((voiceSeconds + padSeconds).toFixed(3));
  await runFfmpeg(
    ['-y', '-i', input, '-af', `apad=whole_dur=${total}`, '-t', String(total), '-ar', '44100', '-ac', '1', output],
    { signal },
  );
  return total;
}

/** One 1080×1920 scene: stock clip (looped and cropped) or plain colour, plus its voice. */
export async function renderScene(options: {
  index: number;
  clip: string | null;
  voice: string;
  duration: number;
  output: string;
  signal: AbortSignal;
}): Promise<void> {
  const { clip, voice, duration, output, signal, index } = options;
  const fit = `scale=${WIDTH}:${HEIGHT}:force_original_aspect_ratio=increase,crop=${WIDTH}:${HEIGHT},setsar=1,fps=${FPS},format=yuv420p`;

  const videoInput = clip
    ? ['-stream_loop', '-1', '-i', clip]
    : ['-f', 'lavfi', '-i', `color=c=${BACKGROUNDS[index % BACKGROUNDS.length]}:s=${WIDTH}x${HEIGHT}:r=${FPS}`];

  // Slight darkening keeps white captions readable on bright footage.
  const look = clip ? ',eq=brightness=-0.06:saturation=1.05' : '';

  await runFfmpeg(
    [
      '-y',
      ...videoInput,
      '-i',
      voice,
      '-filter_complex',
      `[0:v]${fit}${look}[v]`,
      '-map',
      '[v]',
      '-map',
      '1:a',
      '-t',
      duration.toFixed(3),
      ...VIDEO_ENCODE,
      ...AUDIO_ENCODE,
      output,
    ],
    { signal },
  );
}

/** Join scene files (all encoded the same way) without re-encoding. */
export async function concatScenes(
  sceneFiles: string[],
  workDir: string,
  output: string,
  signal: AbortSignal,
): Promise<void> {
  const list = path.join(workDir, 'scenes.txt');
  await writeFile(list, sceneFiles.map((f) => `file '${path.basename(f)}'`).join('\n'), 'utf8');
  await runFfmpeg(['-y', '-f', 'concat', '-safe', '0', '-i', 'scenes.txt', '-c', 'copy', output], {
    cwd: workDir,
    signal,
  });
}

/** Join padded voice clips into one track (used for speech-to-text captions). */
export async function concatAudio(files: string[], output: string, signal: AbortSignal): Promise<void> {
  const inputs = files.flatMap((f) => ['-i', f]);
  const filter = `${files.map((_, i) => `[${i}:a]`).join('')}concat=n=${files.length}:v=0:a=1[a]`;
  await runFfmpeg(['-y', ...inputs, '-filter_complex', filter, '-map', '[a]', '-ac', '1', '-ar', '16000', output], {
    signal,
  });
}

/**
 * Burn captions into the video. Runs inside the work folder and uses a
 * relative subtitle path, which avoids Windows drive-letter escaping problems.
 * Returns false if this FFmpeg build cannot draw subtitles (video is still made).
 */
export async function burnCaptions(options: {
  workDir: string;
  input: string;
  srtName: string;
  output: string;
  totalSeconds: number;
  signal: AbortSignal;
  onProgress: (fraction: number) => void;
}): Promise<boolean> {
  const { workDir, input, srtName, output, totalSeconds, signal, onProgress } = options;
  const canDrawSubtitles = await hasFfmpegFilter('subtitles');

  const style = [
    'FontName=Arial',
    'Fontsize=15',
    'Bold=1',
    'PrimaryColour=&H00FFFFFF',
    'OutlineColour=&H00000000',
    'BackColour=&H80000000',
    'BorderStyle=1',
    'Outline=3',
    'Shadow=1',
    'Alignment=2',
    'MarginV=60',
    'MarginL=30',
    'MarginR=30',
  ].join(',');

  const videoArgs = canDrawSubtitles
    ? ['-vf', `subtitles=${srtName}:force_style='${style}'`, ...VIDEO_ENCODE]
    : ['-c:v', 'copy'];

  await runFfmpeg(['-y', '-i', input, ...videoArgs, '-c:a', 'copy', '-movflags', '+faststart', output], {
    cwd: workDir,
    signal,
    onTime: (seconds) => onProgress(totalSeconds > 0 ? seconds / totalSeconds : 0),
  });

  return canDrawSubtitles;
}
