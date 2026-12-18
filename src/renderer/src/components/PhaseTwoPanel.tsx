import type { LucideIcon } from 'lucide-react';
import { ArrowUpRight, LockKeyhole, Sparkles } from 'lucide-react';

interface PhaseTwoPanelProps {
  icon: LucideIcon;
  title: string;
  description: string;
  features: string[];
}

export function PhaseTwoPanel({
  icon: Icon,
  title,
  description,
  features,
}: PhaseTwoPanelProps) {
  return (
    <section className="panel relative overflow-hidden p-6">
      <div className="pointer-events-none absolute -top-28 right-0 size-64 rounded-full bg-violet/[0.07] blur-3xl" />
      <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-center">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-violet/25 bg-violet/10 px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] text-violet uppercase">
            <LockKeyhole className="size-3" />
            Coming soon
          </span>
          <h2 className="mt-4 font-display text-2xl font-semibold tracking-tight text-ink">
            {title}
          </h2>
          <p className="mt-2.5 max-w-xl text-[13px] leading-6 text-muted">{description}</p>

          <div className="mt-6 space-y-2.5">
            {features.map((feature) => (
              <div
                key={feature}
                className="flex items-center gap-3 rounded-lg border border-line/60 bg-white/[0.02] px-3 py-2.5"
              >
                <span className="size-1.5 rounded-full bg-violet/80" aria-hidden="true" />
                <span className="text-[12px] text-ink/85">{feature}</span>
                <span className="ml-auto text-[9px] font-semibold tracking-wide text-subtle uppercase">
                  Planned
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-canvas/40 p-8 text-center">
          <span className="flex size-16 items-center justify-center rounded-2xl border border-line bg-panel text-subtle shadow-[0_20px_50px_-20px_rgba(0,0,0,0.8)]">
            <Icon className="size-7" strokeWidth={1.5} />
          </span>
          <p className="mt-4 text-[12px] font-semibold text-ink">{title} is coming next</p>
          <p className="mt-1.5 max-w-[230px] text-[11px] leading-5 text-subtle">
            Videos are already made automatically from the Create Video page.
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-[10px] font-medium text-violet">
            <Sparkles className="size-3" />
            Not active in this build
            <ArrowUpRight className="size-3" />
          </span>
        </div>
      </div>
    </section>
  );
}
