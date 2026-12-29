// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { z } from 'zod';

const required = (max: number) => z.string().trim().min(1, 'Required.').max(max);
const optionalUrl = z
  .string()
  .max(500)
  .refine((value) => !value || /^https?:\/\/\S+$/i.test(value), 'Enter an HTTP(S) URL.');
const media = z.object({
  id: z.number().int().positive(),
  url: z.string(),
  alt_text: z.string(),
});

export const organizationFormSchema = z.object({
  name: required(120),
  full_name: required(255),
  tagline: z.string().max(255),
  mission: z.string().max(16383),
  about: z.string().max(4194303),
  contact_email: z.union([z.literal(''), z.email().max(255)]),
  location: z.string().max(255),
  seo_description: z.string().max(300),
  social_links: z.array(
    z.object({
      platform: required(40),
      url: optionalUrl.refine((value) => value.length > 0, 'Required.'),
      sort_order: z.number().int(),
    }),
  ),
});
export type OrganizationFields = z.infer<typeof organizationFormSchema>;
export const organizationSchema = organizationFormSchema.extend({
  id: z.number().int().positive(),
  logo_media_id: z.number().int().positive().nullable(),
  logo: media.nullable(),
});
export type Organization = z.infer<typeof organizationSchema>;

export const groupSchema = z.enum(['core', 'volunteer', 'faculty', 'advisor', 'alumni']);
export const teamFormSchema = z.object({
  name: required(120),
  role: required(120),
  group: groupSchema,
  bio: z.string().max(16383),
  linkedin_url: optionalUrl,
  github_url: optionalUrl,
  website_url: optionalUrl,
  is_open_position: z.boolean(),
  is_visible: z.boolean(),
});
export type TeamFields = z.infer<typeof teamFormSchema>;
export const teamSchema = teamFormSchema.extend({
  id: z.number().int().positive(),
  linkedin_url: z.string().nullable(),
  github_url: z.string().nullable(),
  website_url: z.string().nullable(),
  photo_media_id: z.number().int().positive().nullable(),
  photo: media.nullable(),
  sort_order: z.number().int(),
});
export type TeamMember = z.infer<typeof teamSchema>;

export const programFormSchema = z.object({
  title: required(160),
  slug: z.string().max(160),
  level: required(60),
  status_label: required(60),
  status_tone: z.enum(['open', 'upcoming', 'closed']),
  summary: z.string().max(300),
  body: z.string().max(4194303),
  apply_url: optionalUrl,
});
export type ProgramFields = z.infer<typeof programFormSchema>;
export const programSchema = programFormSchema.extend({
  id: z.number().int().positive(),
  slug: z.string(),
  apply_url: z.string().nullable(),
  cover_media_id: z.number().int().positive().nullable(),
  cover: media.nullable(),
  sort_order: z.number().int(),
  status: z.enum(['draft', 'published']),
});
export type Program = z.infer<typeof programSchema>;
export type MediaSelection = z.infer<typeof media>;
