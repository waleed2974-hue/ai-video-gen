import { Clapperboard, FileText, Mic2, Subtitles, Video } from 'lucide-react';
import type { ProviderCategory, ProviderStatusInfo } from '@shared/provider-config';
import { ProviderConfigCard } from './ProviderConfigCard';
import { useProvidersStore } from '../stores/providers-store';

const categoryIcons: Record<ProviderCategory, typeof Video> = {
  'video-media': Video,
  'content-writing': FileText,
  'text-to-speech': Mic2,
  'speech-to-text': Subtitles,
  'video-rendering': Clapperboard,
};

export const categoryLabels: Record<ProviderCategory, string> = {
  'video-media': 'Stock videos & photos',
  'content-writing': 'Script writing (AI)',
  'text-to-speech': 'Voice-over',
  'speech-to-text': 'Captions',
  'video-rendering': 'Video rendering',
};

interface ProviderCategorySectionProps {
  category: ProviderCategory;
  providers: ProviderStatusInfo[];
  onConfigure: (provider: ProviderStatusInfo) => void;
  onTest: (id: string) => void;
  onDelete: (id: string) => void;
  onOpenSignup: (id: string) => void;
  testingIds: string[];
}

export function ProviderCategorySection({
  category,
  providers,
  onConfigure,
  onTest,
  onDelete,
  onOpenSignup,
  testingIds,
}: ProviderCategorySectionProps) {
  const Icon = categoryIcons[category] ?? Video;
  const installFfmpeg = useProvidersStore((state) => state.installFfmpeg);
  const isInstallingFfmpeg = useProvidersStore((state) => state.isInstallingFfmpeg);
  const working = providers.find((p) => p.state === 'connected' && p.tier === 'primary') ??
    providers.find((p) => p.state === 'connected');

  return (
    <section className="panel mb-6" data-testid={`provider-category-${category}`}>
      <div className="flex items-center justify-between gap-3 border-b border-line/60 px-4 py-3">
        <div className="flex items-center gap-2">
          <Icon className="size-4 text-muted" />
          <p className="text-[12px] font-semibold text-ink">{categoryLabels[category] ?? category}</p>
        </div>
        <span
          className={`text-[11px] font-medium ${working ? 'text-mint' : 'text-subtle'}`}
        >
          {working ? `✓ Using ${working.name}` : 'Set up one option below'}
        </span>
      </div>

      <div className="space-y-3 p-4">
        {providers.map((provider) => (
          <ProviderConfigCard
            key={provider.id}
            provider={provider}
            onConfigure={() => onConfigure(provider)}
            onTest={() => onTest(provider.id)}
            onDelete={() => onDelete(provider.id)}
            onOpenSignup={() => onOpenSignup(provider.id)}
            isTesting={testingIds.includes(provider.id)}
            onInstall={provider.id === 'ffmpeg' ? () => void installFfmpeg() : undefined}
            isInstalling={provider.id === 'ffmpeg' && isInstallingFfmpeg}
          />
        ))}
      </div>
    </section>
  );
}
