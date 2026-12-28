// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export function Markdown({ children }: { children: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml>
      {children}
    </ReactMarkdown>
  );
}
