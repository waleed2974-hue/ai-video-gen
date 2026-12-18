import type { LucideIcon } from 'lucide-react';

type Accent = 'ember' | 'violet' | 'mint';

interface StatCardProps {
  label: string;
  value: string | number;
  detail: string;
  icon: LucideIcon;
  accent: Accent;
  testId?: string;
}

const accentStyles: Record<Accent, { icon: string; glow: string }> = {
  ember: {
    icon: 'border-ember/25 bg-ember/10 text-ember-soft',
    glow: 'bg-ember/10',
  },
  violet: {
    icon: 'border-violet/25 bg-violet/10 text-violet',
    glow: 'bg-violet/10',
  },
  mint: {
    icon: 'border-mint/25 bg-mint/10 text-mint',
    glow: 'bg-mint/10',
  },
};

export function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  accent,
  testId,
}: StatCardProps) {
  const styles = accentStyles[accent];

  return (
    <article className="panel relative overflow-hidden p-5" data-testid={testId}>
      <div
        className={`pointer-events-none absolute -top-12 -right-8 size-32 rounded-full blur-3xl ${styles.glow}`}
        aria-hidden="true"
      />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="data-label">{label}</p>
          <p className="mt-3 font-display text-[32px] leading-none font-semibold tracking-tight text-ink tabular-nums">
            {value}
          </p>
        </div>
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-xl border ${styles.icon}`}
        >
          <Icon className="size-[18px]" strokeWidth={1.9} />
        </span>
      </div>
      <p className="mt-4 text-[11px] leading-5 text-subtle">{detail}</p>
    </article>
  );
}
