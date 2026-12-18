import {
  CheckCircle2,
  Cloud,
  Download,
  ExternalLink,
  HardDrive,
  Loader2,
  RefreshCw,
  RotateCcw,
  Settings2,
  Star,
} from 'lucide-react';
import type { ProviderStatusInfo } from '@shared/provider-config';
import { providerStateLabel, providerTypeLabel } from '@shared/provider-config';

interface ProviderConfigCardProps {
  provider: ProviderStatusInfo;
  onConfigure: () => void;
  onTest: () => void;
  onDelete: () => void;
  onOpenSignup: () => void;
  isTesting: boolean;
  /** Only for FFmpeg: one-click install. */
  onInstall?: () => void;
  isInstalling?: boolean;
}

const keySourceLabel: Record<NonNullable<ProviderStatusInfo['keySource']>, string> = {
  saved: 'Saved (encrypted)',
  shared: 'Shared with another Groq service',
  environment: 'From environment variable',
};

export function ProviderConfigCard({
  provider,
  onConfigure,
  onTest,
  onDelete,
  onOpenSignup,
  isTesting,
  onInstall,
  isInstalling = false,
}: ProviderConfigCardProps) {
  const isConnected = provider.state === 'connected';
  const isDisabled = provider.state === 'disabled';
  const isLocal = provider.type === 'local';
  const needsKey = provider.requiresKey && !provider.configured;

  const stateClass = isConnected
    ? 'border-mint/25 bg-mint/10 text-mint'
    : isDisabled
      ? 'border-line bg-white/[0.02] text-subtle'
      : provider.state === 'error'
        ? 'border-coral/25 bg-coral/10 text-coral'
        : 'border-violet/25 bg-violet/10 text-violet';

  return (
    <article
      className="panel p-4 hover:border-line-strong transition"
      data-testid={`provider-card-${provider.id}`}
    >
      <div className="mb-2 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {isLocal ? <HardDrive className="size-4 shrink-0" /> : <Cloud className="size-4 shrink-0" />}
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">
              {provider.name}
              {provider.tier === 'primary' && provider.enabled ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-ember/25 bg-ember/10 px-1.5 py-0.5 text-[9px] font-semibold text-ember-soft">
                  <Star className="size-2.5" /> Main
                </span>
              ) : null}
            </p>
            <p className="truncate text-[10px] text-subtle">{provider.role}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold ${stateClass}`}>
            {isConnected ? <CheckCircle2 className="mr-1 inline size-2.5" /> : null}
            {providerStateLabel(provider.state)}
          </span>
          <span className="rounded-full border border-mint/25 bg-mint/10 px-2 py-0.5 text-[9px] font-semibold text-mint">
            {providerTypeLabel(provider.type)}
          </span>
        </div>
      </div>

      <p className="mb-3 text-[10px] leading-4 text-muted">{provider.freeNote}</p>

      {provider.requiresKey ? (
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[10px] text-subtle">API key</span>
          <span className={`text-[11px] ${provider.keySource ? 'text-ink' : 'text-subtle'}`}>
            {provider.keySource ? keySourceLabel[provider.keySource] : 'Not added yet'}
          </span>
        </div>
      ) : null}

      {provider.lastTestError ? (
        <div className="mb-3 rounded-lg border border-coral/25 bg-coral/[0.05] p-2.5">
          <p className="text-[10px] leading-4 text-coral">{provider.lastTestError}</p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {onInstall && !isConnected ? (
          <button
            type="button"
            onClick={onInstall}
            className="btn btn-primary h-9 text-[11px] flex items-center gap-1.5"
            disabled={isInstalling}
            data-testid="install-ffmpeg"
          >
            {isInstalling ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
            {isInstalling ? 'Installing… (1–2 min)' : 'Install FFmpeg'}
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenSignup}
            className={`btn h-9 text-[11px] flex items-center gap-1.5 ${needsKey ? 'btn-primary' : 'btn-ghost'}`}
          >
            {isLocal ? <Download className="size-3.5" /> : <ExternalLink className="size-3.5" />}
            {isLocal ? 'Download' : 'Get free key'}
          </button>
        )}

        <button
          type="button"
          onClick={onConfigure}
          className="btn btn-ghost h-9 text-[11px] flex items-center gap-1.5"
          disabled={isTesting}
        >
          <Settings2 className="size-3.5" />
          {needsKey ? 'Add key' : 'Set up'}
        </button>

        <button
          type="button"
          onClick={onTest}
          className="btn btn-ghost h-9 text-[11px] flex items-center gap-1.5"
          disabled={!provider.configured || isDisabled || isTesting}
          title={!provider.configured ? 'Add a key first' : 'Check that it works'}
        >
          {isTesting ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
          {isTesting ? 'Testing…' : 'Test'}
        </button>

        <button
          type="button"
          onClick={onDelete}
          className="btn btn-ghost ml-auto h-9 text-[11px] flex items-center gap-1.5 text-subtle"
          disabled={isTesting}
          title="Forget the saved key and settings"
        >
          <RotateCcw className="size-3.5" />
          Reset
        </button>
      </div>
    </article>
  );
}
