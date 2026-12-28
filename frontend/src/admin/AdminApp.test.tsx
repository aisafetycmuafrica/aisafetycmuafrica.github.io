// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from '../api/queryClient';
import { AdminApp } from './AdminApp';

const admin = {
  id: '3f1b6c1e-9a4d-4c59-8d2a-6a1f0b7e2c11',
  email: 'admin@example.com',
  full_name: 'Ada Admin',
  role: 'admin',
  is_active: true,
};
const editor = {
  ...admin,
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  email: 'editor@example.com',
  full_name: 'Ed Editor',
  role: 'editor',
};

const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const failure = (status: number, message: string) => json({ error: { message } }, status);
const userPage = (items: unknown[], page = 1, total = items.length) =>
  json({ items, page, limit: 20, total });

function renderAdmin(path: string) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/admin/*" element={<AdminApp />} />
          <Route path="/" element={<Link to="/admin">Back to admin</Link>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

describe('AdminApp session', () => {
  it('restores a stored session', async () => {
    sessionStorage.setItem('asica:access-token', 'token');
    fetchMock.mockResolvedValue(json(admin));
    renderAdmin('/admin');
    expect(await screen.findByText('Ada Admin (admin)')).toBeTruthy();
  });

  it('retries a failed restore', async () => {
    sessionStorage.setItem('asica:access-token', 'token');
    fetchMock.mockResolvedValueOnce(failure(503, 'Service unavailable'));
    fetchMock.mockResolvedValueOnce(json(admin));
    renderAdmin('/admin');
    expect((await screen.findByRole('alert')).textContent).toBe('Service unavailable');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Ada Admin (admin)')).toBeTruthy();
  });

  it('logs out when the stored token is rejected', async () => {
    sessionStorage.setItem('asica:access-token', 'expired');
    fetchMock.mockResolvedValue(failure(401, 'Token expired'));
    renderAdmin('/admin');
    expect(await screen.findByRole('heading', { name: 'Admin sign in' })).toBeTruthy();
    expect(sessionStorage.getItem('asica:access-token')).toBeNull();
  });

  it('signs out and clears the stored token', async () => {
    sessionStorage.setItem('asica:access-token', 'token');
    fetchMock.mockResolvedValue(json(admin));
    renderAdmin('/admin');
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('heading', { name: 'Admin sign in' })).toBeTruthy();
    expect(sessionStorage.getItem('asica:access-token')).toBeNull();
  });

  it('shows a sign-in failure, then signs in without refetching the user', async () => {
    fetchMock.mockResolvedValueOnce(failure(401, 'Invalid credentials'));
    fetchMock.mockResolvedValueOnce(
      json({ access_token: 'token', token_type: 'bearer', expires_in: 3600, user: admin }),
    );
    renderAdmin('/admin/login');
    type('Email', admin.email);
    type('Password', 'correct horse battery');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Invalid credentials');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Ada Admin (admin)')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('AdminApp re-entry', () => {
  it('does not render a cached session while rechecking on re-entry', async () => {
    sessionStorage.setItem('asica:access-token', 'token');
    let rejectRecheck: (response: Response) => void = () => {
      throw new Error('Session recheck was not requested.');
    };
    fetchMock.mockResolvedValueOnce(json(admin));
    fetchMock.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        rejectRecheck = resolve;
      }),
    );
    renderAdmin('/admin');
    fireEvent.click(await screen.findByRole('link', { name: 'View website' }));
    fireEvent.click(screen.getByRole('link', { name: 'Back to admin' }));
    expect(screen.getByText('Checking your session...')).toBeTruthy();
    expect(screen.queryByText('Ada Admin (admin)')).toBeNull();
    rejectRecheck(failure(503, 'Service unavailable'));
    expect(await screen.findByRole('heading', { name: 'Unable to restore session' })).toBeTruthy();
  });

  it('rechecks the session when returning to the admin area', async () => {
    sessionStorage.setItem('asica:access-token', 'token');
    fetchMock.mockResolvedValueOnce(json(admin));
    fetchMock.mockResolvedValueOnce(failure(401, 'Account deactivated'));
    renderAdmin('/admin');
    fireEvent.click(await screen.findByRole('link', { name: 'View website' }));
    fireEvent.click(screen.getByRole('link', { name: 'Back to admin' }));
    expect(await screen.findByRole('heading', { name: 'Admin sign in' })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('AdminApp lists', () => {
  beforeEach(() => sessionStorage.setItem('asica:access-token', 'token'));

  it('loads each page and reports a load failure with retry', async () => {
    fetchMock.mockResolvedValueOnce(json(admin));
    fetchMock.mockResolvedValueOnce(userPage([admin], 1, 21));
    fetchMock.mockResolvedValueOnce(failure(500, 'Database down'));
    fetchMock.mockResolvedValueOnce(userPage([editor], 2, 21));
    renderAdmin('/admin/users');
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    expect(screen.getByText('Loading users...')).toBeTruthy();
    expect(await screen.findByText(/Database down/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(editor.email)).toBeTruthy();
  });

  it('logs out when an authenticated list request returns 401', async () => {
    fetchMock.mockResolvedValueOnce(json(admin));
    fetchMock.mockResolvedValueOnce(failure(401, 'Token expired'));
    renderAdmin('/admin/users');
    expect(await screen.findByRole('heading', { name: 'Admin sign in' })).toBeTruthy();
    expect(sessionStorage.getItem('asica:access-token')).toBeNull();
  });

  it('hides user administration from editors and denies its direct route', async () => {
    fetchMock.mockResolvedValue(json(editor));
    renderAdmin('/admin/users');
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Users' })).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('edits and deactivates another user by public ID', async () => {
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
    const updated = { ...editor, full_name: 'Updated Editor' };
    fetchMock.mockResolvedValueOnce(json(admin));
    fetchMock.mockResolvedValueOnce(userPage([admin, editor]));
    fetchMock.mockResolvedValueOnce(json(updated));
    fetchMock.mockResolvedValueOnce(userPage([admin, updated]));
    fetchMock.mockResolvedValueOnce(json({ ...updated, is_active: false }));
    fetchMock.mockResolvedValueOnce(userPage([admin, { ...updated, is_active: false }]));
    renderAdmin('/admin/users');
    const row = (await screen.findByText(editor.email)).closest('tr');
    if (!row) throw new Error('User row missing');
    fireEvent.change(within(row).getByLabelText('Name'), { target: { value: updated.full_name } });
    fireEvent.click(within(row).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('User updated.', { exact: false })).toBeTruthy();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4));
    const updatedRow = (await screen.findByDisplayValue(updated.full_name)).closest('tr');
    if (!updatedRow) throw new Error('Updated user row missing');
    fireEvent.click(within(updatedRow).getByRole('button', { name: 'Deactivate' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText('User deactivated.', { exact: false })).toBeTruthy();
    expect(
      fetchMock.mock.calls.filter(
        ([url, init]) => url.endsWith(`/admin/users/${editor.id}`) && init.method === 'PATCH',
      ),
    ).toHaveLength(2);
  });

  it('refreshes the list after creating a user', async () => {
    fetchMock.mockResolvedValueOnce(json(admin));
    fetchMock.mockResolvedValueOnce(userPage([admin]));
    fetchMock.mockResolvedValueOnce(json(editor, 201));
    fetchMock.mockResolvedValueOnce(userPage([admin, editor]));
    renderAdmin('/admin/users');
    await screen.findByText(admin.email);
    type('Full name', editor.full_name);
    type('Email', editor.email);
    type('Initial password', 'correct horse battery');
    fireEvent.click(screen.getByRole('button', { name: 'Create user' }));
    expect(await screen.findByText(editor.email)).toBeTruthy();
    expect(screen.getByText('User created.', { exact: false })).toBeTruthy();
  });

  it('reloads a still-pending list after creating a user', async () => {
    fetchMock.mockResolvedValueOnce(json(admin));
    fetchMock.mockReturnValueOnce(new Promise<Response>(() => {}));
    fetchMock.mockResolvedValueOnce(json(editor, 201));
    fetchMock.mockResolvedValueOnce(userPage([admin, editor]));
    renderAdmin('/admin/users');
    await screen.findByText('Loading users...');
    type('Full name', editor.full_name);
    type('Email', editor.email);
    type('Initial password', 'correct horse battery');
    fireEvent.click(screen.getByRole('button', { name: 'Create user' }));
    expect(await screen.findByText(editor.email)).toBeTruthy();
  });

  it('shows loading rather than old rows when revisiting a page', async () => {
    fetchMock.mockResolvedValueOnce(json(admin));
    fetchMock.mockResolvedValueOnce(userPage([admin], 1, 21));
    fetchMock.mockResolvedValueOnce(userPage([editor], 2, 21));
    fetchMock.mockResolvedValueOnce(userPage([admin], 1, 21));
    renderAdmin('/admin/users');
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    await screen.findByText(editor.email);
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(screen.getByText('Loading users...')).toBeTruthy();
    expect(await screen.findByText(admin.email)).toBeTruthy();
  });
});
