import { z } from 'zod';

const envSchema = z.object({
  VITE_API_URL: z.string().url().default('http://localhost:3010/api/v1'),
  VITE_WS_URL: z.string().url().default('http://localhost:3010/ws'),
  VITE_APP_NAME: z.string().min(1).default('ConnectX'),
});

const parsed = envSchema.safeParse(import.meta.env);
if (!parsed.success) {
  throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
}

export const env = parsed.data;
