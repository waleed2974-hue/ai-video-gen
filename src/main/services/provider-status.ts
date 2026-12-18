import {
  PROVIDER_DEFINITIONS,
  type ProviderStatus,
} from '../../shared/providers';

/**
 * Reads only whether a provider key is present in the main-process environment.
 * Key values are never returned to the renderer, and Phase 1 makes no provider
 * requests.
 */
export function getProviderStatuses(): ProviderStatus[] {
  return PROVIDER_DEFINITIONS.map((provider) => {
    const configured = Boolean(process.env[provider.envKey]?.trim());

    return {
      id: provider.id,
      name: provider.name,
      role: provider.role,
      state: configured ? 'configured' : 'not_configured',
      note: configured
        ? 'A free key was found in your environment variables.'
        : 'Not set up yet. Add a free key in Settings → AI providers.',
    };
  });
}
