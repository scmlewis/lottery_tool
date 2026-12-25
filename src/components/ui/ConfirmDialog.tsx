import * as Dialog from '@radix-ui/react-dialog';
import { Warning } from '@phosphor-icons/react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-sm" />
        <Dialog.Content
          role="alertdialog"
          className="fixed left-1/2 top-1/2 z-[95] w-[calc(100vw-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 bezel-outer shadow-2xl focus:outline-none"
        >
          <div className="bezel-inner p-6 space-y-5">
            <div className="flex items-start gap-3.5">
              <div
                className={`w-9 h-9 rounded-lg shrink-0 flex items-center justify-center border ${
                  destructive
                    ? 'bg-error/10 border-error/25 text-error'
                    : 'bg-primary/10 border-primary/25 text-primary'
                }`}
              >
                <Warning size={18} weight="bold" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <Dialog.Title className="text-base font-semibold tracking-tight text-on-surface">
                  {title}
                </Dialog.Title>
                <Dialog.Description className="text-sm text-on-surface-variant leading-relaxed">
                  {description}
                </Dialog.Description>
              </div>
            </div>
            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onCancel}
                className="btn-secondary px-4 py-2 text-xs"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                  destructive
                    ? 'bg-error text-[#111113] hover:brightness-105'
                    : 'btn-primary'
                }`}
              >
                {confirmLabel}
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
