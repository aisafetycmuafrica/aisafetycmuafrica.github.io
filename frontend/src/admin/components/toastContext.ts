// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { createContext, useContext } from 'react';

export const ToastContext = createContext<((message: string) => void) | null>(null);

export function useToast() {
  const notify = useContext(ToastContext);
  if (!notify) throw new Error('useToast must be used within ToastProvider');
  return notify;
}
