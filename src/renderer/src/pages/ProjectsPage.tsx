import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { Project } from '@shared/projects';
import { Filter, FolderKanban, Plus, Search, SearchX, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { InlineNotice } from '../components/InlineNotice';
import { PageHeader } from '../components/PageHeader';
import { ProjectRow } from '../components/ProjectRow';
import { getErrorMessage } from '../services/projects';
import { useProjectsStore } from '../stores/projects-store';

export function ProjectsPage() {
  const projects = useProjectsStore((state) => state.projects);
  const isLoading = useProjectsStore((state) => state.isLoading);
  const error = useProjectsStore((state) => state.error);
  const loadProjects = useProjectsStore((state) => state.loadProjects);
  const deleteProject = useProjectsStore((state) => state.deleteProject);

  const [search, setSearch] = useState('');
  const [pendingDelete, setPendingDelete] = useState<Project | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const deferredSearch = useDeferredValue(search);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const filteredProjects = useMemo(() => {
    const query = deferredSearch.trim().toLowerCase();

    if (!query) {
      return projects;
    }

    return projects.filter((project) => {
      return (
        project.title.toLowerCase().includes(query) ||
        project.originalContent.toLowerCase().includes(query)
      );
    });
  }, [deferredSearch, projects]);

  async function confirmDelete() {
    if (!pendingDelete) {
      return;
    }

    setIsDeleting(true);
    setDeleteError(null);

    try {
      await deleteProject(pendingDelete.id);
      setNotice(`“${pendingDelete.title}” was deleted from this device.`);
      setPendingDelete(null);
    } catch (deleteFailure) {
      setDeleteError(getErrorMessage(deleteFailure));
    } finally {
      setIsDeleting(false);
    }
  }

  const hasSearch = search.trim().length > 0;

  return (
    <div className="animate-enter" data-testid="projects-page">
      <PageHeader
        eyebrow="Workspace library"
        title="Projects"
        description="Every production brief is stored locally on this device. Open a project to review its source content, or remove a demo project when it is no longer needed."
        actions={
          <Link to="/create" className="btn btn-primary">
            <Plus className="size-4" />
            New project
          </Link>
        }
      />

      {notice ? (
        <div className="mb-5">
          <InlineNotice
            tone="success"
            title="Project deleted"
            onDismiss={() => setNotice(null)}
          >
            {notice}
          </InlineNotice>
        </div>
      ) : null}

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

      {error ? (
        <div className="mb-5">
          <InlineNotice tone="error" title="Could not load projects">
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

      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-line/60 px-4 py-3.5">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-subtle" />
            <input
              type="search"
              data-testid="project-search"
              className="field h-9 py-0 pr-9 pl-9 text-[12px]"
              placeholder="Search projects or content…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search projects"
            />
            {search ? (
              <button
                type="button"
                className="btn-icon absolute top-1/2 right-1 size-7 -translate-y-1/2"
                onClick={() => setSearch('')}
                aria-label="Clear search"
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-2 text-[10px] text-subtle">
            <Filter className="size-3.5" />
            <span className="tabular-nums">
              {filteredProjects.length} of {projects.length}
            </span>
          </div>
        </div>

        <div className="p-2.5">
          {isLoading && projects.length === 0 ? (
            <div className="space-y-2 p-2" aria-label="Loading projects">
              {[0, 1, 2, 3].map((index) => (
                <div
                  key={index}
                  className="h-[62px] animate-pulse rounded-xl border border-line/50 bg-white/[0.025]"
                />
              ))}
            </div>
          ) : filteredProjects.length === 0 ? (
            <EmptyState
              icon={hasSearch ? SearchX : FolderKanban}
              title={hasSearch ? 'No matching projects' : 'No projects yet'}
              description={
                hasSearch
                  ? 'Try a different title or a phrase from the original content.'
                  : 'Create your first video project: paste an idea and press Generate Video.'
              }
              action={
                hasSearch ? (
                  <button
                    type="button"
                    className="btn btn-secondary h-9 text-[12px]"
                    onClick={() => setSearch('')}
                  >
                    Clear search
                  </button>
                ) : (
                  <Link to="/create" className="btn btn-secondary h-9 text-[12px]">
                    <Plus className="size-3.5" />
                    Create a project
                  </Link>
                )
              }
            />
          ) : (
            <div className="space-y-0.5">
              {filteredProjects.map((project) => (
                <ProjectRow
                  key={project.id}
                  project={project}
                  onDelete={(selectedProject) => setPendingDelete(selectedProject)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <p className="mt-4 text-center text-[10px] text-subtle">
        Deleting a project removes its local brief. AI media and exports are not created in Phase
        1.
      </p>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this project?"
        description={
          pendingDelete
            ? `“${pendingDelete.title}” and its original content will be removed from this device. This cannot be undone.`
            : ''
        }
        busy={isDeleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          if (!isDeleting) {
            setPendingDelete(null);
          }
        }}
      />
    </div>
  );
}
