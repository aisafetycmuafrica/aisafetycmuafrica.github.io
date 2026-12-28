// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
/** Text to show for a failed query or mutation; empty when there is no error. */
export function errorMessage(error: unknown, fallback: string): string {
  if (!error) return '';
  return error instanceof Error ? error.message : fallback;
}
