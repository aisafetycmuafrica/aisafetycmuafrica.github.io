// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { QueryClient } from '@tanstack/react-query';

/**
 * App-wide TanStack Query defaults. Failures surface immediately (no automatic
 * retry or focus refetch; screens offer their own retry), and requests are
 * attempted while offline so they fail visibly instead of pausing.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false, networkMode: 'always' },
      mutations: { networkMode: 'always' },
    },
  });
}
