// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createQueryClient } from '../api/queryClient';
import { AdminApp } from './AdminApp';

const user = {
  id: '3f1b6c1e-9a4d-4c59-8d2a-6a1f0b7e2c11',
  email: 'admin@example.com',
  full_name: 'Admin',
  role: 'admin',
  is_active: true,
};
const profile = {
  id: 1,
  name: 'ASICA',
  full_name: 'AI Safety',
  tagline: '',
  mission: '',
  about: '',
  contact_email: '',
  location: '',
  seo_description: '',
  logo_media_id: null,
  logo: null,
  social_links: [{ platform: 'Website', url: 'https://example.com', sort_order: 20 }],
};
const member = (id: number, name: string, group = 'core') => ({
  id,
  name,
  role: 'Lead',
  group,
  bio: '',
  linkedin_url: null,
  github_url: null,
  website_url: null,
  is_open_position: false,
  is_visible: true,
  photo_media_id: null,
  photo: null,
  sort_order: 0,
});
const program = {
  id: 1,
  title: 'Course',
  slug: 'course',
  level: 'Intro',
  status_label: 'Open',
  status_tone: 'open',
  summary: '',
  body: '',
  apply_url: null,
  cover_media_id: null,
  cover: null,
  sort_order: 0,
  status: 'draft',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const page = (items: unknown[], pageNumber = 1, limit = 20, total = items.length) =>
  json({ items, page: pageNumber, limit, total });
const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();

function renderPage(path: string) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/admin/*" element={<AdminApp />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function change(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

beforeEach(() => {
  sessionStorage.setItem('asica:access-token', 'token');
  vi.stubGlobal('fetch', fetchMock);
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
  sessionStorage.clear();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it('edits the profile, maps nested 422 errors and preserves displayed social order', async () => {
  fetchMock.mockResolvedValueOnce(json(user)).mockResolvedValueOnce(json(profile));
  fetchMock.mockResolvedValueOnce(
    json(
      {
        error: {
          message: 'Validation error',
          details: [
            { loc: ['body', 'social_links', 1, 'url', 'str'], msg: 'Invalid link from API' },
          ],
        },
      },
      422,
    ),
  );
  fetchMock.mockImplementationOnce(async (_url, init) =>
    json({ ...profile, ...JSON.parse(String(init.body)), logo: null }),
  );
  renderPage('/admin/organization');
  await screen.findByDisplayValue('ASICA');
  fireEvent.click(screen.getByRole('button', { name: 'Add social link' }));
  const second = screen.getByRole('group', { name: 'Social link 2' });
  fireEvent.change(within(second).getByLabelText('Platform'), { target: { value: 'Other' } });
  fireEvent.change(within(second).getByLabelText('URL'), {
    target: { value: 'https://example.org' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Upload logo' }));
  expect(
    (screen.getByRole('button', { name: 'Save organization' }) as HTMLButtonElement).disabled,
  ).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Close upload' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save organization' }));
  expect(await within(second).findByText('Invalid link from API')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Save organization' }));
  expect(await screen.findByText('Organization updated.', { exact: false })).toBeTruthy();
  const body = JSON.parse(String(fetchMock.mock.calls[3][1].body));
  expect(body.social_links.map((link: { sort_order: number }) => link.sort_order)).toEqual([0, 1]);
});

it('loads every team page and persists filtered reorder, visibility and deletion', async () => {
  let members = [
    ...Array.from({ length: 100 }, (_, i) =>
      member(i + 1, `Member ${i + 1}`, i === 0 ? 'core' : 'faculty'),
    ),
    member(101, 'Last', 'core'),
  ];
  fetchMock.mockImplementation(async (url, init) => {
    if (url.endsWith('/auth/me')) return json(user);
    if (url.includes('/admin/team/reorder')) {
      const orders = JSON.parse(String(init.body)) as { id: number; sort_order: number }[];
      members = members
        .map((item) => ({
          ...item,
          sort_order: orders.find((order) => order.id === item.id)!.sort_order,
        }))
        .sort((a, b) => a.sort_order - b.sort_order);
      return new Response(null, { status: 204 });
    }
    if (init.method === 'PATCH') {
      members = members.map((item) => (item.id === 101 ? { ...item, is_visible: false } : item));
      return json(members.find((item) => item.id === 101));
    }
    if (init.method === 'DELETE') {
      members = members.filter((item) => item.id !== 101);
      return new Response(null, { status: 204 });
    }
    const pageNumber = Number(new URL(url, 'http://localhost').searchParams.get('page'));
    return page(
      members.slice((pageNumber - 1) * 100, pageNumber * 100),
      pageNumber,
      100,
      members.length,
    );
  });
  const rendered = renderPage('/admin/team');
  await screen.findByText('Last');
  change('Filter by group', 'core');
  fireEvent.click(screen.getByRole('button', { name: 'Move Last up' }));
  await waitFor(() => expect(members[0].name).toBe('Last'));
  await waitFor(() => expect(screen.getAllByRole('row')[1].textContent).toContain('Last'));
  rendered.unmount();
  renderPage('/admin/team');
  await screen.findByText('Last');
  expect(screen.getAllByRole('row')[1].textContent).toContain('Last');
  change('Filter by group', 'core');
  fireEvent.click(screen.getByRole('button', { name: 'Hide Last' }));
  await screen.findByRole('button', { name: 'Show Last' });
  fireEvent.click(screen.getByRole('button', { name: 'Delete Last' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(screen.queryByText('Last')).toBeNull());
});

it('creates and edits a team member with an uploaded photo', async () => {
  const image = {
    id: 8,
    url: 'https://media.example.test/photo.png',
    alt_text: 'Portrait',
    content_type: 'image/png',
    size_bytes: 3,
  };
  let saved: ReturnType<typeof member> | null = null;
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => 'blob:test'),
  });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  fetchMock.mockImplementation(async (url, init) => {
    if (url.endsWith('/auth/me')) return json(user);
    if (url.endsWith('/admin/media/presign'))
      return json({ upload_url: 'https://upload.example.test/object', key: 'photo' });
    if (url.startsWith('https://upload.example.test')) return new Response(null, { status: 200 });
    if (url.endsWith('/admin/media')) return json(image);
    if (init.method === 'POST' || init.method === 'PATCH') {
      saved = { ...member(1, 'Alex'), ...JSON.parse(String(init.body)), photo: image };
      return json(saved);
    }
    return page(saved ? [saved] : [], 1, 100);
  });
  renderPage('/admin/team');
  await screen.findByText('No team members found.');
  fireEvent.click(screen.getByRole('button', { name: 'Create team member' }));
  change('Name', 'Alex');
  change('Role', 'Lead');
  fireEvent.click(screen.getByRole('button', { name: 'Upload photo' }));
  fireEvent.change(screen.getByLabelText('Image'), {
    target: { files: [new File(['abc'], 'photo.png', { type: 'image/png' })] },
  });
  change('Alt text', 'Portrait');
  fireEvent.click(screen.getByRole('button', { name: 'Upload image' }));
  await screen.findByRole('img', { name: 'Portrait' });
  fireEvent.click(screen.getByRole('button', { name: 'Save team member' }));
  await screen.findByRole('button', { name: 'Edit Alex' });
  const create = fetchMock.mock.calls.find(
    ([url, init]) => url.endsWith('/admin/team') && init.method === 'POST',
  );
  expect(JSON.parse(String(create?.[1].body)).photo_media_id).toBe(8);
  fireEvent.click(screen.getByRole('button', { name: 'Edit Alex' }));
  change('Role', 'Researcher');
  fireEvent.click(screen.getByRole('button', { name: 'Remove photo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save team member' }));
  await waitFor(() => {
    const edit = fetchMock.mock.calls.find(
      ([url, init]) => url.endsWith('/admin/team/1') && init.method === 'PATCH',
    );
    expect(JSON.parse(String(edit?.[1].body))).toMatchObject({
      role: 'Researcher',
      photo_media_id: null,
    });
  });
});

it('shows reorder failures without changing the displayed order', async () => {
  fetchMock.mockImplementation(async (url) => {
    if (url.endsWith('/auth/me')) return json(user);
    if (url.endsWith('/admin/team/reorder'))
      return json({ error: { message: 'Reorder failed' } }, 500);
    return page([member(1, 'First'), member(2, 'Second')], 1, 100);
  });
  renderPage('/admin/team');
  fireEvent.click(await screen.findByRole('button', { name: 'Move Second up' }));
  expect(await screen.findByText('Reorder failed')).toBeTruthy();
  expect(screen.getAllByRole('row')[1].textContent).toContain('First');
});

it('creates and edits programs, shows API field errors, publishes and deletes', async () => {
  let saved: typeof program | null = null;
  let fail = true;
  fetchMock.mockImplementation(async (url, init) => {
    if (url.endsWith('/auth/me')) return json(user);
    if (url.includes('/publish')) {
      saved = { ...program, status: 'published' };
      return json(saved);
    }
    if (init.method === 'DELETE') {
      saved = null;
      return new Response(null, { status: 204 });
    }
    if (init.method === 'POST' || init.method === 'PATCH') {
      if (fail) {
        fail = false;
        return json(
          {
            error: {
              message: 'Validation error',
              details: [{ loc: ['body', 'title'], msg: 'Rejected title' }],
            },
          },
          422,
        );
      }
      saved = { ...program, ...JSON.parse(String(init.body)) };
      return json(saved);
    }
    return page(saved ? [saved] : []);
  });
  renderPage('/admin/programs');
  await screen.findByText('No records found.');
  fireEvent.click(screen.getByRole('button', { name: 'Create program' }));
  change('Title', 'Course');
  change('Level', 'Intro');
  change('Status label', 'Open');
  fireEvent.click(screen.getByRole('button', { name: 'Save program' }));
  expect(await screen.findByText('Rejected title')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Save program' }));
  await screen.findByRole('button', { name: 'Edit Course' });
  fireEvent.click(screen.getByRole('button', { name: 'Edit Course' }));
  change('Slug', '');
  fireEvent.click(screen.getByRole('button', { name: 'Save program' }));
  expect(await screen.findByText('Enter a slug.')).toBeTruthy();
  change('Slug', 'course');
  fireEvent.click(screen.getByRole('button', { name: 'Save program' }));
  await screen.findByRole('button', { name: 'Publish Course' });
  fireEvent.click(screen.getByRole('button', { name: 'Publish Course' }));
  await screen.findByRole('button', { name: 'Unpublish Course' });
  fireEvent.click(screen.getByRole('button', { name: 'Delete Course' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  await screen.findByText('No records found.');
});

it('denies editors access to organization and hides deletion', async () => {
  fetchMock.mockImplementation(async (url) =>
    url.endsWith('/auth/me') ? json({ ...user, role: 'editor' }) : page([program]),
  );
  const rendered = renderPage('/admin/organization');
  expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Organization' })).toBeNull();
  rendered.unmount();
  renderPage('/admin/programs');
  await screen.findByRole('button', { name: 'Edit Course' });
  expect(screen.queryByRole('button', { name: 'Delete Course' })).toBeNull();
});
