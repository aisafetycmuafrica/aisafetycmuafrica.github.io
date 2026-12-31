// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
export function ContentLoading() {
  return (
    <div className="content-loading" role="status">
      <span className="sr-only">Loading content...</span>
      <span className="content-loading__line" />
      <span className="content-loading__line content-loading__line--short" />
      <span className="content-loading__line" />
    </div>
  );
}

export function ContentError({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="content-error">
      <p>Sorry, we couldn&apos;t load this content. Please try again.</p>
      <button type="button" className="btn btn--text" onClick={retry}>
        Try again
      </button>
    </div>
  );
}
