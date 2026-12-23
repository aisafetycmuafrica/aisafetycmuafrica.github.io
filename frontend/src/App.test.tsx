// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { checkHealth } from './api/health';

vi.mock('./api/health', () => ({ checkHealth: vi.fn() }));
const mockHealth = vi.mocked(checkHealth);

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('App', () => {
  it('shows a successful API connection', async () => {
    mockHealth.mockResolvedValue(undefined);
    render(<MemoryRouter><App /></MemoryRouter>);
    expect(screen.getByRole('status').textContent).toBe('Checking API connection...');
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe('API and database are connected.');
    });
  });

  it('shows API errors', async () => {
    mockHealth.mockRejectedValue(new Error('server returned 503'));
    render(<MemoryRouter><App /></MemoryRouter>);
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe(
        'API connection failed: server returned 503',
      );
    });
  });

  it('renders the not found page for an unknown route', () => {
    mockHealth.mockResolvedValue(undefined);
    render(<MemoryRouter initialEntries={['/missing']}><App /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeTruthy();
  });
});
