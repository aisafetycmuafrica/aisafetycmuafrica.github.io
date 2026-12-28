// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { apiRequest } from './client';

/** Check the API and database connection, reporting failures to the caller. */
export async function checkHealth(signal: AbortSignal): Promise<void> {
  const data = await apiRequest('/health', { signal });
  if (
    typeof data !== 'object' ||
    data === null ||
    !('status' in data) ||
    data.status !== 'ok' ||
    !('db' in data) ||
    data.db !== 'ok'
  ) {
    throw new Error('unexpected health response');
  }
}
