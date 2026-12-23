// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
const apiUrl = import.meta.env.VITE_API_URL || '/api/v1';

/** Check the API and database connection, reporting failures to the caller. */
export async function checkHealth(signal: AbortSignal): Promise<void> {
  const response = await fetch(`${apiUrl}/health`, { signal });
  if (!response.ok) {
    throw new Error(`server returned ${response.status}`);
  }
  const data: unknown = await response.json();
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
