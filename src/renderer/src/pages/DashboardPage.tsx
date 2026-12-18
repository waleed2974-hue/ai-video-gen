import {
  ArrowRight,
  Check,
  Clapperboard,
  Film,
  FolderKanban,
  Info,
  Plus,
  Rocket,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { InlineNotice } from '../components/InlineNotice';
import { PageHeader } from '../components/PageHeader';
import { ProjectRow } from '../components/ProjectRow';
import { ProviderStatusCard } from '../components/ProviderStatusCard';
import { StatCard } from '../components/StatCard';
import { useProjectsStore } from '../stores/projects-store';
import { useProvidersStore } from '../stores/providers-store';

export function DashboardPage() {
  const projects = useProjectsStore((state) => state.projects);
  const isLoading = useProjectsStore((state) => state.isLoading);
  const error = useProjectsStore((state) => state.error);
  const loadProjects = useProjectsStore((state) => state.loadProjects);

  const readyVideos = projects.filter((project) => project.status === 'ready').length;
  const draftProjects = projects.filter((project) => project.status === 'draft').length;
  const recentProjects = projects.slice(0, 4);
  const hasProjects = projects.length > 0;

  const providers = useProvidersStore((state) => state.providers);
  const providersReady = providers.some((p) => p.category === 'video-rendering' && p.state === 'connected');

  const gettingStarted = [
    {
      title: 'Connect free AI providers',
      description: 'Add a free Groq and Pexels key and install FFmpeg in Settings. No paid services needed.',
      complete: providersReady,
      active: !providersReady,
      phase: 'Free',
    },
    {
      title: 'Create your first video',
      description: 'Paste your idea, choose language, length and voice, then press Generate Video.',
      complete: hasProjects,
      active: providersReady && !hasProjects,
      phase: '1 click',
    },
    {
      title: 'Watch and share it',
      description: 'Play the finished MP4 in the app or open it from your Videos\\ReelForge folder.',
      complete: readyVideos > 0,
      active: hasProjects && readyVideos === 0,
      phase: 'MP4 · 9:16',
    },
  ];

  return (
    <div className="animate-enter" data-testid="dashboard-page">
      <PageHeader
        eyebrow="Workspace overview"
        title="Welcome to ReelForge AI"
        description="A focused desktop workspace for turning a single idea into a production-ready short video. Paste an idea and get a finished vertical video with script, voice-over, stock footage and captions — using free tools only."
        actions={
          <Link to="/create" className="btn btn-primary" data-testid="new-project-button">
            <Plus className="size-4" strokeWidth={2.2} />
            New Video Project
          </Link>
        }
      />

      {error ? (
        <div className="mb-5">
          <InlineNotice tone="error" title="Could not refresh local projects">
            <div className="flex items-center justify-between gap-3">
              <span>{error}</span>
              <button
                type="button"
                className="shrink-0 text-[11px] font-semibold text-coral underline underline-offset-2"
                onClick={() => void loadProjects(true)}
              >
                Retry
              </button>
            </div>
          </InlineNotice>
        </div>
      ) : null}

      <section className="grid gap-4 md:grid-cols-3" aria-label="Workspace statistics">
        <StatCard
          label="Total projects"
          value={projects.length}
          detail="Projects saved on this device."
          icon={FolderKanban}
          accent="ember"
          testId="stat-total-projects"
        />
        <StatCard
          label="Videos generated"
          value={readyVideos}
          detail="Finished MP4 videos in Videos\\ReelForge."
          icon={Film}
          accent="violet"
          testId="stat-videos-generated"
        />
        <StatCard
          label="Not made yet"
          value={draftProjects}
          detail="Open a project and press Make video."
          icon={Clapperboard}
          accent="mint"
        />
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(310px,1fr)]">
        <div className="space-y-5">
          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line/60 px-5 py-4">
              <div>
                <p className="eyebrow">Library</p>
                <h2 className="section-title mt-1">Recent projects</h2>
              </div>
              <Link
                to="/projects"
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted transition hover:text-ink"
              >
                View all
                <ArrowRight className="size-3.5" />
              </Link>
            </div>

            <div className="p-2.5">
              {isLoading && recentProjects.length === 0 ? (
                <div className="space-y-2 p-2" aria-label="Loading recent projects">
                  {[0, 1, 2].map((index) => (
                    <div
                      key={index}
                      className="h-[58px] animate-pulse rounded-xl border border-line/50 bg-white/[0.025]"
                    />
                  ))}
                </div>
              ) : recentProjects.length === 0 ? (
                <EmptyState
                  icon={Clapperboard}
                  title="Your first project starts here"
                  description="Paste an idea and press Generate Video to make your first short."
                  compact
                  action={
                    <Link to="/create" className="btn btn-secondary h-9 text-[12px]">
                      <Plus className="size-3.5" />
                      Create a project
                    </Link>
                  }
                />
              ) : (
                <div className="space-y-0.5">
                  {recentProjects.map((project) => (
                    <ProjectRow key={project.id} project={project} compact />
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="panel relative overflow-hidden p-5">
            <div className="pointer-events-none absolute -right-12 -bottom-20 size-56 rounded-full bg-ember/[0.06] blur-3xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-ember/25 bg-ember/10 text-ember-soft">
                  <Rocket className="size-[18px]" strokeWidth={1.9} />
                </span>
                <div>
                  <h2 className="section-title">Make a new video</h2>
                  <p className="mt-1.5 max-w-xl text-[11px] leading-5 text-muted">
                    Script → voice-over → stock footage → captions → MP4, all automatic and all
                    free.
                  </p>
                </div>
              </div>
              <Link to="/create" className="btn btn-primary h-9 text-[12px]">
                <Plus className="size-3.5" />
                Create video
              </Link>
            </div>
          </section>
        </div>

        <div className="space-y-5">
          <section className="panel p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Setup</p>
                <h2 className="section-title mt-1.5">Getting started</h2>
              </div>
              <span className="flex size-9 items-center justify-center rounded-lg border border-ember/20 bg-ember/10 text-ember-soft">
                <Sparkles className="size-4" strokeWidth={1.9} />
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {gettingStarted.map((step, index) => (
                <div key={step.title} className="flex gap-3">
                  <span
                    className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${
                      step.complete
                        ? 'border-mint/30 bg-mint/10 text-mint'
                        : step.active
                          ? 'border-ember/35 bg-ember/10 text-ember-soft'
                          : 'border-line bg-white/[0.025] text-subtle'
                    }`}
                  >
                    {step.complete ? <Check className="size-3" strokeWidth={2.5} /> : index + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[12px] font-semibold text-ink">{step.title}</p>
                      <span
                        className={`text-[8px] font-semibold tracking-wide uppercase ${
                          step.active ? 'text-ember-soft' : 'text-subtle'
                        }`}
                      >
                        {step.phase}
                      </span>
                    </div>
                    <p className="mt-1 text-[10px] leading-4 text-subtle">{step.description}</p>
                  </div>
                </div>
              ))}
            </div>

            {!hasProjects ? (
              <Link
                to="/create"
                className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-semibold text-ember-soft transition hover:text-ember"
              >
                Start with a project
                <ArrowRight className="size-3.5" />
              </Link>
            ) : null}
          </section>

          <ProviderStatusCard />

          <div className="flex items-start gap-2.5 rounded-xl border border-line/60 bg-white/[0.02] px-3.5 py-3">
            <Info className="mt-0.5 size-3.5 shrink-0 text-subtle" />
            <p className="text-[10px] leading-4 text-subtle">
              Project data is stored locally by the Electron main process. API keys are never
              stored in frontend code.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
