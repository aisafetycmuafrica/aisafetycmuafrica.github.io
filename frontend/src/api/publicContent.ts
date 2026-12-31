// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { organizationSchema, programSchema, teamSchema } from '../admin/organizationSchemas';
import { pageSchema } from '../admin/schemas';
import { apiRequest } from './client';

const programsPageSchema = pageSchema(programSchema);
const teamGroupsSchema = z.record(z.string(), z.array(teamSchema));

export function useOrganization() {
  return useQuery({
    queryKey: ['public', 'organization'],
    queryFn: async ({ signal }) =>
      organizationSchema.parse(await apiRequest('/organization', { signal })),
  });
}

export function usePrograms() {
  return useQuery({
    queryKey: ['public', 'programs'],
    queryFn: async ({ signal }) => {
      const programs: z.infer<typeof programSchema>[] = [];
      for (let page = 1; ; page++) {
        const result = programsPageSchema.parse(
          await apiRequest(`/programs?page=${page}&limit=100`, { signal }),
        );
        programs.push(...result.items);
        if (programs.length >= result.total) return programs;
        if (!result.items.length) throw new Error('Programs changed while loading. Please retry.');
      }
    },
  });
}

export function useTeam() {
  return useQuery({
    queryKey: ['public', 'team'],
    queryFn: async ({ signal }) => teamGroupsSchema.parse(await apiRequest('/team', { signal })),
  });
}

export function useProgram(slug: string) {
  return useQuery({
    queryKey: ['public', 'program', slug],
    queryFn: async ({ signal }) =>
      programSchema.parse(await apiRequest(`/programs/${encodeURIComponent(slug)}`, { signal })),
  });
}
