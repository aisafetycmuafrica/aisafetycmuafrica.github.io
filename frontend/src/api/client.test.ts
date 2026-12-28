// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest } from './client';

afterEach(() => vi.unstubAllGlobals());

describe('apiRequest', () => {
  it('sends JSON requests and returns the decoded response', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{"ok":true}', { status: 200 }));
    vi.stubGlobal('fetch', fetch);
    await expect(
      apiRequest('/items', { method: 'POST', body: '{"name":"example"}' }),
    ).resolves.toEqual({ ok: true });
    const [, options] = fetch.mock.calls[0];
    expect(options.headers.get('Content-Type')).toBe('application/json');
    expect(options.headers.get('Accept')).toBe('application/json');
  });

  it('accepts empty responses and leaves multipart content type to the browser', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    await expect(apiRequest('items', { method: 'POST', body: new FormData() })).resolves.toBeNull();
    expect(fetch.mock.calls[0][1].headers.has('Content-Type')).toBe(false);
  });

  it('exposes structured API errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ error: { code: 'not_found', message: 'Not found', details: null } }),
            { status: 404 },
          ),
        ),
    );
    await expect(apiRequest('missing')).rejects.toMatchObject({
      message: 'Not found',
      status: 404,
      code: 'not_found',
      details: null,
    });
  });

  it('reports unstructured and invalid JSON responses', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('{}', { status: 503 }))
      .mockResolvedValueOnce(new Response('not json', { status: 200 }));
    vi.stubGlobal('fetch', fetch);
    await expect(apiRequest('failed')).rejects.toMatchObject({
      message: 'server returned 503',
      status: 503,
    });
    await expect(apiRequest('invalid')).rejects.toBeInstanceOf(ApiError);
  });
});
