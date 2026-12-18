import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, Loader2, X } from 'lucide-react';
import type { ProviderConfigInput, ProviderStatusInfo } from '@shared/provider-config';
import { getProviderDefinition } from '@shared/provider-config';

interface ProviderConfigFormProps {
  open: boolean;
  provider: ProviderStatusInfo | null;
  onClose: () => void;
  onSave: (input: ProviderConfigInput) => void;
  onOpenSignup: (id: string) => void;
  isSaving: boolean;
}

export function ProviderConfigForm({
  open,
  provider,
  onClose,
  onSave,
  onOpenSignup,
  isSaving,
}: ProviderConfigFormProps) {
  const titleId = useId();
  const descId = useId();
  const [apiKey, setApiKey] = useState('');
  const [customEndpoint, setCustomEndpoint] = useState('');
  const [model, setModel] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [isMain, setIsMain] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);
  const apiKeyRef = useRef<HTMLInputElement>(null);

  const definition = provider ? getProviderDefinition(provider.id) : null;

  useEffect(() => {
    if (!open || !provider || !definition) return;

    setApiKey('');
    setEnabled(provider.enabled);
    setIsMain(provider.tier === 'primary');
    // Show empty fields when the default is in use, so "empty = default" is clear.
    setCustomEndpoint(
      provider.customEndpoint && provider.customEndpoint !== definition.defaultEndpoint
        ? provider.customEndpoint
        : '',
    );
    setModel(provider.model && provider.model !== definition.defaultModel ? provider.model : '');
    setKeyError(null);
  }, [open, provider, definition]);

  useEffect(() => {
    if (!open) return;

    apiKeyRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !provider || !definition) return null;

  const isLocal = definition.type === 'local';
  const requiresKey = definition.envKey !== null;
  const hasKeyAlready = Boolean(provider.keySource);
  const hasAdvanced = definition.supportsCustomEndpoint || definition.supportsModelSelection;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="panel w-full max-w-md animate-enter p-5 shadow-[0_32px_120px_rgba(0,0,0,0.85)]"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 id={titleId} className="font-display text-xl font-semibold text-ink">
            Set up {definition.name}
          </h2>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>

        <div className="mb-4 rounded-lg border border-mint/20 bg-mint/[0.05] p-3">
          <p className="text-[11px] font-semibold text-mint">{definition.freeNote}</p>
          <p id={descId} className="mt-1.5 text-[11px] leading-5 text-muted">
            {definition.configInstructions}
          </p>
          <button
            type="button"
            onClick={() => onOpenSignup(definition.id)}
            className="btn btn-ghost mt-2 h-8 px-2 text-[11px] flex items-center gap-1.5"
          >
            <ExternalLink className="size-3.5" />
            {isLocal ? 'Open download page' : 'Get free key'}
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-3">
          {requiresKey ? (
            <div>
              <label className="field-label" htmlFor={`${titleId}-key`}>
                API key
              </label>
              <input
                id={`${titleId}-key`}
                ref={apiKeyRef}
                type="password"
                className="field"
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value);
                  setKeyError(null);
                }}
                placeholder={hasKeyAlready ? 'Key already added — paste a new one to replace it' : 'Paste your free key here'}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={Boolean(keyError)}
              />
              {keyError ? (
                <p className="field-error">{keyError}</p>
              ) : (
                <p className="field-hint">Encrypted and stored only on this PC.</p>
              )}
            </div>
          ) : (
            <div className="rounded-lg border border-line/60 bg-white/[0.02] p-2.5">
              <p className="text-[10px] text-muted">No account or key needed — it runs on your PC.</p>
            </div>
          )}

          <label className="flex items-center gap-2 text-[11px] text-ink/90">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="rounded border-line bg-canvas text-ember focus:ring-ember"
            />
            Use this provider
          </label>

          <label className={`flex items-center gap-2 text-[11px] ${enabled ? 'text-ink/90' : 'text-subtle'}`}>
            <input
              type="checkbox"
              checked={isMain && enabled}
              disabled={!enabled}
              onChange={(e) => setIsMain(e.target.checked)}
              className="rounded border-line bg-canvas text-ember focus:ring-ember"
            />
            Make this the main choice (others become backups)
          </label>

          {hasAdvanced ? (
            <details className="rounded-lg border border-line/60 bg-white/[0.02] px-3 py-2">
              <summary className="cursor-pointer text-[11px] text-muted">
                Advanced (optional — leave empty for defaults)
              </summary>
              <div className="mt-3 space-y-3">
                {definition.supportsModelSelection ? (
                  <div>
                    <label className="field-label">Model</label>
                    <input
                      type="text"
                      className="field"
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      placeholder={`Default: ${definition.defaultModel ?? ''}`}
                      spellCheck={false}
                    />
                  </div>
                ) : null}
                {definition.supportsCustomEndpoint ? (
                  <div>
                    <label className="field-label">Server address</label>
                    <input
                      type="text"
                      className="field"
                      value={customEndpoint}
                      onChange={(e) => setCustomEndpoint(e.target.value)}
                      placeholder={`Default: ${definition.defaultEndpoint ?? ''}`}
                      spellCheck={false}
                    />
                  </div>
                ) : null}
              </div>
            </details>
          ) : null}

          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="btn btn-secondary" disabled={isSaving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSaving}>
              {isSaving ? <Loader2 className="size-4 animate-spin" /> : null}
              {isSaving ? 'Saving and testing…' : 'Save and test'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (requiresKey && enabled && !apiKey.trim() && !hasKeyAlready) {
      setKeyError('Paste your free API key first. Click "Get free key" if you do not have one.');
      apiKeyRef.current?.focus();
      return;
    }

    onSave({
      id: provider!.id,
      enabled,
      tier: isMain && enabled ? 'primary' : 'fallback',
      apiKeyPlain: apiKey.trim() || null,
      customEndpoint: customEndpoint.trim() || null,
      model: model.trim() || null,
    });
  }
}
