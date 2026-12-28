// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { MarkdownEditor } from './MarkdownEditor';

afterEach(cleanup);

it('updates the live preview without rendering raw HTML', () => {
  function Example() {
    const [value, setValue] = useState('');
    return <MarkdownEditor value={value} onChange={setValue} />;
  }
  const { container } = render(<Example />);
  fireEvent.change(screen.getByLabelText('Markdown'), {
    target: { value: '**Hello** <script>alert(1)</script>' },
  });
  expect(screen.getByText('Hello').tagName).toBe('STRONG');
  expect(container.querySelector('script')).toBeNull();
});
