import { z } from 'zod';

export const CONTENT_TYPES = [
  'story',
  'educational',
  'motivation',
  'news',
  'business',
  'technology',
  'general',
] as const;

export const LANGUAGES = ['auto', 'english', 'urdu', 'hindi', 'roman-urdu'] as const;
export const VOICES = ['male', 'female'] as const;
export const VIDEO_FORMATS = ['9:16'] as const;
export const PROJECT_STATUSES = ['draft', 'processing', 'ready', 'failed'] as const;

export const CONTENT_TYPE_LABELS: Record<ContentType, string> = {
  story: 'Story',
  educational: 'Educational',
  motivation: 'Motivation',
  news: 'News',
  business: 'Business',
  technology: 'Technology',
  general: 'General',
};

export const LANGUAGE_LABELS: Record<Language, string> = {
  auto: 'Auto Detect',
  english: 'English',
  urdu: 'Urdu',
  hindi: 'Hindi',
  'roman-urdu': 'Roman Urdu',
};

export const VOICE_LABELS: Record<Voice, string> = {
  male: 'Male',
  female: 'Female',
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  draft: 'Draft',
  processing: 'Making video',
  ready: 'Video ready',
  failed: 'Failed',
};

export const contentTypeSchema = z.enum(CONTENT_TYPES);
export const languageSchema = z.enum(LANGUAGES);
export const voiceSchema = z.enum(VOICES);
export const videoFormatSchema = z.enum(VIDEO_FORMATS);
export const projectStatusSchema = z.enum(PROJECT_STATUSES);

export const projectIdSchema = z.uuid('A valid project id is required.');

export const durationSchema = z
  .number()
  .int('Duration must be a whole number of seconds.')
  .min(5, 'Duration must be at least 5 seconds.')
  .max(600, 'Duration cannot exceed 600 seconds.');

export const createProjectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Project name is required.')
    .max(120, 'Project name cannot exceed 120 characters.'),
  originalContent: z
    .string()
    .trim()
    .min(10, 'Add at least 10 characters of content to create a project.')
    .max(20_000, 'Content cannot exceed 20,000 characters.'),
  contentType: contentTypeSchema,
  language: languageSchema,
  duration: durationSchema,
  voice: voiceSchema,
  format: videoFormatSchema,
});

export const sceneSchema = z.object({
  narration: z.string(),
  search: z.string(),
});

export const projectSchema = createProjectSchema.extend({
  id: projectIdSchema,
  status: projectStatusSchema,
  createdAt: z.iso.datetime(),
  // Generation results (optional so older project files stay valid).
  outputPath: z.string().nullable().optional(),
  captionsPath: z.string().nullable().optional(),
  errorMessage: z.string().nullable().optional(),
  generatedAt: z.iso.datetime().nullable().optional(),
  videoDuration: z.number().nullable().optional(),
  scenes: z.array(sceneSchema).nullable().optional(),
  providersUsed: z.array(z.string()).nullable().optional(),
});

export const storedProjectsSchema = z.object({
  version: z.literal(1),
  projects: z.array(projectSchema),
});

export type ContentType = (typeof CONTENT_TYPES)[number];
export type Language = (typeof LANGUAGES)[number];
export type Voice = (typeof VOICES)[number];
export type VideoFormat = (typeof VIDEO_FORMATS)[number];
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type Project = z.infer<typeof projectSchema>;
export type StoredProjects = z.infer<typeof storedProjectsSchema>;
export type Scene = z.infer<typeof sceneSchema>;

/** Fields the main process may update on a project after creation. */
export type ProjectUpdate = Partial<
  Pick<
    Project,
    | 'status'
    | 'outputPath'
    | 'captionsPath'
    | 'errorMessage'
    | 'generatedAt'
    | 'videoDuration'
    | 'scenes'
    | 'providersUsed'
  >
>;
