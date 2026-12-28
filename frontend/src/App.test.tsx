// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render as baseRender,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from './api/queryClient';
import App from './App';
import { checkHealth } from './api/health';

vi.mock('./api/health', () => ({ checkHealth: vi.fn() }));
const mockHealth = vi.mocked(checkHealth);

function render(ui: ReactElement) {
  return baseRender(<QueryClientProvider client={createQueryClient()}>{ui}</QueryClientProvider>);
}

beforeEach(() => mockHealth.mockResolvedValue(undefined));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('App', () => {
  it('shows a successful API connection', async () => {
    mockHealth.mockResolvedValue(undefined);
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByRole('status').textContent).toBe('Checking API connection...');
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe('API and database are connected.');
    });
  });

  it('shows API errors', async () => {
    mockHealth.mockRejectedValue(new Error('server returned 503'));
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe(
        'API connection failed: server returned 503',
      );
    });
  });

  it('renders the not found page for an unknown route', () => {
    mockHealth.mockResolvedValue(undefined);
    render(
      <MemoryRouter initialEntries={['/missing']}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeTruthy();
  });

  it.each([
    ['/about', 'About'],
    ['/team', 'Team'],
    ['/get-involved', 'Get involved'],
    ['/programs/seminar', 'Program'],
    ['/events', 'Events'],
    ['/events/example', 'Event'],
    ['/blog', 'Blog'],
    ['/blog/anything', 'Blog post'],
    ['/projects', 'Projects'],
    ['/projects/example', 'Project'],
    ['/contact', 'Contact'],
  ])('renders the %s placeholder', (path, title) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: title, level: 1 })).toBeTruthy();
  });

  it('opens the mobile menu and closes it after navigating', () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    const button = screen.getByRole('button', { name: 'Open menu' });
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    const menu = screen.getByRole('navigation', { name: 'Mobile' });
    fireEvent.click(within(menu).getByRole('link', { name: 'About' }));
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole('heading', { name: 'About', level: 1 })).toBeTruthy();
  });

  it('closes the desktop program menu when clicking elsewhere', () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    const dropdown = within(nav).getByText('Programs').closest('details');
    expect(dropdown).not.toBeNull();
    dropdown?.setAttribute('open', '');
    fireEvent.click(document.body);
    expect(dropdown?.hasAttribute('open')).toBe(false);
  });

  it('shows the scroll button after scrolling and returns to the top', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 500 });
    fireEvent.scroll(window);
    const button = screen.getByRole('button', { name: 'Scroll to top' });
    expect(button.className).toContain('is-visible');
    fireEvent.click(button);
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
    scrollTo.mockRestore();
  });
});
