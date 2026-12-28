// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { useId } from 'react';
import { Markdown } from '../../components/Markdown';

export function MarkdownEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="admin-field">
      <label htmlFor={id}>Markdown</label>
      <textarea id={id} rows={8} value={value} onChange={(event) => onChange(event.target.value)} />
      <h3>Preview</h3>
      <div>
        <Markdown>{value}</Markdown>
      </div>
    </div>
  );
}
