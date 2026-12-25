import React, { createContext, useCallback, useContext } from 'react';
import { Toaster, toast } from 'sonner';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastContextValue {
  notify: (
    message: string,
    options?: {
      tone?: 'info' | 'success' | 'error';
      action?: ToastAction;
      durationMs?: number;
    }
  ) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const notify = useCallback(
    (
      message: string,
      options: {
        tone?: 'info' | 'success' | 'error';
        action?: ToastAction;
        durationMs?: number;
      } = {}
    ) => {
      const duration = options.durationMs ?? (options.action ? 5000 : 3200);
      const toastOptions = {
        duration,
        action: options.action
          ? {
              label: options.action.label,
              onClick: options.action.onClick,
            }
          : undefined,
      };

      if (options.tone === 'error') {
        toast.error(message, toastOptions);
      } else if (options.tone === 'success') {
        toast.success(message, toastOptions);
      } else {
        toast(message, toastOptions);
      }
    },
    []
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <Toaster
        position="bottom-center"
        theme="dark"
        toastOptions={{
          classNames: {
            toast:
              '!bg-surface-container-high !border !border-white/[0.1] !text-on-surface !rounded-xl !shadow-2xl !font-sans !text-sm',
            description: '!text-on-surface-variant',
            actionButton:
              '!bg-primary !text-on-primary !font-semibold !rounded-md !text-xs !px-3',
            cancelButton: '!bg-surface-container !text-on-surface-variant !rounded-md',
          },
        }}
      />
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
