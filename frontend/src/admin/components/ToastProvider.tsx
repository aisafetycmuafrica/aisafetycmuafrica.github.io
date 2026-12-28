// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { useState } from 'react';
import { ToastContext } from './toastContext';

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState('');
  return (
    <ToastContext.Provider value={setMessage}>
      {children}
      {message && (
        <div className="admin-toast" role="status">
          {message}{' '}
          <button type="button" aria-label="Dismiss notification" onClick={() => setMessage('')}>
            Dismiss
          </button>
        </div>
      )}
    </ToastContext.Provider>
  );
}
