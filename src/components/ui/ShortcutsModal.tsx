import * as Dialog from '@radix-ui/react-dialog';
import { Keyboard, X } from '@phosphor-icons/react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: ['Space'], desc: 'Spin wheel or draw numbers when active' },
  { keys: ['1', '2', '3', '4'], desc: 'Switch between Dashboard, Wheel, Number, and Group' },
  { keys: ['F'], desc: 'Toggle Display / Projector Mode' },
  { keys: ['?'], desc: 'Open or close keyboard shortcuts' },
  { keys: ['Esc'], desc: 'Close active dialog, drawer, or exit Display Mode' },
];

export default function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[85] bg-black/70 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[90] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 bezel-outer shadow-2xl focus:outline-none">
          <div className="bezel-inner p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Keyboard size={18} weight="regular" className="text-primary" aria-hidden="true" />
                <Dialog.Title className="text-base font-semibold tracking-tight text-on-surface">
                  Keyboard shortcuts
                </Dialog.Title>
              </div>
              <Dialog.Close
                aria-label="Close keyboard shortcuts"
                className="btn-ghost w-8 h-8"
              >
                <X size={16} weight="bold" aria-hidden="true" />
              </Dialog.Close>
            </div>

            <Dialog.Description className="sr-only">
              List of global keyboard shortcuts for navigating and operating Lucky Draw.
            </Dialog.Description>

            <ul className="divide-y divide-white/[0.06]">
              {SHORTCUTS.map((item) => (
                <li key={item.desc} className="py-3 flex items-center justify-between gap-4">
                  <span className="text-sm text-on-surface-variant">{item.desc}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    {item.keys.map((k) => (
                      <kbd key={k} className="kbd-cap text-on-surface">
                        {k}
                      </kbd>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
