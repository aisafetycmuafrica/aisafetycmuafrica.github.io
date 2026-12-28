// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkHealth } from './health';

describe('checkHealth', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('accepts a healthy API response', async () => {
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'ok', db: 'ok' }),
    });
    vi.stubGlobal('fetch', fetch);
    const signal = new AbortController().signal;
    await expect(checkHealth(signal)).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledWith(
      '/api/v1/health',
      expect.objectContaining({ signal, headers: expect.any(Headers) }),
    );
  });

  it('reports an unsuccessful HTTP response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    await expect(checkHealth(new AbortController().signal)).rejects.toThrow('server returned 503');
  });

  it.each([null, {}, { status: 'ok', db: 'down' }])(
    'rejects an invalid health response',
    async (data) => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => data }));
      await expect(checkHealth(new AbortController().signal)).rejects.toThrow(
        'unexpected health response',
      );
    },
  );
});
