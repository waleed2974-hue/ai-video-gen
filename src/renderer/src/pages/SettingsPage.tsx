import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Database,
  HardDrive,
  KeyRound,
  Loader2,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { ProviderConfigInput, ProviderId, ProviderStatusInfo } from '@shared/provider-config';
import { PROVIDER_CATEGORIES } from '@shared/provider-config';
import { PageHeader } from '../components/PageHeader';
import { ProviderStatusCard } from '../components/ProviderStatusCard';
import { ProviderCategorySection } from '../components/ProviderCategorySection';
import { ProviderConfigForm } from '../components/ProviderConfigForm';
import { useProvidersStore } from '../stores/providers-store';

export function SettingsPage() {
  const {
    providers,
    hasLoaded,
    error,
    testingIds,
    loadProviders,
    saveProviderConfig,
    deleteProviderConfig,
    testProviderConnection,
    testAllProviders,
    openSignup,
    clearError,
  } = useProvidersStore();

  const [openForm, setOpenForm] = useState(false);
  const [formProvider, setFormProvider] = useState<ProviderStatusInfo | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!hasLoaded) {
      void loadProviders();
    }
  }, [hasLoaded, loadProviders]);

  const closeForm = useCallback(() => {
    setOpenForm(false);
    setFormProvider(null);
  }, []);

  const handleSave = useCallback(
    async (input: ProviderConfigInput) => {
      setIsSaving(true);
      try {
        await saveProviderConfig(input);
        closeForm();
      } catch {
        // Error is already set by the store
      } finally {
        setIsSaving(false);
      }
    },
    [saveProviderConfig, closeForm],
  );

  const handleDelete = useCallback(
    async (id: ProviderId) => {
      if (!window.confirm('Reset this provider? Its saved key and settings will be removed.')) return;
      try {
        await deleteProviderConfig(id);
      } catch {
        // Error is already set by the store
      }
    },
    [deleteProviderConfig],
  );

  const handleTest = useCallback(
    async (id: ProviderId) => {
      try {
        await testProviderConnection(id);
      } catch {
        // Error is already set by the store
      }
    },
    [testProviderConnection],
  );

  const providersByCategory = PROVIDER_CATEGORIES.map((category) => ({
    category,
    providers: providers.filter((p) => p.category === category),
  }));

  const readyCategories = providersByCategory.filter(({ providers: list }) =>
    list.some((p) => p.state === 'connected'),
  ).length;
  const isTestingAny = testingIds.length > 0;

  return (
    <div className="animate-enter" data-testid="settings-page">
      <PageHeader
        eyebrow="Application"
        title="Settings"
        description="Every AI service and tool here is free. Cloud services need a free key (no credit card); offline tools run on your PC with no key."
      />

      {error ? (
        <div className="mb-5">
          <div
            className="flex items-start gap-3 rounded-xl border border-coral/25 bg-coral/[0.07] p-3.5"
            role="alert"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-coral" />
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-semibold text-ink">Something went wrong</p>
              <p className="mt-1 text-[11px] leading-5 text-muted">{error}</p>
            </div>
            <button
              type="button"
              onClick={clearError}
              className="btn-icon -mr-1 size-7"
              aria-label="Dismiss"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      <section className="panel mb-5 p-5" data-testid="provider-quick-start">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Quick start · free</p>
            <h2 className="section-title mt-1.5">Get set up in 3 steps</h2>
            <ol className="mt-3 space-y-1.5 text-[12px] leading-5 text-muted">
              <li>
                <span className="font-semibold text-ink">1.</span> Groq: click{' '}
                <span className="text-ink">Get free key</span>, create a key, then{' '}
                <span className="text-ink">Add key</span> and paste it. This one key covers script
                writing, voices and captions.
              </li>
              <li>
                <span className="font-semibold text-ink">2.</span> Pexels: do the same for free stock
                videos.
              </li>
              <li>
                <span className="font-semibold text-ink">3.</span> FFmpeg: install it once (see its
                card), then press <span className="text-ink">Test</span>.
              </li>
            </ol>
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className="text-[12px] font-semibold text-ink tabular-nums">
              {readyCategories} / {providersByCategory.length} ready
            </span>
            <button
              type="button"
              className="btn btn-ghost h-9 text-[11px] flex items-center gap-1.5"
              onClick={() => void testAllProviders()}
              disabled={isTestingAny}
            >
              {isTestingAny ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
              Test all
            </button>
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-5">
          {providersByCategory.map(({ category, providers: categoryProviders }) => (
            <ProviderCategorySection
              key={category}
              category={category}
              providers={categoryProviders}
              onConfigure={(provider) => {
                setFormProvider(provider);
                setOpenForm(true);
              }}
              onTest={handleTest}
              onDelete={handleDelete}
              onOpenSignup={(id) => void openSignup(id)}
              testingIds={testingIds}
            />
          ))}

          <section className="panel p-5">
            <div className="flex items-start gap-3">
              <span className="flex size-9 items-center justify-center rounded-lg border border-violet/25 bg-violet/10 text-violet">
                <ShieldCheck className="size-4" />
              </span>
              <div>
                <p className="eyebrow">Security</p>
                <h2 className="section-title mt-1">Desktop hardening</h2>
              </div>
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {[
                'Context isolation enabled',
                'Node.js integration disabled',
                'Sandboxed preload bridge',
                'IPC arguments validated with Zod',
                'Permission requests denied',
                'Navigation and pop-ups blocked',
                'API keys encrypted at rest (AES-256-GCM)',
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2.5 rounded-lg border border-line/60 bg-white/[0.02] px-3 py-2.5"
                >
                  <span className="size-1.5 rounded-full bg-mint" />
                  <span className="text-[11px] text-ink/80">{item}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="space-y-5">
          <ProviderStatusCard />

          <section className="panel p-5">
            <p className="eyebrow">About</p>
            <h2 className="section-title mt-1.5">ReelForge AI</h2>

            <dl className="mt-4 space-y-0 divide-y divide-line/60">
              <div className="flex items-center gap-3 py-3">
                <Sparkles className="size-3.5 text-subtle" />
                <dt className="text-[10px] text-subtle">Version</dt>
                <dd className="ml-auto text-[11px] font-medium text-ink">v{__APP_VERSION__}</dd>
              </div>
              <div className="flex items-center gap-3 py-3">
                <Monitor className="size-3.5 text-subtle" />
                <dt className="text-[10px] text-subtle">Platform</dt>
                <dd className="ml-auto text-[11px] font-medium text-ink">Windows</dd>
              </div>
              <div className="flex items-center gap-3 py-3">
                <Database className="size-3.5 text-subtle" />
                <dt className="text-[10px] text-subtle">Project storage</dt>
                <dd className="ml-auto text-[11px] font-medium text-ink">Local JSON</dd>
              </div>
              <div className="flex items-center gap-3 py-3">
                <HardDrive className="size-3.5 text-subtle" />
                <dt className="text-[10px] text-subtle">Config storage</dt>
                <dd className="ml-auto text-[11px] font-medium text-ink">Encrypted JSON</dd>
              </div>
              <div className="flex items-center gap-3 py-3">
                <KeyRound className="size-3.5 text-subtle" />
                <dt className="text-[10px] text-subtle">Encryption</dt>
                <dd className="ml-auto text-[11px] font-medium text-ink">AES-256-GCM</dd>
              </div>
            </dl>

            <p className="mt-3 text-[10px] leading-4 text-subtle">
              Provider configurations are stored in {`%APPDATA%\\ReelForge AI\\data\\provider-configs.json`}.
              API keys are encrypted with a key derived from this installation and are never
              exposed to the renderer process.
            </p>
          </section>
        </div>
      </div>

      <ProviderConfigForm
        open={openForm}
        provider={formProvider}
        onClose={closeForm}
        onSave={handleSave}
        onOpenSignup={(id) => void openSignup(id)}
        isSaving={isSaving}
      />
    </div>
  );
}
