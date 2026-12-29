// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form';
import { z } from 'zod';
import { ApiError } from '../api/client';

const detailsSchema = z.array(
  z.object({ loc: z.array(z.union([z.string(), z.number()])), msg: z.string() }),
);

export function mediaFieldError(error: unknown): string | undefined {
  return error instanceof ApiError && error.status === 422 && error.message === 'Media not found'
    ? error.message
    : undefined;
}

/** Place recognized API validation errors next to their form controls. */
export function applyApiFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: FieldPath<T>[],
) {
  if (!(error instanceof ApiError) || error.status !== 422) return;
  const parsed = detailsSchema.safeParse(error.details);
  if (!parsed.success) return;
  for (const detail of parsed.data) {
    if (detail.loc[0] !== 'body') continue;
    const path = detail.loc.slice(1).join('.');
    const field = fields.find(
      (candidate) => candidate === path || path.startsWith(`${candidate}.`),
    );
    if (field) setError(field, { type: 'server', message: detail.msg });
  }
}
