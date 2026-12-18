import { useState } from 'react';
import { Loader2, Mic2, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LANGUAGES, LANGUAGE_LABELS, type Language } from '@shared/projects';
import { ChoiceButton } from '../components/ChoiceButton';
import { PageHeader } from '../components/PageHeader';
import { getErrorMessage, pipelineService } from '../services/pipeline';

const SAMPLE = 'Welcome to ReelForge. This is how your voice-over will sound in your next video.';

export function VoiceStudioPage() {
  const [text, setText] = useState(SAMPLE);
  const [voice, setVoice] = useState<'male' | 'female'>('female');
  const [language, setLanguage] = useState<Language>('auto');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ url: string; provider: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function preview() {
    setBusy(true);
    setError(null);
    try {
      setResult(await pipelineService.previewVoice({ text, voice, language }));
    } catch (previewError) {
      setError(getErrorMessage(previewError));
      setResult(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="animate-enter" data-testid="voice-studio-page">
      <PageHeader
        eyebrow="Studio"
        title="Voice Studio"
        description="Try your voice-over before making a video. Uses the same free voices as video production: Kokoro, Piper or Groq Orpheus if set up, otherwise the built-in Windows voice."
      />

      <section className="panel max-w-3xl p-5">
        <label className="field-label" htmlFor="voice-text">Text</label>
        <textarea
          id="voice-text"
          className="field min-h-[120px]"
          value={text}
          maxLength={1000}
          onChange={(event) => setText(event.target.value)}
        />
        <p className="field-hint">{text.length}/1000 characters</p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="field-label">Voice</p>
            <div className="flex gap-2">
              {(['female', 'male'] as const).map((option) => (
                <ChoiceButton key={option} selected={voice === option} onClick={() => setVoice(option)}>
                  {option === 'female' ? 'Female' : 'Male'}
                </ChoiceButton>
              ))}
            </div>
          </div>
          <div>
            <p className="field-label">Language</p>
            <div className="flex flex-wrap gap-2">
              {LANGUAGES.map((option) => (
                <ChoiceButton key={option} selected={language === option} onClick={() => setLanguage(option)}>
                  {LANGUAGE_LABELS[option]}
                </ChoiceButton>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void preview()}
            disabled={busy || !text.trim()}
            data-testid="voice-preview"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
            {busy ? 'Recording…' : 'Play preview'}
          </button>
          <Link to="/settings" className="text-[11px] text-muted hover:text-ink">
            <Mic2 className="mr-1 inline size-3.5" />
            Set up voices in Settings
          </Link>
        </div>

        {error ? <p className="mt-4 text-[11px] leading-5 text-coral">{error}</p> : null}

        {result ? (
          <div className="mt-4 rounded-lg border border-line/60 bg-white/[0.02] p-3">
            <audio key={result.url} src={result.url} controls autoPlay className="w-full" />
            <p className="mt-2 text-[10px] text-subtle">Voice: {result.provider}</p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
