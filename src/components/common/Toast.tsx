import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2 } from 'lucide-react';

interface ToastProps {
  message: string | null;
  onDismiss: () => void;
  durationMs?: number;
}

/**
 * Self-dismissing success toast positioned cleanly above the bottom tab bar.
 */
export const Toast: React.FC<ToastProps> = ({ message, onDismiss, durationMs = 2600 }) => {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(t);
  }, [message, onDismiss, durationMs]);

  if (!message || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] z-[110] flex justify-center px-4 pointer-events-none"
    >
      <div
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full shadow-[var(--shadow-card)] border text-meta font-semibold ios-fade-in"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--separator)',
          color: 'var(--success)',
        }}
      >
        <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
        <span>{message}</span>
      </div>
    </div>,
    document.body
  );
};
