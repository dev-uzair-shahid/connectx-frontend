import { z } from 'zod';

export const PRESENCE_STATUSES = ['online', 'away', 'offline'] as const;
export type PresenceStatus = (typeof PRESENCE_STATUSES)[number];

export const MAX_ATTACHMENT_SIZE_BYTES = 26_214_400; // 25 MiB

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
  'text/plain',
  'text/markdown',
  'application/json',
] as const;

export const presenceUpsertSchema = z.object({
  userId: z.string().trim().min(1, 'User ID is required').max(64),
  displayName: z.string().trim().min(1, 'Display name is required').max(80),
  status: z.enum(PRESENCE_STATUSES),
});

export type PresenceUpsertInput = z.infer<typeof presenceUpsertSchema>;

export const presenceUserSchema = z.object({
  userId: z.string(),
  displayName: z.string(),
  status: z.enum(PRESENCE_STATUSES),
  updatedAt: z.string(),
});

export type PresenceUser = z.infer<typeof presenceUserSchema>;

export const presenceListResponseSchema = z.object({
  users: z.array(presenceUserSchema),
});

export type PresenceListResponse = z.infer<typeof presenceListResponseSchema>;

export const attachmentPresignSchema = z.object({
  roomId: z.string().trim().min(1, 'Room ID is required').max(64),
  filename: z.string().trim().min(1, 'Filename is required').max(255),
  mimeType: z
    .string()
    .trim()
    .min(1, 'MIME type is required')
    .refine(
      (value) =>
        (ALLOWED_ATTACHMENT_MIME_TYPES as readonly string[]).includes(
          value.toLowerCase().split(';', 1)[0] ?? '',
        ),
      {
        message: `Unsupported MIME type. Allowed: ${ALLOWED_ATTACHMENT_MIME_TYPES.join(', ')}`,
      },
    ),
  sizeBytes: z.coerce
    .number()
    .int('Size must be a whole number of bytes')
    .min(1, 'Size must be at least 1 byte')
    .max(MAX_ATTACHMENT_SIZE_BYTES, 'File size cannot exceed 25 MiB (26,214,400 bytes)'),
  textPreview: z.string().max(4000).optional(),
});

export type AttachmentPresignInput = z.infer<typeof attachmentPresignSchema>;

export const attachmentResponseSchema = z.object({
  attachmentId: z.string(),
  roomId: z.string(),
  filename: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number(),
  category: z.string(),
  status: z.literal('ready'),
  summary: z.string().nullable(),
  safetyNote: z.string(),
  createdAt: z.string(),
});

export type AttachmentResponse = z.infer<typeof attachmentResponseSchema>;

export const attachmentListResponseSchema = z.object({
  items: z.array(attachmentResponseSchema),
});

export type AttachmentListResponse = z.infer<typeof attachmentListResponseSchema>;
