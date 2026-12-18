import { z } from 'zod';

/**
 * Provider categories for the AI Provider Manager.
 */
export const PROVIDER_CATEGORIES = [
  'video-media',
  'content-writing',
  'text-to-speech',
  'speech-to-text',
  'video-rendering',
] as const;

export type ProviderCategory = string;

/**
 * Provider deployment type.
 * - local: free and open source, runs on your own PC, no account or key needed
 * - cloud: free online service, needs a free API key (no credit card)
 */
export const PROVIDER_TYPES = ['free', 'local', 'cloud'] as const;

export type ProviderType = (typeof PROVIDER_TYPES)[number];

/**
 * Provider connection state.
 */
export const PROVIDER_STATES = [
  'not_configured',
  'configured',
  'testing',
  'connected',
  'error',
  'disabled',
] as const;

export type ProviderState = (typeof PROVIDER_STATES)[number];

/**
 * Provider capability tier used for fallback ordering.
 * 'primary' = main choice for its category, 'fallback' = backup.
 */
export const PROVIDER_TIERS = ['primary', 'fallback', 'disabled'] as const;

export type ProviderTier = (typeof PROVIDER_TIERS)[number];

/**
 * Every provider listed here is free to use:
 * - "cloud" providers have a free tier that needs only a free account (no credit card)
 * - "local" providers are free, open-source programs that run on your PC
 *
 * Paid-only services (OpenAI, ElevenLabs, paid TTS APIs, licensed renderers) are
 * intentionally not included.
 *
 * Providers that share the same envKey share one API key: enter your Groq key once
 * and Groq, Groq Whisper and Groq Orpheus all use it. Keys can also come from an
 * environment variable with the envKey name.
 */
export const PROVIDER_DEFINITIONS = [
  // --- Video / Stock Media ---
  {
    id: 'pexels',
    name: 'Pexels',
    category: 'video-media' as const,
    type: 'cloud' as const,
    role: 'Free stock videos and photos',
    envKey: 'PEXELS_API_KEY',
    supportsCustomEndpoint: false,
    supportsModelSelection: false,
    defaultModel: null,
    defaultEndpoint: null,
    recommended: true,
    signupUrl: 'https://www.pexels.com/api/',
    freeNote: 'Free key, no credit card. 200 requests per hour.',
    configInstructions:
      '1. Click "Get free key" and sign in to Pexels. 2. Copy your API key. 3. Paste it below and press "Save and test".',
  },
  {
    id: 'pixabay',
    name: 'Pixabay',
    category: 'video-media' as const,
    type: 'cloud' as const,
    role: 'Free stock videos and photos (backup)',
    envKey: 'PIXABAY_API_KEY',
    supportsCustomEndpoint: false,
    supportsModelSelection: false,
    defaultModel: null,
    defaultEndpoint: null,
    recommended: false,
    signupUrl: 'https://pixabay.com/api/docs/',
    freeNote: 'Free key, no credit card.',
    configInstructions:
      '1. Click "Get free key" and sign in to Pixabay. 2. Your key is shown on the API docs page under "Parameters". 3. Paste it below and press "Save and test".',
  },
  // --- AI Content Writing ---
  {
    id: 'groq',
    name: 'Groq',
    category: 'content-writing' as const,
    type: 'cloud' as const,
    role: 'Very fast AI script writing',
    envKey: 'GROQ_API_KEY',
    supportsCustomEndpoint: false,
    supportsModelSelection: true,
    defaultModel: 'llama-3.3-70b-versatile',
    defaultEndpoint: 'https://api.groq.com/openai/v1',
    recommended: true,
    signupUrl: 'https://console.groq.com/keys',
    freeNote: 'Free tier, no credit card. One key also powers Groq Whisper and Groq Orpheus.',
    configInstructions:
      '1. Click "Get free key" and sign in to Groq. 2. Press "Create API Key" and copy it. 3. Paste it below and press "Save and test".',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    category: 'content-writing' as const,
    type: 'cloud' as const,
    role: 'AI script writing (backup)',
    envKey: 'GEMINI_API_KEY',
    supportsCustomEndpoint: false,
    supportsModelSelection: true,
    defaultModel: 'gemini-flash-latest',
    defaultEndpoint: null,
    recommended: false,
    signupUrl: 'https://aistudio.google.com/app/apikey',
    freeNote: 'Free tier with a Google account, no credit card.',
    configInstructions:
      '1. Click "Get free key" and sign in with Google. 2. Press "Create API key" and copy it. 3. Paste it below and press "Save and test".',
  },
  {
    id: 'ollama',
    name: 'Ollama',
    category: 'content-writing' as const,
    type: 'local' as const,
    role: 'Offline AI script writing on your PC',
    envKey: null,
    supportsCustomEndpoint: true,
    supportsModelSelection: true,
    defaultModel: 'llama3.2',
    defaultEndpoint: 'http://127.0.0.1:11434',
    recommended: false,
    signupUrl: 'https://ollama.com/download',
    freeNote: 'Free and open source. Works offline, no key needed.',
    configInstructions:
      '1. Click "Download" and install Ollama. 2. Open a terminal and run: ollama pull llama3.2 3. Press Test.',
  },
  // --- Text-to-Speech ---
  {
    id: 'kokoro',
    name: 'Kokoro TTS',
    category: 'text-to-speech' as const,
    type: 'local' as const,
    role: 'Natural-sounding offline voices',
    envKey: null,
    supportsCustomEndpoint: true,
    supportsModelSelection: false,
    defaultModel: null,
    defaultEndpoint: 'http://127.0.0.1:8880',
    recommended: true,
    signupUrl: 'https://github.com/remsky/Kokoro-FastAPI',
    freeNote: 'Free and open source. Works offline, no key needed.',
    configInstructions:
      '1. Double-click install-kokoro.bat in the app folder (once). 2. Double-click start-kokoro.bat and wait for "Uvicorn running" — the first start downloads the voice model. 3. Keep that window open and press Test.',
  },
  {
    id: 'piper',
    name: 'Piper TTS',
    category: 'text-to-speech' as const,
    type: 'local' as const,
    role: 'Fast lightweight offline voices',
    envKey: null,
    supportsCustomEndpoint: true,
    supportsModelSelection: true,
    defaultModel: 'en_US-lessac-medium',
    defaultEndpoint: 'http://127.0.0.1:5000',
    recommended: false,
    signupUrl: 'https://github.com/OHF-Voice/piper1-gpl',
    freeNote: 'Free and open source. Works offline, no key needed.',
    configInstructions:
      '1. Run: pip install piper-tts[http] 2. Run: python -m piper.download_voices en_US-lessac-medium 3. Run: python -m piper.http_server -m en_US-lessac-medium 4. Press Test.',
  },
  {
    id: 'groq-orpheus',
    name: 'Groq Orpheus',
    category: 'text-to-speech' as const,
    type: 'cloud' as const,
    role: 'Expressive online voices (English)',
    envKey: 'GROQ_API_KEY',
    supportsCustomEndpoint: false,
    supportsModelSelection: true,
    defaultModel: 'canopylabs/orpheus-v1-english',
    defaultEndpoint: 'https://api.groq.com/openai/v1',
    recommended: false,
    signupUrl: 'https://console.groq.com/keys',
    freeNote: 'Uses your free Groq key (daily limits apply).',
    configInstructions:
      'Uses the same free key as Groq. If you already saved your Groq key, just press Test. You may need to accept the Orpheus model terms once in the Groq console.',
  },
  // --- Speech-to-Text (captions) ---
  {
    id: 'groq-whisper',
    name: 'Groq Whisper',
    category: 'speech-to-text' as const,
    type: 'cloud' as const,
    role: 'Fast online captions / transcription',
    envKey: 'GROQ_API_KEY',
    supportsCustomEndpoint: false,
    supportsModelSelection: true,
    defaultModel: 'whisper-large-v3-turbo',
    defaultEndpoint: 'https://api.groq.com/openai/v1',
    recommended: true,
    signupUrl: 'https://console.groq.com/keys',
    freeNote: 'Uses your free Groq key.',
    configInstructions:
      'Uses the same free key as Groq. If you already saved your Groq key, just press Test.',
  },
  {
    id: 'whisper-cpp',
    name: 'Whisper.cpp',
    category: 'speech-to-text' as const,
    type: 'local' as const,
    role: 'Offline captions / transcription on your PC',
    envKey: null,
    supportsCustomEndpoint: true,
    supportsModelSelection: false,
    defaultModel: null,
    defaultEndpoint: 'http://127.0.0.1:8080',
    recommended: false,
    signupUrl: 'https://github.com/ggml-org/whisper.cpp/releases',
    freeNote: 'Free and open source. Works offline, no key needed.',
    configInstructions:
      '1. Download whisper.cpp for Windows and a model (e.g. ggml-base.en.bin). 2. Run: whisper-server -m ggml-base.en.bin 3. Press Test.',
  },
  // --- Video Rendering ---
  {
    id: 'ffmpeg',
    name: 'FFmpeg',
    category: 'video-rendering' as const,
    type: 'local' as const,
    role: 'Video rendering and encoding',
    envKey: null,
    supportsCustomEndpoint: false,
    supportsModelSelection: false,
    defaultModel: null,
    defaultEndpoint: null,
    recommended: true,
    signupUrl: 'https://ffmpeg.org/download.html',
    freeNote: 'Free and open source. No key needed.',
    configInstructions:
      'Press "Install FFmpeg" and wait a minute or two. ReelForge finds it automatically — no restart needed.',
  },
] as const;

export type ProviderId = string;

/**
 * Full provider definition with configuration fields.
 */
export interface ProviderDefinition {
  id: ProviderId;
  name: string;
  category: ProviderCategory;
  type: ProviderType;
  role: string;
  envKey: string | null;
  supportsCustomEndpoint: boolean;
  supportsModelSelection: boolean;
  defaultModel: string | null;
  defaultEndpoint: string | null;
  /** Recommended providers are enabled as the main choice by default. */
  recommended: boolean;
  /** Where to get a free key or download the tool. */
  signupUrl: string;
  /** One-line note about what is free and any limits. */
  freeNote: string;
  configInstructions: string;
}

/**
 * Stored provider configuration (encrypted at rest).
 * API keys are NEVER stored in plaintext.
 */
export interface ProviderConfig {
  id: ProviderId;
  enabled: boolean;
  tier: ProviderTier;
  apiKeyEncrypted: string | null; // AES-256-GCM encrypted, null if not set
  customEndpoint: string | null;
  model: string | null;
  lastTestedAt: string | null;
  lastTestResult: 'passed' | 'failed' | 'not_tested' | null;
  lastTestError: string | null;
  updatedAt: string;
}

/**
 * Connection test result returned to the renderer (no key values).
 */
export interface ProviderConnectionTestResult {
  id: ProviderId;
  success: boolean;
  latencyMs: number | null;
  error: string | null;
  testedAt: string;
}

/**
 * Provider status for UI display (no key values exposed).
 */
export interface ProviderStatusInfo {
  id: ProviderId;
  name: string;
  category: ProviderCategory;
  type: ProviderType;
  role: string;
  state: ProviderState;
  enabled: boolean;
  tier: ProviderTier;
  configured: boolean;
  /** True when a key is required by this provider. */
  requiresKey: boolean;
  /** Where the key comes from, if any. Never the key itself. */
  keySource: 'saved' | 'shared' | 'environment' | null;
  model: string | null;
  customEndpoint: string | null;
  lastTestedAt: string | null;
  lastTestResult: 'passed' | 'failed' | 'not_tested' | null;
  lastTestError: string | null;
  supportsCustomEndpoint: boolean;
  supportsModelSelection: boolean;
  configInstructions: string;
  freeNote: string;
  signupUrl: string;
  recommended: boolean;
}

/**
 * Stored provider configurations collection.
 */
export interface StoredProviderConfigs {
  version: number;
  configs: Record<ProviderId, ProviderConfig>;
}

/**
 * Input for creating/updating a provider configuration.
 * apiKeyPlain is accepted only for writes; never returned.
 */
export interface ProviderConfigInput {
  id: ProviderId;
  enabled: boolean;
  tier: ProviderTier;
  apiKeyPlain: string | null;
  customEndpoint: string | null;
  model: string | null;
}

/**
 * Zod schemas for validation.
 */
export const providerConfigInputSchema = z.object({
  id: z.string().min(1, 'Provider id is required.'),
  enabled: z.boolean(),
  tier: z.enum(PROVIDER_TIERS),
  apiKeyPlain: z.string().nullable(),
  customEndpoint: z.string().nullable(),
  model: z.string().nullable(),
});

export const providerIdSchema = z.string().min(1, 'Provider id is required.');

export const connectionTestInputSchema = z.object({
  id: providerIdSchema,
});

export type ProviderConfigInputType = z.infer<typeof providerConfigInputSchema>;

/**
 * Helper: check if a provider definition exists.
 */
export function getProviderDefinition(id: string): ProviderDefinition | undefined {
  return (PROVIDER_DEFINITIONS as readonly ProviderDefinition[]).find((p) => p.id === id);
}

/**
 * Helper: list providers by category.
 */
export function getProvidersByCategory(category: ProviderCategory): ProviderDefinition[] {
  return (PROVIDER_DEFINITIONS as readonly ProviderDefinition[]).filter(
    (p) => p.category === category,
  );
}

/**
 * Helper: mask an API key for display (never expose the real value).
 */
export function maskApiKey(key: string | null): string {
  if (!key) return '';
  if (key.length <= 8) return '•'.repeat(key.length);
  return '•'.repeat(key.length - 4) + key.slice(-4);
}

/**
 * Helper: determine if a provider type label for UI.
 */
export function providerTypeLabel(type: ProviderType): string {
  const labels: Record<ProviderType, string> = {
    free: 'Free',
    local: 'Free · Offline',
    cloud: 'Free · Online',
  };
  return labels[type];
}

/**
 * Helper: determine if a provider state label for UI.
 */
export function providerStateLabel(state: ProviderState): string {
  const labels: Record<ProviderState, string> = {
    not_configured: 'Needs setup',
    configured: 'Ready to test',
    testing: 'Testing...',
    connected: 'Connected',
    error: 'Error',
    disabled: 'Disabled',
  };
  return labels[state];
}

/**
 * Helper: tier label for UI.
 */
export function providerTierLabel(tier: ProviderTier): string {
  const labels: Record<ProviderTier, string> = {
    primary: 'Main',
    fallback: 'Backup',
    disabled: 'Disabled',
  };
  return labels[tier];
}
