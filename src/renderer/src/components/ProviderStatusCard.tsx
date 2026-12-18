import { useCallback, useEffect, useState } from 'react';
import type { ProviderStatusInfo } from '@shared/provider-config';
import { CheckCircle2, CloudOff, Loader2, PlugZap, RefreshCw } from 'lucide-react';
import { getErrorMessage, providersService } from '../services/providers';

export function ProviderStatusCard() {
  const [providers, setProviders] = useState<ProviderStatusInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      setProviders(await providersService.status());
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const configured = providers.filter((p) => p.configured).length;
  const connected = providers.filter((p) => p.state === 'connected').length;

  return (
    <section className="panel p-5" data-testid="provider-status-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Infrastructure</p>
          <h2 className="section-title mt-1.5">AI provider status</h2>
        </div>
        <span className="flex size-9 items-center justify-center rounded-lg border border-violet/20 bg-violet/10 text-violet">
          <PlugZap className="size-4" strokeWidth={1.9} />
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-lg border border-line/70 bg-canvas/45 px-3 py-2">
        <span className="text-[11px] text-muted">Ready to use</span>
        <span className="text-[11px] font-semibold text-ink tabular-nums">
          {isLoading ? '—' : `${configured} / ${providers.length}`}
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-lg border border-line/70 bg-canvas/45 px-3 py-2">
        <span className="text-[11px] text-muted">Connected providers</span>
        <span className="text-[11px] font-semibold text-ink tabular-nums">
          {isLoading ? '—' : `${connected} / ${providers.length}`}
        </span>
      </div>

      <div className="mt-3 space-y-1.5">
        {isLoading ? (
          <div className="flex items-center gap-2 px-2 py-4 text-[11px] text-subtle">
            <Loader2 className="size-3.5 animate-spin" />
            Reading provider configuration…
          </div>
        ) : error ? (
          <div className="rounded-lg border border-coral/20 bg-coral/[0.05] p-3">
            <p className="text-[11px] leading-5 text-coral">{error}</p>
            <button
              type="button"
              className="btn btn-ghost mt-1 h-8 px-2 text-[11px]"
              onClick={() => void loadStatus()}
            >
              <RefreshCw className="size-3" />
              Retry
            </button>
          </div>
        ) : (
          providers.map((provider) => {
            const isConnected = provider.state === 'connected';
            const isConfigured = provider.configured;

            return (
              <div
                key={provider.id}
                className="flex items-center gap-3 rounded-lg px-2 py-2 transition hover:bg-white/[0.025]"
              >
                <span
                  className={`flex size-7 shrink-0 items-center justify-center rounded-md border ${
                    isConnected
                      ? 'border-mint/25 bg-mint/10 text-mint'
                      : isConfigured
                        ? 'border-violet/25 bg-violet/10 text-violet'
                        : 'border-line bg-white/[0.02] text-subtle'
                  }`}
                >
                  {isConnected ? (
                    <CheckCircle2 className="size-3.5" />
                  ) : (
                    <CloudOff className="size-3.5" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-medium text-ink">{provider.name}</p>
                  <p className="truncate text-[10px] text-subtle">{provider.role}</p>
                </div>
                <span
                  className={`text-[9px] font-semibold tracking-wide uppercase ${
                    isConnected
                      ? 'text-mint'
                      : isConfigured
                        ? 'text-violet'
                        : 'text-subtle'
                  }`}
                >
                  {isConnected ? 'Connected' : isConfigured ? 'Ready to test' : 'Needs setup'}
                </span>
              </div>
            );
          })
        )}
      </div>

      <p className="mt-4 border-t border-line/60 pt-3 text-[10px] leading-4 text-subtle">
        All providers are free. Keys are encrypted and stored only on this PC. Set them up in Settings.
      </p>
    </section>
  );
}
