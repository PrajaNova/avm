import React from 'react';
import { CheckCircle2 } from 'lucide-react';

interface ToastProps {
  message: string | null;
}

/**
 * Accessible bottom-right notification toast for copy confirmations.
 */
export const Toast: React.FC<ToastProps> = ({ message }) => {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-lg border border-accent bg-accent px-4 py-3 text-on-accent shadow-md"
    >
      <CheckCircle2 className="h-4 w-4 shrink-0 text-on-accent" aria-hidden="true" />
      <span className="text-sm font-medium">{message}</span>
    </div>
  );
};
