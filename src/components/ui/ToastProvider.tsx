import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { X, RotateCcw } from 'lucide-react';
import { generateId } from '../../lib/random';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'info' | 'success' | 'error';
  action?: ToastAction;
}

interface ToastContextValue {
  notify: (message: string, options?: { tone?: 'info' | 'success' | 'error'; action?: ToastAction; durationMs?: number }) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (
      message: string,
      options: { tone?: 'info' | 'success' | 'error'; action?: ToastAction; durationMs?: number } = {}
    ) => {
      const id = generateId('toast');
      const durationMs = options.durationMs ?? (options.action ? 5000 : 3200);
      setToasts((prev) => [...prev.slice(-2), { id, message, tone: options.tone ?? 'info', action: options.action }]);
      const timer = setTimeout(() => dismiss(id), durationMs);
      timersRef.current.set(id, timer);
    },
    [dismiss]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-28 left-1/2 -translate-x-1/2 z-[80] flex flex-col gap-2 items-center pointer-events-none px-4 w-full max-w-md"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl border backdrop-blur-md text-sm font-medium w-full ${
              toast.tone === 'error'
                ? 'bg-[#2a171b]/95 border-error/40 text-error'
                : toast.tone === 'success'
                  ? 'bg-[#1b241e]/95 border-emerald-500/40 text-emerald-200'
                  : 'bg-surface-container-high/95 border-primary/25 text-on-surface'
            }`}
          >
            <span className="flex-1 leading-snug">{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick();
                  dismiss(toast.id);
                }}
                className="shrink-0 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary text-on-primary text-xs font-bold uppercase tracking-wider hover:brightness-110 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                {toast.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="shrink-0 p-1 rounded-full text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
