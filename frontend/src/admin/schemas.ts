// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { z } from 'zod';

export const userSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  full_name: z.string(),
  role: z.enum(['admin', 'editor']),
  is_active: z.boolean(),
});
export type User = z.infer<typeof userSchema>;

export const loginSchema = z.object({
  access_token: z.string().min(1),
  token_type: z.literal('bearer'),
  expires_in: z.number().positive(),
  user: userSchema,
});

export const mediaSchema = z.object({
  id: z.number().int().positive(),
  url: z.url(),
  alt_text: z.string(),
  content_type: z.string(),
  size_bytes: z.number(),
});
export type Media = z.infer<typeof mediaSchema>;

export const presignSchema = z.object({
  upload_url: z.url(),
  key: z.string().min(1),
});

export const pageSchema = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item),
    page: z.number().int().positive(),
    limit: z.number().int().positive(),
    total: z.number().int().nonnegative(),
  });
