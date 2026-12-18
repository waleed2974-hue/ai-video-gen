import type { Project } from '@shared/projects';
import {
  CONTENT_TYPE_LABELS,
  LANGUAGE_LABELS,
} from '@shared/projects';
import { ChevronRight, Clapperboard, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDate, formatDuration } from '../services/format';
import { StatusBadge } from './StatusBadge';

interface ProjectRowProps {
  project: Project;
  onDelete?: (project: Project) => void;
  compact?: boolean;
}

export function ProjectRow({ project, onDelete, compact = false }: ProjectRowProps) {
  return (
    <div
      className="group flex items-center gap-2 rounded-xl border border-transparent transition hover:border-line/80 hover:bg-white/[0.025]"
      data-testid="project-row"
      data-project-id={project.id}
    >
      <Link
        to={`/projects/${project.id}`}
        data-testid="open-project"
        title={project.title}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ember/60"
      >
        <span
          className={`flex shrink-0 items-center justify-center rounded-lg border border-line bg-gradient-to-br from-white/[0.055] to-transparent text-muted ${
            compact ? 'size-9' : 'size-10'
          }`}
        >
          <Clapperboard className={compact ? 'size-4' : 'size-[18px]'} strokeWidth={1.7} />
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-[12px] font-semibold text-ink">
              {project.title}
            </span>
            <StatusBadge status={project.status} />
          </span>
          <span className="mt-1 flex min-w-0 items-center gap-1.5 truncate text-[10px] text-subtle">
            <span className="shrink-0">{CONTENT_TYPE_LABELS[project.contentType]}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{LANGUAGE_LABELS[project.language]}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{formatDuration(project.duration)}</span>
            {!compact ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{formatDate(project.createdAt)}</span>
              </>
            ) : null}
          </span>
        </span>

        <ChevronRight className="size-4 shrink-0 text-subtle transition group-hover:translate-x-0.5 group-hover:text-muted" />
      </Link>

      {onDelete ? (
        <button
          type="button"
          className="btn-icon mr-1.5 hover:text-coral"
          aria-label={`Delete ${project.title}`}
          data-testid="delete-project"
          onClick={() => onDelete(project)}
        >
          <Trash2 className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}
