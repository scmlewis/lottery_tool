import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { m, AnimatePresence } from 'motion/react';
import {
  Download,
  Gauge,
  Hand,
  Minus,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { Contestant, SavedRoster, Settings, WinnerHistoryEntry } from '../types';
import { useSoundEffects } from '../hooks/useSoundEffects';
import { useConfetti } from '../hooks/useConfetti';
import { createActivity } from '../utils';
import { parseWeightedNames } from '../grouping';
import { WheelSegment, computeWheelSegments } from '../lib/wheelMath';
import { downloadCsv } from '../lib/csv';
import RosterBar from './ui/RosterBar';
import PhysicsWheelCanvas, { PhysicsWheelHandle } from './wheel/PhysicsWheelCanvas';

interface WheelViewProps {
  contestants: Contestant[];
  winnerHistory: WinnerHistoryEntry[];
  totalSpins: number;
  rosters: SavedRoster[];
  settings: Settings;
  onAddContestant: (name: string, weight?: number) => void;
  onAddContestants: (entries: Array<{ name: string; weight?: number }>) => void;
  onUpdateWeight: (id: string, weight: number) => void;
  onDeleteContestant: (id: string) => void;
  onClearContestants: () => void;
  onReplaceContestants: (names: string[], label: string) => void;
  onSaveRoster: (name: string, members: string[]) => void;
  onDeleteRoster: (id: string) => void;
  onRecordWin: (
    winnerId: string,
    winnerName: string,
    removeAfterDraw: boolean,
    activity: ReturnType<typeof createActivity>
  ) => void;
}

export default function WheelView({
  contestants,
  winnerHistory,
  totalSpins,
  rosters,
  settings,
  onAddContestant,
  onAddContestants,
  onUpdateWeight,
  onDeleteContestant,
  onClearContestants,
  onReplaceContestants,
  onSaveRoster,
  onDeleteRoster,
  onRecordWin,
}: WheelViewProps) {
  const [newItemName, setNewItemName] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [isSpinning, setIsSpinning] = useState(false);
  const [selectedWinner, setSelectedWinner] = useState<string | null>(null);
  const [autoAdvanceRemaining, setAutoAdvanceRemaining] = useState<number | null>(null);

  const wheelRef = useRef<PhysicsWheelHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const acceptBtnRef = useRef<HTMLButtonElement | null>(null);
  const rpmReadoutRef = useRef<HTMLSpanElement | null>(null);
  const needleReadoutRef = useRef<HTMLSpanElement | null>(null);

  const { playTick, playWinnerFanfare } = useSoundEffects({
    soundEnabled: settings.soundEnabled,
  });
  const { launchConfetti, clearConfetti } = useConfetti({
    confettiEnabled: settings.confettiEnabled,
  });

  const segments = useMemo(() => computeWheelSegments(contestants), [contestants]);

  useEffect(() => {
    if (!selectedWinner || settings.autoAdvanceSeconds <= 0) {
      return;
    }

    let remaining = settings.autoAdvanceSeconds;
    const interval = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(interval);
        setAutoAdvanceRemaining(null);
        setSelectedWinner(null);
        clearConfetti();
        return;
      }
      setAutoAdvanceRemaining(remaining);
    }, 1000);

    return () => clearInterval(interval);
  }, [selectedWinner, settings.autoAdvanceSeconds, clearConfetti]);

  useEffect(() => {
    if (!selectedWinner) return;
    acceptBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setSelectedWinner(null);
        clearConfetti();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [selectedWinner, clearConfetti]);

  const triggerSpin = useCallback(() => {
    if (isSpinning || segments.length === 0) return;
    wheelRef.current?.launchSpin();
  }, [isSpinning, segments.length]);

  const handleSpinStart = useCallback(() => {
    setIsSpinning(true);
    setSelectedWinner(null);
  }, []);

  const handlePegCross = useCallback(
    (speedNorm: number) => {
      playTick(0.85 + speedNorm * 0.45);
    },
    [playTick]
  );

  const handleTelemetry = useCallback((rpm: number, activeName: string) => {
    if (rpmReadoutRef.current) {
      rpmReadoutRef.current.textContent = String(rpm).padStart(3, '0');
    }
    if (needleReadoutRef.current) {
      needleReadoutRef.current.textContent = activeName;
    }
  }, []);

  const handleSpinComplete = useCallback(
    (winner: WheelSegment) => {
      setIsSpinning(false);
      setSelectedWinner(winner.name);
      setAutoAdvanceRemaining(settings.autoAdvanceSeconds > 0 ? settings.autoAdvanceSeconds : null);
      playWinnerFanfare();
      launchConfetti();
      onRecordWin(
        winner.id,
        winner.name,
        settings.removeWinnerAfterDraw,
        createActivity('wheel', `Spun "${winner.name}"`, 'Wheel Mode')
      );
    },
    [
      settings.autoAdvanceSeconds,
      settings.removeWinnerAfterDraw,
      playWinnerFanfare,
      launchConfetti,
      onRecordWin,
    ]
  );

  useEffect(() => {
    const onSpace = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || selectedWinner) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(target.tagName)) return;
      e.preventDefault();
      triggerSpin();
    };
    window.addEventListener('keydown', onSpace);
    return () => window.removeEventListener('keydown', onSpace);
  }, [triggerSpin, selectedWinner]);

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSpinning || !newItemName.trim()) return;
    const parsed = parseWeightedNames(newItemName);
    if (parsed.length === 1) {
      onAddContestant(parsed[0].name, parsed[0].weight);
    } else if (parsed.length > 1) {
      onAddContestants(parsed);
    }
    setNewItemName('');
  };

  const bulkEntries = useMemo(() => parseWeightedNames(bulkText), [bulkText]);

  const handleBulkAdd = () => {
    if (isSpinning || bulkEntries.length === 0) return;
    onAddContestants(bulkEntries);
    setBulkText('');
  };

  const handleImportFile = async (file: File) => {
    const text = await file.text();
    const entries = parseWeightedNames(text);
    if (entries.length > 0) {
      onAddContestants(entries);
    }
  };

  const handleExportWinners = () => {
    if (winnerHistory.length === 0) return;
    const rows: string[][] = [['Rank', 'Winner', 'Timestamp']];
    winnerHistory.forEach((w, idx) => {
      rows.push([String(idx + 1), w.name, new Date(w.timestamp).toISOString()]);
    });
    downloadCsv('wheel-winners.csv', rows);
  };

  return (
    <m.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="grid grid-cols-1 lg:grid-cols-12 gap-7"
    >
      <section className="lg:col-span-4 space-y-5 wheel-sidebar">
        <div className="space-y-1">
          <h2 className="text-2xl font-extrabold tracking-tight text-on-surface font-headline">
            Wheel Deck
          </h2>
          <p className="text-on-surface-variant text-xs">
            Add entries or use <code className="text-primary font-mono">Name * 3</code> for weighted slices.
          </p>
        </div>

        <RosterBar
          rosters={rosters}
          currentMembers={contestants.map((c) => c.name)}
          onLoadRoster={onReplaceContestants}
          onSaveRoster={onSaveRoster}
          onDeleteRoster={onDeleteRoster}
          disabled={isSpinning}
        />

        <div className="studio-panel p-5 space-y-5">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-primary">
                Entries ({contestants.length})
              </span>
              {contestants.length > 0 && (
                <button
                  type="button"
                  disabled={isSpinning}
                  onClick={onClearContestants}
                  className="text-[11px] font-mono font-bold uppercase tracking-wider text-error/85 hover:text-error disabled:opacity-40 cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>

            <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-1 custom-scrollbar">
              {contestants.length === 0 ? (
                <div className="studio-well text-xs text-on-surface-variant/70 py-6 text-center">
                  No active entries. Add one below or load a roster.
                </div>
              ) : (
                contestants.map((item) => {
                  const weight = item.weight ?? 1;
                  return (
                    <div
                      key={item.id}
                      className="studio-well flex items-center justify-between gap-2 px-3 py-2"
                    >
                      <span
                        className="font-medium text-on-surface text-sm truncate flex-1"
                        title={item.name}
                      >
                        {item.name}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={isSpinning || weight <= 1}
                          onClick={() => onUpdateWeight(item.id, weight - 1)}
                          aria-label={`Decrease weight for ${item.name}`}
                          className="w-6 h-6 rounded bg-surface-container border border-white/[0.06] flex items-center justify-center text-on-surface-variant hover:text-primary disabled:opacity-30 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" aria-hidden="true" />
                        </button>
                        <span
                          className={`text-xs font-mono font-bold min-w-[26px] text-center tabular-nums ${
                            weight > 1 ? 'text-primary' : 'text-on-surface-variant/70'
                          }`}
                        >
                          {weight}x
                        </span>
                        <button
                          type="button"
                          disabled={isSpinning || weight >= 100}
                          onClick={() => onUpdateWeight(item.id, weight + 1)}
                          aria-label={`Increase weight for ${item.name}`}
                          className="w-6 h-6 rounded bg-surface-container border border-white/[0.06] flex items-center justify-center text-on-surface-variant hover:text-primary disabled:opacity-30 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={isSpinning}
                          onClick={() => onDeleteContestant(item.id)}
                          className="text-error/75 hover:text-error disabled:opacity-30 cursor-pointer p-1 rounded hover:bg-error/10 ml-0.5"
                          title="Remove"
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <form onSubmit={handleAddItem} className="pt-3 border-t border-white/[0.06]">
            <div className="relative">
              <input
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                disabled={isSpinning}
                className="studio-well w-full py-3 pl-3.5 pr-12 text-on-surface placeholder:text-on-surface-variant/55 focus:ring-1 focus:ring-primary/50 focus:border-primary/50 outline-none text-sm disabled:opacity-50"
                placeholder="Add a name (or Alice * 2)..."
                aria-label="Add a contestant name"
                type="text"
              />
              <button
                type="submit"
                disabled={isSpinning || !newItemName.trim()}
                aria-label="Add contestant"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded bg-primary text-on-primary flex items-center justify-center hover:brightness-110 active:translate-y-[1px] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </form>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="wheel-bulk"
                className="block text-[11px] font-mono font-bold uppercase tracking-wider text-on-surface-variant"
              >
                Bulk Paste / Import
              </label>
              <button
                type="button"
                disabled={isSpinning}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 text-[11px] font-mono font-bold uppercase tracking-wider text-primary hover:brightness-110 disabled:opacity-40 cursor-pointer"
              >
                <Upload className="w-3 h-3" aria-hidden="true" />
                TXT / CSV
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.csv,text/plain,text/csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleImportFile(file);
                  e.target.value = '';
                }}
              />
            </div>
            <textarea
              id="wheel-bulk"
              value={bulkText}
              disabled={isSpinning}
              onChange={(e) => setBulkText(e.target.value)}
              className="studio-well w-full p-3 text-on-surface placeholder:text-on-surface-variant/55 focus:ring-1 focus:ring-primary/50 focus:border-primary/50 min-h-[80px] resize-none outline-none text-sm custom-scrollbar disabled:opacity-50"
              placeholder="One name per line, or comma-separated..."
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-mono text-on-surface-variant/70">
                {bulkEntries.length} ready
              </span>
              <button
                type="button"
                onClick={handleBulkAdd}
                disabled={isSpinning || bulkEntries.length === 0}
                className="px-3.5 py-1.5 rounded-md bg-surface-container-highest text-primary text-xs font-mono font-bold uppercase tracking-wider border border-primary/20 hover:bg-surface-variant disabled:opacity-40 cursor-pointer"
              >
                Add all
              </button>
            </div>
          </div>
        </div>

        <div className="studio-panel p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-primary">
              Winner Log ({winnerHistory.length})
            </h3>
            {winnerHistory.length > 0 && (
              <button
                type="button"
                onClick={handleExportWinners}
                className="inline-flex items-center gap-1 text-[11px] font-mono font-bold uppercase tracking-wider text-on-surface-variant hover:text-primary cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                CSV
              </button>
            )}
          </div>
          <div className="studio-well p-3 space-y-2 max-h-[180px] overflow-y-auto custom-scrollbar">
            {winnerHistory.length === 0 ? (
              <div className="text-xs text-on-surface-variant/60 py-2 text-center">No spins yet.</div>
            ) : (
              winnerHistory.map((h, i) => {
                const timeStr = new Date(h.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <div
                    key={h.id}
                    className="flex items-center justify-between gap-3 border-b border-white/[0.05] pb-2 last:border-b-0 last:pb-0"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          i === 0 ? 'bg-secondary shadow-[0_0_6px_rgba(232,82,46,0.8)]' : 'bg-primary/40'
                        }`}
                      />
                      <span className="text-sm font-semibold text-on-surface truncate">{h.name}</span>
                    </div>
                    <span className="text-[10px] font-mono text-on-surface-variant/70 shrink-0 tabular-nums">
                      {timeStr}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      <section className="lg:col-span-8 order-first lg:order-none studio-panel p-6 md:p-8 flex flex-col items-center justify-between relative wheel-stage min-h-[600px]">
        <div className="sr-only" aria-live="assertive">
          {selectedWinner ? `Winner selected: ${selectedWinner}` : ''}
        </div>

        <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
          <div className="studio-well px-3.5 py-2.5 flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-on-surface-variant flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              Velocity
            </span>
            <span className="font-mono text-sm font-bold text-primary tabular-nums">
              <span ref={rpmReadoutRef}>000</span> RPM
            </span>
          </div>
          <div className="studio-well px-3.5 py-2.5 flex items-center justify-between sm:col-span-2 gap-3">
            <span className="text-[10px] font-mono uppercase tracking-wider text-secondary shrink-0">
              Needle
            </span>
            <span
              ref={needleReadoutRef}
              className="font-mono text-sm font-bold text-on-surface truncate"
            >
              {segments[0]?.name ?? '—'}
            </span>
          </div>
        </div>

        <AnimatePresence>
          {selectedWinner && (
            <m.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="wheel-winner-title"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs rounded-lg"
            >
              <div className="studio-panel bg-surface-container-high border-primary/40 px-8 py-7 text-center max-w-sm w-full space-y-4">
                <div className="w-12 h-12 rounded-full bg-primary/15 border border-primary/40 text-primary flex items-center justify-center mx-auto">
                  <Star className="w-6 h-6 fill-primary" aria-hidden="true" />
                </div>
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-secondary">
                    Selected Outcome
                  </span>
                  <h3
                    id="wheel-winner-title"
                    className="text-3xl font-black text-primary font-headline mt-1 tracking-tight break-words"
                  >
                    {selectedWinner}
                  </h3>
                </div>
                {autoAdvanceRemaining !== null && autoAdvanceRemaining > 0 && (
                  <p className="text-primary/80 text-[11px] font-mono uppercase tracking-wider">
                    Auto-closing in {autoAdvanceRemaining}s
                  </p>
                )}
                <button
                  ref={acceptBtnRef}
                  type="button"
                  onClick={() => {
                    setSelectedWinner(null);
                    clearConfetti();
                  }}
                  className="studio-btn-primary w-full py-2.5 text-xs uppercase tracking-widest"
                >
                  Accept Outcome
                </button>
              </div>
            </m.div>
          )}
        </AnimatePresence>

        <div className="w-full flex flex-col items-center justify-center my-2">
          <PhysicsWheelCanvas
            ref={wheelRef}
            segments={segments}
            theme={settings.wheelTheme}
            isSpinning={isSpinning}
            onSpinStart={handleSpinStart}
            onPegCross={handlePegCross}
            onTelemetry={handleTelemetry}
            onSpinComplete={handleSpinComplete}
          />
        </div>

        <div className="w-full space-y-5 pt-4 border-t border-white/[0.06]">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-on-surface-variant">
              <Hand className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              <span>
                Flick the wheel directly, or press{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-surface-container-lowest border border-white/10 font-mono text-[11px] text-primary">
                  Space
                </kbd>
              </span>
            </div>
            <button
              type="button"
              onClick={triggerSpin}
              disabled={isSpinning || segments.length === 0}
              className="studio-btn-vermilion px-8 py-3.5 text-sm uppercase tracking-wider inline-flex items-center gap-2.5 disabled:opacity-40 disabled:pointer-events-none w-full sm:w-auto justify-center"
            >
              <RefreshCw
                className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {isSpinning ? 'Spinning...' : 'Spin Wheel'}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="studio-well py-2.5 px-3">
              <p className="text-[10px] font-mono uppercase tracking-wider text-on-surface-variant">
                Total Spins
              </p>
              <p className="text-lg font-bold font-mono text-on-surface tabular-nums mt-0.5">
                {totalSpins.toLocaleString()}
              </p>
            </div>
            <div className="studio-well py-2.5 px-3">
              <p className="text-[10px] font-mono uppercase tracking-wider text-on-surface-variant">
                Winners
              </p>
              <p className="text-lg font-bold font-mono text-secondary tabular-nums mt-0.5">
                {winnerHistory.length.toLocaleString()}
              </p>
            </div>
            <div className="studio-well py-2.5 px-3">
              <p className="text-[10px] font-mono uppercase tracking-wider text-on-surface-variant">
                Latest
              </p>
              <p
                className="text-lg font-bold text-primary truncate mt-0.5"
                title={winnerHistory[0]?.name || 'None'}
              >
                {winnerHistory[0]?.name || '—'}
              </p>
            </div>
          </div>
        </div>
      </section>
    </m.div>
  );
}
