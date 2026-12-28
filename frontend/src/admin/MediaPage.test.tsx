// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from '../api/queryClient';
import { AdminApp } from './AdminApp';

const user = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  email: 'admin@example.test',
  full_name: 'Test Admin',
  role: 'admin',
  is_active: true,
};
const media = {
  id: 1,
  url: 'https://media.example.test/test.png',
  alt_text: 'Test image',
  content_type: 'image/png',
  size_bytes: 3,
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function renderMedia() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={['/admin/media']}>
        <Routes>
          <Route path="/admin/*" element={<AdminApp />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function backend(role: 'admin' | 'editor' = 'admin') {
  return vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost');
    const method = init?.method ?? 'GET';
    if (url.pathname === '/api/v1/auth/me') return json({ ...user, role });
    if (url.pathname === '/api/v1/admin/media/presign') {
      return json({ upload_url: 'https://upload.example.test/object', key: 'test-key' });
    }
    if (url.hostname === 'upload.example.test') return new Response(null, { status: 200 });
    if (url.pathname === '/api/v1/admin/media' && method === 'POST') return json(media, 201);
    if (url.pathname === '/api/v1/admin/media') {
      return json({ items: [media], page: 1, limit: 20, total: 1 });
    }
    if (url.pathname === '/api/v1/admin/media/1' && method === 'DELETE') {
      return json({ error: { code: 'conflict', message: 'Media is still referenced' } }, 409);
    }
    if (url.pathname === '/api/v1/admin/media/1' && method === 'PATCH') return json(media);
    return json({ error: { message: 'Not found' } }, 404);
  });
}

beforeEach(() => {
  sessionStorage.setItem('asica:access-token', 'test-token');
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => 'blob:test'),
  });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute('open', '');
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.removeAttribute('open');
    },
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  sessionStorage.clear();
});

describe('media administration', () => {
  it('uploads to staging without an API token and registers the image', async () => {
    const fetch = backend();
    vi.stubGlobal('fetch', fetch);
    renderMedia();
    await screen.findByRole('heading', { name: 'Media library' });
    fireEvent.change(screen.getByLabelText('Image'), {
      target: { files: [new File(['abc'], 'test.png', { type: 'image/png' })] },
    });
    fireEvent.change(screen.getByLabelText('Alt text', { selector: '#image-upload-alt' }), {
      target: { value: 'Test image' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Upload image' }));
    expect(await screen.findByText('Image uploaded.', { exact: false })).toBeTruthy();
    const uploadCall = fetch.mock.calls.find(([url]) => String(url).startsWith('https://upload.'));
    expect(uploadCall?.[1]?.method).toBe('PUT');
    expect(new Headers(uploadCall?.[1]?.headers).has('Authorization')).toBe(false);
    expect(
      fetch.mock.calls.some(
        ([url, init]) => String(url).endsWith('/admin/media') && init?.method === 'POST',
      ),
    ).toBe(true);
    await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test'));
  });

  it('validates uploads and surfaces referenced-image conflicts in the dialog', async () => {
    vi.stubGlobal('fetch', backend());
    renderMedia();
    await screen.findByRole('heading', { name: 'Media library' });
    fireEvent.click(screen.getByRole('button', { name: 'Upload image' }));
    expect(screen.getByRole('alert').textContent).toContain('Choose a JPEG');
    fireEvent.change(screen.getByLabelText('Image'), {
      target: { files: [new File(['abc'], 'test.png', { type: 'image/png' })] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Upload image' }));
    expect(screen.getByRole('alert').textContent).toContain('Provide alt text');
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    expect((await within(dialog).findByRole('alert')).textContent).toBe(
      'Media is still referenced',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  });

  it('does not register an image when the staging upload fails', async () => {
    const respond = backend();
    const fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      if (String(input).startsWith('https://upload.')) return new Response(null, { status: 403 });
      return respond(input, init);
    });
    vi.stubGlobal('fetch', fetch);
    renderMedia();
    await screen.findByRole('heading', { name: 'Media library' });
    fireEvent.change(screen.getByLabelText('Image'), {
      target: { files: [new File(['abc'], 'test.png', { type: 'image/png' })] },
    });
    fireEvent.change(screen.getByLabelText('Alt text', { selector: '#image-upload-alt' }), {
      target: { value: 'Test image' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Upload image' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Image upload failed (403).');
    expect(
      fetch.mock.calls.some(
        ([url, init]) => String(url).endsWith('/admin/media') && init?.method === 'POST',
      ),
    ).toBe(false);
  });

  it('allows editors to update alt text but not delete images', async () => {
    const fetch = backend('editor');
    vi.stubGlobal('fetch', fetch);
    renderMedia();
    await screen.findByRole('img', { name: 'Test image' });
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
    fireEvent.change(screen.getByLabelText('Alt text', { selector: '#alt-1' }), {
      target: { value: 'Updated description' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Alt text updated.', { exact: false })).toBeTruthy();
    expect(
      fetch.mock.calls.some(
        ([url, init]) => String(url).endsWith('/admin/media/1') && init?.method === 'PATCH',
      ),
    ).toBe(true);
  });
});
