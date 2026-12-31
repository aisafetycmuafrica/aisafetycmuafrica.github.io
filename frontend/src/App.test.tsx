// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App';
import { createQueryClient } from './api/queryClient';

const profile = {
  id: 1,
  name: 'ASICA',
  full_name: 'AI Safety Initiative',
  tagline: 'A safer future',
  mission: 'Our **mission**.',
  about: 'Our **story**.',
  contact_email: 'hello@example.com',
  location: '',
  seo_description: 'Safety at CMU Africa',
  logo_media_id: null,
  logo: null,
  social_links: [{ platform: 'Website', url: 'https://example.org', sort_order: 0 }],
};
const program = {
  id: 1,
  title: 'Safety course',
  slug: 'safety-course',
  level: 'Fundamentals',
  status_label: 'Open now',
  status_tone: 'open',
  summary: 'Learn safety.',
  body: '## Curriculum\n\nLearn **together**.',
  apply_url: 'https://example.org/apply',
  cover_media_id: null,
  cover: null,
  sort_order: 0,
  status: 'published',
};
const team = {
  core: [
    {
      id: 1,
      name: 'Ada',
      role: 'Lead',
      group: 'core',
      bio: 'Researcher.',
      linkedin_url: null,
      github_url: 'https://example.org/ada',
      website_url: null,
      is_open_position: false,
      is_visible: true,
      photo_media_id: null,
      photo: null,
      sort_order: 0,
    },
  ],
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const page = (items: unknown[], number = 1, total = items.length) =>
  json({ items, page: number, limit: 100, total });
const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();

function renderPage(path = '/') {
  return render(
    <HelmetProvider>
      <QueryClientProvider client={createQueryClient()}>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockImplementation(async (url) => {
    if (url.endsWith('/organization')) return json(profile);
    if (url.endsWith('/team')) return json(team);
    if (url.includes('/programs?')) return page([program]);
    if (url.endsWith('/programs/safety-course')) return json(program);
    return json({ error: { message: 'Not found' } }, 404);
  });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it('renders home data, program navigation and organization contact links', async () => {
  renderPage();
  expect(screen.getAllByRole('status').length).toBeGreaterThan(0);
  expect(await screen.findByRole('heading', { name: 'A safer future' })).toBeTruthy();
  expect(await screen.findByText('Safety course', { selector: 'h3' })).toBeTruthy();
  expect(screen.getByText('mission').tagName).toBe('STRONG');
  const nav = screen.getByRole('navigation', { name: 'Primary' });
  expect(
    within(nav)
      .getByRole('link', { name: /Safety course/, hidden: true })
      .getAttribute('href'),
  ).toBe('/programs/safety-course');
  expect(screen.getByRole('link', { name: 'Email us' }).getAttribute('href')).toBe(
    'mailto:hello@example.com',
  );
  expect(screen.getByRole('link', { name: 'Website' }).getAttribute('href')).toBe(
    'https://example.org',
  );
  await waitFor(() => expect(document.title).toBe('ASICA'));
  await waitFor(() =>
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
      'Safety at CMU Africa',
    ),
  );
});

it('loads all program pages for the navigation and home cards', async () => {
  fetchMock.mockImplementation(async (url) => {
    if (url.endsWith('/organization')) return json(profile);
    if (url.includes('page=1')) return page([program], 1, 2);
    if (url.includes('page=2'))
      return page([{ ...program, id: 2, slug: 'next', title: 'Next course' }], 2, 2);
    return json(team);
  });
  renderPage();
  expect(await screen.findByRole('heading', { name: 'Next course' })).toBeTruthy();
  expect(fetchMock.mock.calls.some(([url]) => url.includes('page=2'))).toBe(true);
});

it('renders about content and grouped team details', async () => {
  renderPage('/about');
  expect(await screen.findByRole('heading', { name: 'Core team' })).toBeTruthy();
  expect(screen.getByText('story').tagName).toBe('STRONG');
  expect(screen.getByRole('heading', { name: 'Ada' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Ada: GitHub' }).getAttribute('href')).toBe(
    'https://example.org/ada',
  );
  await waitFor(() => expect(document.title).toBe('About | ASICA'));
});

it('shows an empty team state', async () => {
  fetchMock.mockImplementation(async (url) =>
    url.endsWith('/team') ? json({}) : url.endsWith('/organization') ? json(profile) : page([]),
  );
  renderPage('/team');
  expect(await screen.findByText('Team information is coming soon.')).toBeTruthy();
  await waitFor(() => expect(document.title).toBe('Team | ASICA'));
});

it('shows a friendly team-loading error and retries the request', async () => {
  let fail = true;
  fetchMock.mockImplementation(async (url) => {
    if (url.endsWith('/team') && fail) {
      fail = false;
      return json({ error: { message: 'Unavailable' } }, 503);
    }
    if (url.endsWith('/team')) return json(team);
    if (url.endsWith('/organization')) return json(profile);
    return page([program]);
  });
  renderPage('/team');
  expect(await screen.findByText(/couldn.t load this content/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('heading', { name: 'Ada' })).toBeTruthy();
});

it('renders program detail and its metadata', async () => {
  renderPage('/programs/safety-course');
  expect(await screen.findByRole('heading', { name: 'Safety course', level: 1 })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Curriculum' })).toBeTruthy();
  expect(screen.getByRole('link', { name: /Apply now/ }).getAttribute('href')).toBe(
    program.apply_url,
  );
  await waitFor(() => expect(document.title).toBe('Safety course | ASICA'));
  expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
    'Learn safety.',
  );
});

it('distinguishes an unknown program from a service error', async () => {
  renderPage('/programs/missing');
  expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeTruthy();
  await waitFor(() => expect(document.title).toBe('Page not found | ASICA'));
});

it('offers retry for failed content rather than showing a 404', async () => {
  let fails = true;
  fetchMock.mockImplementation(async (url) => {
    if (url.endsWith('/organization')) return json(profile);
    if (url.includes('/programs?')) return page([]);
    if (fails) {
      fails = false;
      return json({ error: { message: 'Unavailable' } }, 503);
    }
    return json(program);
  });
  renderPage('/programs/safety-course');
  expect(await screen.findByRole('alert')).toHaveProperty(
    'textContent',
    expect.stringContaining("couldn't load"),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('heading', { name: 'Safety course', level: 1 })).toBeTruthy();
});

it('opens and closes the mobile menu after navigation', async () => {
  renderPage();
  const button = screen.getByRole('button', { name: 'Open menu' });
  fireEvent.click(button);
  expect(button.getAttribute('aria-expanded')).toBe('true');
  const menu = screen.getByRole('navigation', { name: 'Mobile' });
  fireEvent.click(within(menu).getByRole('link', { name: 'Team' }));
  expect(button.getAttribute('aria-expanded')).toBe('false');
  expect(await screen.findByRole('heading', { name: 'Who runs ASICA' })).toBeTruthy();
});

it('closes the desktop program menu when clicking elsewhere', () => {
  renderPage();
  const dropdown = within(screen.getByRole('navigation', { name: 'Primary' }))
    .getByText('Programs')
    .closest('details');
  dropdown?.setAttribute('open', '');
  fireEvent.click(document.body);
  expect(dropdown?.hasAttribute('open')).toBe(false);
});

it('renders the unknown-route page', async () => {
  renderPage('/missing');
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeTruthy();
  await waitFor(() => expect(document.title).toBe('Page not found | ASICA'));
});

it.each([
  ['/get-involved', 'Get involved'],
  ['/events', 'Events'],
  ['/events/example', 'Event'],
  ['/blog', 'Blog'],
  ['/blog/example', 'Blog post'],
  ['/projects', 'Projects'],
  ['/projects/example', 'Project'],
  ['/contact', 'Contact'],
])('preserves the %s placeholder', async (path, title) => {
  renderPage(path);
  expect(screen.getByRole('heading', { name: title, level: 1 })).toBeTruthy();
  await waitFor(() => expect(document.title).toContain(title));
});

it('scrolls to the home programs section from a program detail', async () => {
  const original = Element.prototype.scrollIntoView;
  const scrollIntoView = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView;
  try {
    renderPage('/programs/safety-course');
    await screen.findByRole('heading', { name: 'Safety course', level: 1 });
    fireEvent.click(screen.getByRole('link', { name: 'Programs' }));
    await screen.findByRole('heading', { name: 'Find your track' });
    expect(scrollIntoView).toHaveBeenCalled();
  } finally {
    Element.prototype.scrollIntoView = original;
  }
});

it('shows the scroll button after scrolling and returns to the top', () => {
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  renderPage();
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 500 });
  fireEvent.scroll(window);
  const button = screen.getByRole('button', { name: 'Scroll to top' });
  expect(button.className).toContain('is-visible');
  fireEvent.click(button);
  expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
  scrollTo.mockRestore();
});
