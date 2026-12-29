import { z } from 'zod';

export const ROOM_OPTIONS = ['general', 'engineering', 'ai-copilot'] as const;
export type ChatRoomId = (typeof ROOM_OPTIONS)[number];

export const TONE_OPTIONS = ['concise', 'friendly', 'professional'] as const;
export type ChatTone = (typeof TONE_OPTIONS)[number];

export const sendMessageSchema = z.object({
  sender: z
    .string()
    .trim()
    .min(1, 'Sender name is required')
    .max(80, 'Sender name must be 80 characters or fewer'),
  text: z
    .string()
    .trim()
    .min(1, 'Message is required')
    .max(2000, 'Message must be 2000 characters or fewer'),
});

export type SendMessageFormValues = z.infer<typeof sendMessageSchema>;
