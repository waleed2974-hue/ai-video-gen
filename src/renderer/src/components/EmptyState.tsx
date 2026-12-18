import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-white/[0.015] text-center ${
        compact ? 'px-5 py-8' : 'px-6 py-12'
      }`}
    >
      <span className="flex size-11 items-center justify-center rounded-xl border border-line bg-panel text-subtle">
        <Icon className="size-5" strokeWidth={1.7} />
      </span>
      <h3 className="mt-3.5 font-display text-sm font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-sm text-[11px] leading-5 text-subtle">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
