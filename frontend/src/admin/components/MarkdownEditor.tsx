// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { useId } from 'react';
import { Markdown } from '../../components/Markdown';

export function MarkdownEditor({
  value,
  onChange,
  label = 'Markdown',
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  error?: string;
}) {
  const id = useId();
  return (
    <div className="admin-field">
      <label htmlFor={id}>{label}</label>
      <textarea
        id={id}
        rows={8}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && (
        <p className="admin-error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
      <h3>Preview</h3>
      <div>
        <Markdown>{value}</Markdown>
      </div>
    </div>
  );
}
