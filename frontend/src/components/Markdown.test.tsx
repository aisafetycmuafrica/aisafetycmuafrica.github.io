// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Markdown } from './Markdown';

afterEach(cleanup);

it('renders GitHub-flavored Markdown without raw HTML', () => {
  const { container } = render(<Markdown>{'~~old~~\n\n<script>alert(1)</script>'}</Markdown>);
  expect(screen.getByText('old').tagName).toBe('DEL');
  expect(container.querySelector('script')).toBeNull();
});
