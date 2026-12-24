import { useEffect, useRef } from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: ['Space'], desc: 'Spin Wheel or Draw Numbers (when active)' },
  { keys: ['1', '2', '3', '4'], desc: 'Switch between Dashboard, Wheel, Number, Group' },
  { keys: ['F'], desc: 'Toggle Display / Projector Mode' },
  { keys: ['?'], desc: 'Open or close Keyboard Shortcuts' },
  { keys: ['Esc'], desc: 'Close active dialog, drawer, or exit Display Mode' },
];

export default function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        className="relative z-10 w-full max-w-md rounded-xl bg-surface-container-high border border-white/10 p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-5 h-5 text-primary" aria-hidden="true" />
            <h2 id="shortcuts-title" className="text-lg font-bold font-headline text-on-surface">
              Keyboard Shortcuts
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
            className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <ul className="divide-y divide-outline-variant/15">
          {SHORTCUTS.map((item) => (
            <li key={item.desc} className="py-3 flex items-center justify-between gap-4">
              <span className="text-sm text-on-surface-variant">{item.desc}</span>
              <div className="flex items-center gap-1 shrink-0">
                {item.keys.map((k) => (
                  <kbd
                    key={k}
                    className="px-2 py-0.5 rounded bg-surface-container-lowest border border-outline-variant/30 text-xs font-mono font-bold text-primary"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
