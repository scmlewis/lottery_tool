import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from '@phosphor-icons/react';

interface EditorialDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export default function EditorialDrawer({
  open,
  onOpenChange,
  title,
  subtitle,
  children,
}: EditorialDrawerProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs" />
        <Dialog.Content className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-md editorial-drawer flex flex-col focus:outline-none">
          <div className="flex items-start justify-between gap-4 px-7 py-6 border-b border-white/[0.1]">
            <div>
              <Dialog.Title className="font-headline font-bold text-xl tracking-tight text-on-surface">
                {title}
              </Dialog.Title>
              {subtitle && (
                <Dialog.Description className="text-xs font-mono text-on-surface-variant mt-1">
                  {subtitle}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close
              aria-label={`Close ${title}`}
              className="p-1.5 text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
            >
              <X size={20} weight="regular" aria-hidden="true" />
            </Dialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-7 py-6 space-y-8 custom-scrollbar">
            {children}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
