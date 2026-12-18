import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

type NoticeTone = 'success' | 'error' | 'info';

interface InlineNoticeProps {
  tone: NoticeTone;
  title: string;
  children?: ReactNode;
  onDismiss?: () => void;
  testId?: string;
}

const toneStyles: Record<
  NoticeTone,
  { wrapper: string; icon: typeof Info; iconClass: string }
> = {
  success: {
    wrapper: 'border-mint/25 bg-mint/[0.07]',
    icon: CheckCircle2,
    iconClass: 'text-mint',
  },
  error: {
    wrapper: 'border-coral/25 bg-coral/[0.07]',
    icon: AlertTriangle,
    iconClass: 'text-coral',
  },
  info: {
    wrapper: 'border-violet/25 bg-violet/[0.07]',
    icon: Info,
    iconClass: 'text-violet',
  },
};

export function InlineNotice({
  tone,
  title,
  children,
  onDismiss,
  testId,
}: InlineNoticeProps) {
  const styles = toneStyles[tone];
  const Icon = styles.icon;

  return (
    <div
      className={`flex items-start gap-3 rounded-xl border p-3.5 ${styles.wrapper}`}
      role={tone === 'error' ? 'alert' : 'status'}
      data-testid={testId}
    >
      <Icon className={`mt-0.5 size-4 shrink-0 ${styles.iconClass}`} strokeWidth={2} />
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-semibold text-ink">{title}</p>
        {children ? <div className="mt-1 text-[11px] leading-5 text-muted">{children}</div> : null}
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="btn-icon -mt-1 -mr-1 size-7"
          aria-label="Dismiss message"
        >
          <X className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}
