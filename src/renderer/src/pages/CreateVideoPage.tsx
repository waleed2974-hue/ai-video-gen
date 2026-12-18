import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Clapperboard,
  Clock,
  FileText,
  Info,
  Languages,
  Loader2,
  Mic2,
  Smartphone,
  Sparkles,
  UserRound,
  Wand2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  CONTENT_TYPES,
  CONTENT_TYPE_LABELS,
  LANGUAGES,
  LANGUAGE_LABELS,
  createProjectSchema,
  type ContentType,
  type CreateProjectInput,
  type Language,
  type Project,
  type Voice,
} from '@shared/projects';
import { ChoiceButton } from '../components/ChoiceButton';
import { InlineNotice } from '../components/InlineNotice';
import { PageHeader } from '../components/PageHeader';
import { getErrorMessage } from '../services/projects';
import { useProjectsStore } from '../stores/projects-store';
import { usePipelineStore } from '../stores/pipeline-store';

type DurationPreset = '30' | '45' | '60' | 'custom';

interface FormState {
  title: string;
  content: string;
  contentType: ContentType;
  language: Language;
  durationPreset: DurationPreset;
  customDuration: string;
  voice: Voice;
}

const initialForm: FormState = {
  title: '',
  content: '',
  contentType: 'general',
  language: 'auto',
  durationPreset: '60',
  customDuration: '90',
  voice: 'female',
};

function getSelectedDuration(form: FormState): number {
  return form.durationPreset === 'custom'
    ? Number(form.customDuration)
    : Number(form.durationPreset);
}

export function CreateVideoPage() {
  const createProject = useProjectsStore((state) => state.createProject);
  const startPipeline = usePipelineStore((state) => state.start);
  const [form, setForm] = useState<FormState>(initialForm);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdProject, setCreatedProject] = useState<Project | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  const selectedDuration = getSelectedDuration(form);
  const previewTitle = form.title.trim() || 'Untitled project';

  const characterCount = useMemo(() => form.content.trim().length, [form.content]);

  function updateForm<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => {
      if (!current[key]) {
        return current;
      }

      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setCreatedProject(null);

    const payload: CreateProjectInput = {
      title: form.title,
      originalContent: form.content,
      contentType: form.contentType,
      language: form.language,
      duration: getSelectedDuration(form),
      voice: form.voice,
      format: '9:16',
    };

    const parsed = createProjectSchema.safeParse(payload);

    if (!parsed.success) {
      const errors: Record<string, string> = {};

      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0] ?? 'form');
        errors[field] ??= issue.message;
      }

      setFieldErrors(errors);

      if (errors.title) {
        titleRef.current?.focus();
      }

      return;
    }

    setIsSubmitting(true);

    try {
      const project = await createProject(parsed.data);
      setCreatedProject(project);
      // Start making the video straight away; progress shows on the project page.
      void startPipeline(project.id);
      setForm(initialForm);
      setFieldErrors({});
    } catch (error) {
      setSubmitError(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  function startAnotherProject() {
    setCreatedProject(null);
    window.requestAnimationFrame(() => titleRef.current?.focus());
  }

  return (
    <div className="animate-enter" data-testid="create-video-page">
      <PageHeader
        eyebrow="Automated production"
        title="Create a video project"
        description="Paste your idea or text. ReelForge writes the script, records the voice, finds stock videos, adds captions and renders a 9:16 MP4 — with free tools only."
      />

      {createdProject ? (
        <div
          className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-mint/25 bg-mint/[0.07] p-4"
          data-testid="create-success"
          role="status"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-mint/25 bg-mint/10 text-mint">
            <Clapperboard className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-ink">Your video is being made</p>
            <p className="mt-0.5 text-[11px] leading-5 text-muted">
              “{createdProject.title}” is saved and production has started. Open the project to
              watch the progress — it usually takes a few minutes.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn-ghost h-9 text-[11px]"
              onClick={startAnotherProject}
            >
              Create another
            </button>
            <Link
              to={`/projects/${createdProject.id}`}
              className="btn btn-secondary h-9 text-[11px]"
            >
              Watch progress
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      ) : null}

      {submitError ? (
        <div className="mb-5">
          <InlineNotice
            tone="error"
            title="Could not create the project"
            onDismiss={() => setSubmitError(null)}
          >
            {submitError}
          </InlineNotice>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate>
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_350px]">
          <div className="space-y-5">
            <section className="panel p-5">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-ember/25 bg-ember/10 text-ember-soft">
                  <FileText className="size-4" strokeWidth={1.9} />
                </span>
                <div>
                  <p className="eyebrow">Step 01</p>
                  <h2 className="section-title mt-1">Project brief</h2>
                </div>
              </div>

              <div className="mt-5 space-y-5">
                <div>
                  <label htmlFor="project-title" className="field-label">
                    Project name
                  </label>
                  <input
                    ref={titleRef}
                    id="project-title"
                    data-testid="project-title"
                    className="field"
                    type="text"
                    value={form.title}
                    onChange={(event) => updateForm('title', event.target.value)}
                    placeholder="e.g. The discipline advantage"
                    maxLength={120}
                    autoComplete="off"
                    aria-invalid={Boolean(fieldErrors.title)}
                  />
                  {fieldErrors.title ? (
                    <p className="field-error">{fieldErrors.title}</p>
                  ) : (
                    <p className="field-hint">
                      A clear working title makes the project easy to find later.
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-end justify-between gap-3">
                    <label htmlFor="project-content" className="field-label mb-0">
                      Content
                    </label>
                    <span
                      className={`text-[10px] tabular-nums ${
                        characterCount > 20_000 ? 'text-coral' : 'text-subtle'
                      }`}
                    >
                      {characterCount.toLocaleString()} / 20,000
                    </span>
                  </div>
                  <textarea
                    id="project-content"
                    data-testid="project-content"
                    className="field mt-2 min-h-52 resize-y leading-6"
                    value={form.content}
                    onChange={(event) => updateForm('content', event.target.value)}
                    placeholder="Paste a story, script, article, or the key idea you want to turn into a video…"
                    aria-invalid={Boolean(fieldErrors.originalContent)}
                  />
                  {fieldErrors.originalContent ? (
                    <p className="field-error">{fieldErrors.originalContent}</p>
                  ) : (
                    <p className="field-hint">
                      Your text is saved exactly as written and turned into a short narrated
                      script.
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="content-type" className="field-label">
                    Content type
                  </label>
                  <select
                    id="content-type"
                    data-testid="content-type"
                    className="field appearance-none"
                    value={form.contentType}
                    onChange={(event) =>
                      updateForm('contentType', event.target.value as ContentType)
                    }
                  >
                    {CONTENT_TYPES.map((contentType) => (
                      <option key={contentType} value={contentType}>
                        {CONTENT_TYPE_LABELS[contentType]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            <section className="panel p-5">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-violet/25 bg-violet/10 text-violet">
                  <Languages className="size-4" strokeWidth={1.9} />
                </span>
                <div>
                  <p className="eyebrow">Step 02</p>
                  <h2 className="section-title mt-1">Language and duration</h2>
                </div>
              </div>

              <div className="mt-5">
                <span className="field-label">Language</span>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Language">
                  {LANGUAGES.map((language) => (
                    <ChoiceButton
                      key={language}
                      selected={form.language === language}
                      onClick={() => updateForm('language', language)}
                      testId={`language-${language}`}
                    >
                      {LANGUAGE_LABELS[language]}
                    </ChoiceButton>
                  ))}
                </div>
                <p className="field-hint">
                  Auto Detect writes the script in the same language as your text.
                </p>
              </div>

              <div className="mt-5">
                <span className="field-label">Target duration</span>
                <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Duration">
                  {(['30', '45', '60'] as const).map((preset) => (
                    <ChoiceButton
                      key={preset}
                      selected={form.durationPreset === preset}
                      onClick={() => updateForm('durationPreset', preset)}
                      testId={`duration-${preset}`}
                    >
                      <Clock className="size-3.5" />
                      {preset} sec
                    </ChoiceButton>
                  ))}
                  <ChoiceButton
                    selected={form.durationPreset === 'custom'}
                    onClick={() => updateForm('durationPreset', 'custom')}
                    testId="duration-custom"
                  >
                    Custom
                  </ChoiceButton>
                  {form.durationPreset === 'custom' ? (
                    <label className="flex items-center gap-2 rounded-lg border border-line bg-canvas/70 px-3 py-1.5">
                      <span className="sr-only">Custom duration in seconds</span>
                      <input
                        type="number"
                        data-testid="custom-duration"
                        className="w-16 bg-transparent text-[13px] text-ink outline-none tabular-nums"
                        min={5}
                        max={600}
                        step={1}
                        value={form.customDuration}
                        onChange={(event) => updateForm('customDuration', event.target.value)}
                        aria-invalid={Boolean(fieldErrors.duration)}
                      />
                      <span className="text-[10px] text-subtle">sec</span>
                    </label>
                  ) : null}
                </div>
                {fieldErrors.duration ? (
                  <p className="field-error">{fieldErrors.duration}</p>
                ) : (
                  <p className="field-hint">Custom clips can be between 5 and 600 seconds.</p>
                )}
              </div>
            </section>

            <section className="panel p-5">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-mint/25 bg-mint/10 text-mint">
                  <Mic2 className="size-4" strokeWidth={1.9} />
                </span>
                <div>
                  <p className="eyebrow">Step 03</p>
                  <h2 className="section-title mt-1">Voice and format</h2>
                </div>
              </div>

              <div className="mt-5">
                <span className="field-label">Narration voice</span>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(['female', 'male'] as const).map((voice) => {
                    const selected = form.voice === voice;

                    return (
                      <button
                        key={voice}
                        type="button"
                        aria-pressed={selected}
                        data-testid={`voice-${voice}`}
                        onClick={() => updateForm('voice', voice)}
                        className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition outline-none focus-visible:ring-2 focus-visible:ring-ember/60 ${
                          selected
                            ? 'border-ember/55 bg-ember/[0.075]'
                            : 'border-line bg-white/[0.02] hover:border-line-strong'
                        }`}
                      >
                        <span
                          className={`flex size-9 shrink-0 items-center justify-center rounded-lg border ${
                            selected
                              ? 'border-ember/25 bg-ember/10 text-ember-soft'
                              : 'border-line bg-canvas/60 text-subtle'
                          }`}
                        >
                          <UserRound className="size-4" />
                        </span>
                        <span>
                          <span
                            className={`block text-[12px] font-semibold ${
                              selected ? 'text-ember-soft' : 'text-ink'
                            }`}
                          >
                            {voice === 'female' ? 'Female' : 'Male'}
                          </span>
                          <span className="mt-0.5 block text-[10px] leading-4 text-subtle">
                            {voice === 'female'
                              ? 'Warm, confident delivery'
                              : 'Clear, grounded delivery'}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5">
                <span className="field-label">Video format</span>
                <div className="flex items-center justify-between rounded-xl border border-line bg-white/[0.02] p-3.5">
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-lg border border-violet/25 bg-violet/10 text-violet">
                      <Smartphone className="size-4" />
                    </span>
                    <div>
                      <p className="text-[12px] font-semibold text-ink">9:16 vertical</p>
                      <p className="mt-0.5 text-[10px] text-subtle">
                        Optimized for Shorts, Reels, and TikTok
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full border border-line bg-canvas/60 px-2 py-1 text-[9px] font-semibold tracking-wide text-subtle uppercase">
                    Fixed
                  </span>
                </div>
              </div>
            </section>
          </div>

          <aside className="space-y-4 xl:sticky xl:top-0 xl:self-start">
            <section className="panel p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="eyebrow">Preview</p>
                  <h2 className="section-title mt-1.5">Production brief</h2>
                </div>
                <Wand2 className="size-4 text-ember-soft" />
              </div>

              <div className="mt-4 space-y-0 divide-y divide-line/60 rounded-xl border border-line/70 bg-canvas/35 px-3.5">
                <div className="flex items-start justify-between gap-4 py-3">
                  <span className="text-[10px] text-subtle">Project</span>
                  <span
                    className="max-w-[190px] truncate text-right text-[11px] font-medium text-ink"
                    title={previewTitle}
                  >
                    {previewTitle}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <span className="text-[10px] text-subtle">Type</span>
                  <span className="text-[11px] font-medium text-ink">
                    {CONTENT_TYPE_LABELS[form.contentType]}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <span className="text-[10px] text-subtle">Language</span>
                  <span className="text-[11px] font-medium text-ink">
                    {LANGUAGE_LABELS[form.language]}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <span className="text-[10px] text-subtle">Duration</span>
                  <span className="text-[11px] font-medium text-ink tabular-nums">
                    {Number.isFinite(selectedDuration) && selectedDuration > 0
                      ? `${selectedDuration} sec`
                      : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <span className="text-[10px] text-subtle">Voice</span>
                  <span className="text-[11px] font-medium text-ink">
                    {form.voice === 'female' ? 'Female' : 'Male'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <span className="text-[10px] text-subtle">Format</span>
                  <span className="text-[11px] font-medium text-ink">9:16</span>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-ember/20 bg-ember/[0.055] p-3">
                <Info className="mt-0.5 size-3.5 shrink-0 text-ember-soft" />
                <p className="text-[10px] leading-4 text-muted">
                  Uses the free providers set up in Settings. Anything not set up falls back to a
                  free built-in option, so you always get a video (FFmpeg must be installed).
                </p>
              </div>

              <button
                type="submit"
                className="btn btn-primary mt-4 w-full"
                disabled={isSubmitting}
                data-testid="generate-video"
              >
                {isSubmitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Sparkles className="size-4" />
                )}
                {isSubmitting ? 'Starting…' : 'Generate Video'}
              </button>
              <p className="mt-2 text-center text-[9px] leading-4 text-subtle">
                Saved to your Videos\ReelForge folder when finished.
              </p>
            </section>

            <div className="flex items-start gap-2.5 rounded-xl border border-line/60 bg-white/[0.02] px-3.5 py-3">
              <Clapperboard className="mt-0.5 size-3.5 shrink-0 text-subtle" />
              <p className="text-[10px] leading-4 text-subtle">
                Your original content is stored locally and can be opened from the Projects
                workspace.
              </p>
            </div>
          </aside>
        </div>
      </form>
    </div>
  );
}
