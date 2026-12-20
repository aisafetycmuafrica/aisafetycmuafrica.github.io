// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { checkHealth } from './api/health';

/** Render the temporary CMS landing page and API connection status. */
export default function App() {
  const [status, setStatus] = useState('Checking API connection...');

  useEffect(() => {
    const controller = new AbortController();
    checkHealth(controller.signal)
      .then(() => setStatus('API and database are connected.'))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          const message = error instanceof Error ? error.message : 'Unknown error';
          setStatus(`API connection failed: ${message}`);
        }
      });
    return () => controller.abort();
  }, []);

  return (
    <Routes>
      <Route
        path="/"
        element={
          <main>
            <h1>ASICA CMS</h1>
            <p>The new site is under development.</p>
            <p role="status">{status}</p>
          </main>
        }
      />
      <Route
        path="*"
        element={
          <main>
            <h1>Page not found</h1>
          </main>
        }
      />
    </Routes>
  );
}
