import {
  PROJECT_STATUS_LABELS,
  type ProjectStatus,
} from '@shared/projects';

const statusStyles: Record<ProjectStatus, string> = {
  draft: 'border-line bg-white/[0.035] text-muted',
  processing: 'border-ember/30 bg-ember/10 text-ember-soft',
  ready: 'border-mint/30 bg-mint/10 text-mint',
  failed: 'border-coral/30 bg-coral/10 text-coral',
};

export function StatusBadge({ status }: { status: ProjectStatus }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-semibold tracking-wide uppercase ${statusStyles[status]}`}
    >
      <span className="status-dot" aria-hidden="true" />
      {PROJECT_STATUS_LABELS[status]}
    </span>
  );
}
