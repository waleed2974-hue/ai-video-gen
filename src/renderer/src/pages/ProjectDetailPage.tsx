import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  FileText,
  Info,
  Languages,
  Loader2,
  Mic2,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CONTENT_TYPE_LABELS, LANGUAGE_LABELS } from '@shared/projects';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { GenerationPanel } from '../components/GenerationPanel';
import { InlineNotice } from '../components/InlineNotice';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { formatDateTime, formatDuration } from '../services/format';
import { getErrorMessage } from '../services/projects';
import { useProjectsStore } from '../stores/projects-store';

export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const project = useProjectsStore((state) =>
    state.projects.find((item) => item.id === id),
  );
  const isLoading = useProjectsStore((state) => state.isLoading);
  const loadProjects = useProjectsStore((state) => state.loadProjects);
  const deleteProject = useProjectsStore((state) => state.deleteProject);
  const openProject = useProjectsStore((state) => state.openProject);
  const closeProject = useProjectsStore((state) => state.closeProject);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (id) {
      openProject(id);
    }

    return () => closeProject();
  }, [closeProject, id, openProject]);

  async function confirmDelete() {
    if (!project) {
      return;
    }

    setIsDeleting(true);
    setDeleteError(null);

    try {
      await deleteProject(project.id);
      navigate('/projects', { replace: true });
    } catch (error) {
      setDeleteError(getErrorMessage(error));
      setIsDeleting(false);
    }
  }

  if (isLoading && !project) {
    return (
      <div className="flex min-h-[420px] items-center justify-center text-muted">
        <Loader2 className="mr-2 size-4 animate-spin" />
        Loading project…
      </div>
    );
  }

  if (!project) {
    return (
      <div className="animate-enter">
        <PageHeader
          eyebrow="Project"
          title="Project not found"
          description="This project may have been deleted or the local data could not be found."
          actions={
            <Link to="/projects" className="btn btn-secondary">
              <ArrowLeft className="size-4" />
              Back to projects
            </Link>
          }
        />
        <EmptyState
          icon={FileText}
          title="Nothing to open"
          description="Return to the project library and choose an existing local project."
          action={
            <Link to="/projects" className="btn btn-secondary h-9 text-[12px]">
              Open project library
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="animate-enter" data-testid="project-detail-page">
      <PageHeader
        eyebrow="Project brief"
        title={project.title}
        description="Your saved brief and the video made from it. Press Make video any time to create a new version."
        actions={
          <>
            <Link to="/projects" className="btn btn-secondary">
              <ArrowLeft className="size-4" />
              Projects
            </Link>
            <button
              type="button"
              className="btn btn-danger"
              data-testid="delete-project-detail"
              onClick={() => setConfirmOpen(true)}
            >
              <Trash2 className="size-4" />
              Delete
            </button>
          </>
        }
      />

      {deleteError ? (
        <div className="mb-5">
          <InlineNotice
            tone="error"
            title="Could not delete the project"
            onDismiss={() => setDeleteError(null)}
          >
            {deleteError}
          </InlineNotice>
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-5">
        <GenerationPanel project={project} />
        <section className="panel overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/60 px-5 py-4">
            <div>
              <p className="eyebrow">Source material</p>
              <h2 className="section-title mt-1">Original content</h2>
            </div>
            <span className="rounded-full border border-line bg-white/[0.02] px-2.5 py-1 text-[9px] font-semibold tracking-wide text-subtle uppercase">
              {project.originalContent.length.toLocaleString()} characters
            </span>
          </div>
          <div className="p-5">
            <p className="text-[13px] leading-7 break-words whitespace-pre-wrap text-ink/85">
              {project.originalContent}
            </p>
          </div>
        </section>
        </div>

        <aside className="space-y-4">
          <section className="panel p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="eyebrow">Metadata</p>
                <h2 className="section-title mt-1.5">Production details</h2>
              </div>
              <StatusBadge status={project.status} />
            </div>

            <dl className="mt-4 space-y-0 divide-y divide-line/60">
              <div className="flex items-center gap-3 py-3">
                <FileText className="size-3.5 text-subtle" />
                <dt className="text-[10px] text-subtle">Content type</dt>
                <dd className="ml-auto text-right text-[11px] font-medium text-ink">
                  {CONTENT_TYPE_LABELS[project.contentType]}
                </dd>
              </div>
              <div className="flex items-center gap-3 py-3">
                <Languages className="size-3.5 text-subtle" />
                <dt className="text-[10px] text-subtle">Language</dt>
                <dd className="ml-auto text-right text-[11px] font-medium text-ink">
                  {LANGUAGE_LABELS[project.language]}
                </dd>
              </div>
              <div className="flex items-center gap-3 py-3">
                <Clock className="size-3.5 text-subtle" />
                <dt className="text-[10px] text-subtle">Duration</dt>
                <dd className="ml-auto text-right text-[11px] font-medium text-ink">
                  {formatDuration(project.duration)}
                </dd>
              </div>
              <div className="flex items-center gap-3 py-3">
                <Mic2 className="size-3.5 text-subtle" />
                <dt className="text-[10px] text-subtle">Voice</dt>
                <dd className="ml-auto text-right text-[11px] font-medium text-ink capitalize">
                  {project.voice}
                </dd>
              </div>
              <div className="flex items-center gap-3 py-3">
                <Smartphone className="size-3.5 text-subtle" />
                <dt className="text-[10px] text-subtle">Format</dt>
                <dd className="ml-auto text-right text-[11px] font-medium text-ink">
                  {project.format}
                </dd>
              </div>
              <div className="flex items-center gap-3 py-3">
                <CalendarDays className="size-3.5 text-subtle" />
                <dt className="text-[10px] text-subtle">Created</dt>
                <dd className="ml-auto text-right text-[10px] font-medium text-ink">
                  {formatDateTime(project.createdAt)}
                </dd>
              </div>
            </dl>
          </section>

          <div className="flex items-start gap-2.5 rounded-xl border border-violet/20 bg-violet/[0.055] px-4 py-3.5">
            <Info className="mt-0.5 size-3.5 shrink-0 text-violet" />
            <p className="text-[10px] leading-4 text-muted">
              Videos are saved in your Videos\ReelForge folder together with a .srt caption file.
              Only free services are used.
            </p>
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete this project?"
        description={`“${project.title}” and its original content will be removed from this device. This cannot be undone.`}
        busy={isDeleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          if (!isDeleting) {
            setConfirmOpen(false);
          }
        }}
      />
    </div>
  );
}
