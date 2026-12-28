// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import type { z } from 'zod';
import { useAuth } from './authContext';

type Page<T> = { items: T[]; page: number; limit: number; total: number };

/** Cache key prefix covering every page of one admin collection. */
export const adminListKey = (path: string) => ['admin', path] as const;

/** Reloads every page of one admin collection after it has been changed. */
export function useRefreshAdminList(path: string) {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    const queryKey = adminListKey(path);
    // Invalidating alone would reuse a first load still in flight, which predates the change.
    await queryClient.cancelQueries({ queryKey });
    await queryClient.invalidateQueries({ queryKey });
  }, [queryClient, path]);
}

/** One page of an admin collection, plus the page selection that drives it. */
export function useAdminList<T>(path: string, schema: z.ZodType<Page<T>>) {
  const { request } = useAuth();
  const [page, setPage] = useState(1);
  const query = useQuery({
    // Revisited pages show loading instead of rows that may be out of date.
    gcTime: 0,
    queryKey: [...adminListKey(path), page],
    queryFn: async ({ signal }) =>
      schema.parse(await request(`${path}?page=${page}&limit=20`, { signal })),
  });
  return { page, setPage, query };
}
