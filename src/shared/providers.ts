/**
 * Simple key-presence status used by the dashboard. Only free providers are
 * listed; full configuration lives in provider-config.ts.
 */
export const PROVIDER_DEFINITIONS = [
  {
    id: 'groq',
    name: 'Groq',
    role: 'Script writing, voices and captions (free tier)',
    envKey: 'GROQ_API_KEY',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    role: 'Script writing (free tier)',
    envKey: 'GEMINI_API_KEY',
  },
  {
    id: 'pexels',
    name: 'Pexels',
    role: 'Free stock videos and photos',
    envKey: 'PEXELS_API_KEY',
  },
] as const;

export type ProviderId = (typeof PROVIDER_DEFINITIONS)[number]['id'];
export type ProviderState = 'not_configured' | 'configured';

export interface ProviderStatus {
  id: ProviderId;
  name: string;
  role: string;
  state: ProviderState;
  note: string;
}
