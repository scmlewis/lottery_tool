import { useEffect, useRef } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { Code2, Download, Palette, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { Settings, WheelTheme } from '../types';
import Switch from './ui/Switch';

interface SettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  settings: Settings;
  onSettingsChange: (settings: Settings) => void;
  onRequestResetAll: () => void;
  onRequestClearHistory: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

const WHEEL_THEMES: Array<{ id: WheelTheme; label: string; swatches: string[] }> = [
  { id: 'obsidian', label: 'Obsidian & Gold', swatches: ['#201f1f', '#2d2b28', '#f2ca50'] },
  { id: 'carnival', label: 'Jewel Carnival', swatches: ['#b45309', '#0f766e', '#be123c'] },
  { id: 'contrast', label: 'High Contrast', swatches: ['#111827', '#facc15', '#38bdf8'] },
];

export default function SettingsDrawer({
  isOpen,
  onClose,
  settings,
  onSettingsChange,
  onRequestResetAll,
  onRequestClearHistory,
  onExportBackup,
  onImportBackup,
}: SettingsDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      prev?.focus?.();
    };
  }, [isOpen, onClose]);

  const update = (patch: Partial<Settings>) => {
    onSettingsChange({ ...settings, ...patch });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40"
            onClick={onClose}
            aria-hidden="true"
          />
          <m.aside
            role="dialog"
            aria-modal="true"
            aria-label="Settings"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 26, stiffness: 220 }}
            className="fixed right-0 top-0 h-full w-80 max-w-[90vw] bg-surface-container-high z-50 shadow-2xl border-l border-white/10 flex flex-col"
          >
            <div className="flex items-center justify-between p-6 border-b border-outline-variant/15">
              <h2 className="text-xl font-bold text-on-surface font-headline">Settings</h2>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                aria-label="Close settings"
                className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:bg-surface-container-lowest hover:text-on-surface transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
              <section className="space-y-5">
                <h3 className="text-xs font-bold uppercase tracking-widest text-primary">Wheel</h3>
                <Switch
                  id="sw-remove"
                  label="Remove winner after draw"
                  description="Winner is automatically removed from the wheel after landing."
                  checked={settings.removeWinnerAfterDraw}
                  onChange={(checked) => update({ removeWinnerAfterDraw: checked })}
                />

                <div className="space-y-2.5 pt-1">
                  <span className="text-sm font-medium text-on-surface flex items-center gap-1.5">
                    <Palette className="w-4 h-4 text-primary" aria-hidden="true" />
                    Wheel Palette
                  </span>
                  <div className="grid grid-cols-1 gap-2">
                    {WHEEL_THEMES.map((theme) => {
                      const active = settings.wheelTheme === theme.id;
                      return (
                        <button
                          key={theme.id}
                          type="button"
                          onClick={() => update({ wheelTheme: theme.id })}
                          aria-pressed={active}
                          className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                            active
                              ? 'bg-primary/15 border-primary/50 text-primary'
                              : 'bg-surface-container border-white/5 text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          <span>{theme.label}</span>
                          <span className="flex items-center gap-1" aria-hidden="true">
                            {theme.swatches.map((hex) => (
                              <span
                                key={hex}
                                className="w-3.5 h-3.5 rounded-full border border-white/20"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              <section className="space-y-5">
                <h3 className="text-xs font-bold uppercase tracking-widest text-primary">Display &amp; Feedback</h3>
                <Switch
                  id="sw-sound"
                  label="Sound Effects"
                  checked={settings.soundEnabled}
                  onChange={(checked) => update({ soundEnabled: checked })}
                />
                <Switch
                  id="sw-confetti"
                  label="Confetti Burst"
                  checked={settings.confettiEnabled}
                  onChange={(checked) => update({ confettiEnabled: checked })}
                />

                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <label htmlFor="auto-advance-slider" className="text-sm font-medium text-on-surface">
                      Auto-advance timer
                    </label>
                    <span className="text-primary font-bold font-mono text-sm">
                      {settings.autoAdvanceSeconds === 0 ? 'Off' : `${settings.autoAdvanceSeconds}s`}
                    </span>
                  </div>
                  <input
                    id="auto-advance-slider"
                    type="range"
                    min="0"
                    max="30"
                    step="1"
                    value={settings.autoAdvanceSeconds}
                    onChange={(e) => update({ autoAdvanceSeconds: parseInt(e.target.value, 10) || 0 })}
                    className="w-full h-1.5 bg-surface-container-lowest rounded-full appearance-none cursor-pointer accent-primary"
                  />
                  <p className="text-xs text-on-surface-variant/65">
                    Seconds before the winner modal closes automatically (0 = off).
                  </p>
                </div>
              </section>

              <section className="space-y-2.5 pt-4 border-t border-outline-variant/15">
                <h3 className="text-xs font-bold uppercase tracking-widest text-primary mb-3">
                  Data &amp; Backups
                </h3>
                <button
                  type="button"
                  onClick={onExportBackup}
                  className="w-full text-left py-2.5 px-3.5 hover:bg-surface-container-lowest rounded-lg text-sm text-on-surface-variant hover:text-on-surface transition-colors flex items-center gap-3 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-primary" aria-hidden="true" />
                  Export Workspace Backup (JSON)
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full text-left py-2.5 px-3.5 hover:bg-surface-container-lowest rounded-lg text-sm text-on-surface-variant hover:text-on-surface transition-colors flex items-center gap-3 cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-primary" aria-hidden="true" />
                  Import Workspace Backup (JSON)
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportBackup(file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={onRequestClearHistory}
                  className="w-full text-left py-2.5 px-3.5 hover:bg-surface-container-lowest rounded-lg text-sm text-error transition-colors flex items-center gap-3 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  Clear Session Logs
                </button>
                <button
                  type="button"
                  onClick={onRequestResetAll}
                  className="w-full text-left py-2.5 px-3.5 hover:bg-surface-container-lowest rounded-lg text-sm text-error/90 transition-colors flex items-center gap-3 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  Reset Entire Workspace
                </button>
              </section>

              <section className="space-y-3 pt-4 border-t border-outline-variant/15">
                <h3 className="text-xs font-bold uppercase tracking-widest text-primary">Source</h3>
                <a
                  href="https://github.com/scmlewis/lottery_tool"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full text-left py-2.5 px-3.5 hover:bg-surface-container-lowest rounded-lg text-sm text-on-surface-variant hover:text-on-surface transition-colors flex items-center gap-3 cursor-pointer"
                >
                  <Code2 className="w-4 h-4" aria-hidden="true" />
                  View on GitHub — @scmlewis
                </a>
              </section>
            </div>
          </m.aside>
        </>
      )}
    </AnimatePresence>
  );
}
