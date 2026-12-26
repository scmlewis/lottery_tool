import { useRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  ArrowCounterClockwise,
  Code,
  DownloadSimple,
  Palette,
  Trash,
  UploadSimple,
  X,
} from '@phosphor-icons/react';
import { AppMood, Settings, WheelTheme } from '../types';
import Switch from './ui/Switch';
import Slider from './ui/Slider';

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

const OCCASION_MOODS: Array<{ id: AppMood; label: string; desc: string; swatches: string[] }> = [
  { id: 'noir', label: 'Editorial Noir', desc: 'Gallery black & vermilion', swatches: ['#090909', '#f5f3ef', '#ff4d2e'] },
  { id: 'festive', label: 'Festive Gala', desc: 'Crimson velvet & gold', swatches: ['#1c070a', '#8f1d24', '#f5c451'] },
  { id: 'daylight', label: 'Daylight Team', desc: 'Bright paper & lively accents', swatches: ['#f8f5ef', '#2563eb', '#f05236'] },
];

const WHEEL_THEMES: Array<{ id: WheelTheme; label: string; swatches: string[] }> = [
  { id: 'obsidian', label: 'Match Occasion Mood (Auto)', swatches: ['#f4f1ea', '#121214', '#ff4d2e'] },
  { id: 'carnival', label: 'Jewel Carnival', swatches: ['#c2410c', '#0f766e', '#be123c'] },
  { id: 'contrast', label: 'High Contrast', swatches: ['#ffffff', '#090909', '#facc15'] },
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const update = (patch: Partial<Settings>) => {
    onSettingsChange({ ...settings, ...patch });
  };

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm" />
        <Dialog.Content className="fixed right-0 top-0 z-50 h-[100dvh] w-[21rem] max-w-[92vw] editorial-drawer flex flex-col focus:outline-none">
          <div className="flex items-center justify-between px-6 py-5 border-b editorial-divider">
            <Dialog.Title className="text-base font-semibold tracking-tight text-on-surface">
              Settings
            </Dialog.Title>
            <Dialog.Close
              aria-label="Close settings"
              className="btn-ghost w-8 h-8"
            >
              <X size={16} weight="bold" aria-hidden="true" />
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">
            Configure wheel behavior, palette, sound, confetti, auto-advance timer, and workspace backups.
          </Dialog.Description>

          <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
            <section className="space-y-4">
              <h3 className="text-xs font-mono uppercase tracking-[0.18em] text-on-surface-variant">
                Occasion &amp; Branding
              </h3>
              <div className="space-y-1.5">
                <label
                  htmlFor="settings-event-title"
                  className="block text-xs font-medium text-on-surface"
                >
                  Event Title (optional)
                </label>
                <input
                  id="settings-event-title"
                  type="text"
                  maxLength={80}
                  value={settings.eventTitle}
                  onChange={(e) => update({ eventTitle: e.target.value })}
                  placeholder="e.g. 2026 Annual Gala Raffle"
                  className="editorial-field w-full px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {OCCASION_MOODS.map((mItem) => {
                  const active = settings.mood === mItem.id;
                  return (
                    <button
                      key={mItem.id}
                      type="button"
                      onClick={() => update({ mood: mItem.id })}
                      aria-pressed={active}
                      className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-left transition-all duration-200 cursor-pointer ${
                        active
                          ? 'bg-secondary/12 border-secondary text-on-surface'
                          : 'bg-surface-container-low border-outline-variant/20 text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold">{mItem.label}</p>
                        <p className="text-[10px] opacity-75">{mItem.desc}</p>
                      </div>
                      <span className="flex items-center gap-1" aria-hidden="true">
                        {mItem.swatches.map((hex) => (
                          <span
                            key={hex}
                            className="w-3.5 h-3.5 rounded-full border border-black/20"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="space-y-4">
              <h3 className="text-xs font-medium text-on-surface-variant">Wheel</h3>
              <Switch
                id="sw-remove"
                label="Remove winner after draw"
                description="Automatically remove the winning entry after landing."
                checked={settings.removeWinnerAfterDraw}
                onChange={(checked) => update({ removeWinnerAfterDraw: checked })}
              />

              <div className="space-y-2 pt-1">
                <span className="text-sm font-medium text-on-surface flex items-center gap-2">
                  <Palette size={15} weight="regular" className="text-primary" aria-hidden="true" />
                  Wheel palette
                </span>
                <div className="grid grid-cols-1 gap-1.5">
                  {WHEEL_THEMES.map((theme) => {
                    const active = settings.wheelTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => update({ wheelTheme: theme.id })}
                        aria-pressed={active}
                        className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-xs font-medium transition-all duration-200 cursor-pointer ${
                          active
                            ? 'bg-primary/10 border-primary/45 text-on-surface'
                            : 'bg-surface-container-lowest border-white/[0.06] text-on-surface-variant hover:text-on-surface hover:border-white/[0.12]'
                        }`}
                      >
                        <span>{theme.label}</span>
                        <span className="flex items-center gap-1" aria-hidden="true">
                          {theme.swatches.map((hex) => (
                            <span
                              key={hex}
                              className="w-3.5 h-3.5 rounded-full border border-white/15"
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

            <section className="space-y-4 pt-6 border-t border-white/[0.07]">
              <h3 className="text-xs font-medium text-on-surface-variant">Display &amp; feedback</h3>
              <Switch
                id="sw-sound"
                label="Sound effects"
                checked={settings.soundEnabled}
                onChange={(checked) => update({ soundEnabled: checked })}
              />
              <Switch
                id="sw-confetti"
                label="Confetti burst"
                checked={settings.confettiEnabled}
                onChange={(checked) => update({ confettiEnabled: checked })}
              />

              <div className="space-y-2 pt-1">
                <div className="flex justify-between items-center">
                  <label
                    htmlFor="auto-advance-slider"
                    className="text-sm font-medium text-on-surface"
                  >
                    Auto-advance timer
                  </label>
                  <span className="text-primary font-mono font-medium text-xs tabular-nums">
                    {settings.autoAdvanceSeconds === 0 ? 'Off' : `${settings.autoAdvanceSeconds}s`}
                  </span>
                </div>
                <Slider
                  id="auto-advance-slider"
                  ariaLabel="Auto-advance timer"
                  min={0}
                  max={30}
                  step={1}
                  value={settings.autoAdvanceSeconds}
                  onValueChange={(val) => update({ autoAdvanceSeconds: val })}
                />
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Seconds before the winner modal closes automatically (0 = off).
                </p>
              </div>
            </section>

            <section className="space-y-1.5 pt-6 border-t border-white/[0.07]">
              <h3 className="text-xs font-medium text-on-surface-variant mb-2">
                Data &amp; backups
              </h3>
              <button
                type="button"
                onClick={onExportBackup}
                className="w-full text-left py-2.5 px-3 hover:bg-white/[0.04] rounded-lg text-sm text-on-surface-variant hover:text-on-surface transition-colors flex items-center gap-3 cursor-pointer"
              >
                <DownloadSimple size={16} weight="regular" className="text-primary" aria-hidden="true" />
                Export workspace backup (JSON)
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full text-left py-2.5 px-3 hover:bg-white/[0.04] rounded-lg text-sm text-on-surface-variant hover:text-on-surface transition-colors flex items-center gap-3 cursor-pointer"
              >
                <UploadSimple size={16} weight="regular" className="text-primary" aria-hidden="true" />
                Import workspace backup (JSON)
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
                className="w-full text-left py-2.5 px-3 hover:bg-error/10 rounded-lg text-sm text-error transition-colors flex items-center gap-3 cursor-pointer"
              >
                <Trash size={16} weight="regular" aria-hidden="true" />
                Clear session logs
              </button>
              <button
                type="button"
                onClick={onRequestResetAll}
                className="w-full text-left py-2.5 px-3 hover:bg-error/10 rounded-lg text-sm text-error/90 transition-colors flex items-center gap-3 cursor-pointer"
              >
                <ArrowCounterClockwise size={16} weight="regular" aria-hidden="true" />
                Reset entire workspace
              </button>
            </section>

            <section className="space-y-1.5 pt-6 border-t border-white/[0.07]">
              <h3 className="text-xs font-medium text-on-surface-variant mb-2">Source</h3>
              <a
                href="https://github.com/scmlewis/lottery_tool"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full text-left py-2.5 px-3 hover:bg-white/[0.04] rounded-lg text-sm text-on-surface-variant hover:text-on-surface transition-colors flex items-center gap-3 cursor-pointer"
              >
                <Code size={16} weight="regular" aria-hidden="true" />
                View on GitHub — @scmlewis
              </a>
            </section>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
