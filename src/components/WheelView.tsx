import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { m, AnimatePresence } from 'motion/react';
import {
  Download,
  Minus,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { Contestant, SavedRoster, Settings, WheelTheme, WinnerHistoryEntry } from '../types';
import { useSoundEffects } from '../hooks/useSoundEffects';
import { useConfetti } from '../hooks/useConfetti';
import { createActivity, prefersReducedMotion } from '../utils';
import { parseWeightedNames } from '../grouping';
import { pickWeightedIndex } from '../lib/random';
import { computeTargetRotation, computeWheelSegments, getSegmentAtRotation } from '../lib/wheelMath';
import { downloadCsv } from '../lib/csv';
import RosterBar from './ui/RosterBar';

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
  onRecordWin: (winnerId: string, winnerName: string, removeAfterDraw: boolean, activity: ReturnType<typeof createActivity>) => void;
}

const SPIN_DURATION_MS = 4200;
const REDUCED_SPIN_MS = 180;

const THEME_PALETTES: Record<WheelTheme, { fills: string[]; text: string; stroke: string }> = {
  obsidian: {
    fills: ['#201f1f', '#2b2927', '#252321', '#312d28'],
    text: '#e8dec8',
    stroke: '#131313',
  },
  carnival: {
    fills: ['#9a3412', '#115e59', '#9f1239', '#1e40af', '#854d0e', '#5b21b6'],
    text: '#fefce8',
    stroke: '#131313',
  },
  contrast: {
    fills: ['#111827', '#facc15', '#1d4ed8', '#f8fafc'],
    text: '#f8fafc',
    stroke: '#09090b',
  },
};

// Matches CSS cubic-bezier(0.1, 0.8, 0.1, 1) closely for physics-synced peg tick audio
function easeOutWheel(t: number): number {
  return 1 - Math.pow(1 - t, 3.6);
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
  const [spinDurationMs, setSpinDurationMs] = useState(SPIN_DURATION_MS);
  const [rotation, setRotation] = useState(0);
  const [selectedWinner, setSelectedWinner] = useState<string | null>(null);
  const [autoAdvanceRemaining, setAutoAdvanceRemaining] = useState<number | null>(null);

  const spinTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickRafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const acceptBtnRef = useRef<HTMLButtonElement | null>(null);

  const { playTick, playWinnerFanfare } = useSoundEffects({
    soundEnabled: settings.soundEnabled,
  });
  const { launchConfetti, clearConfetti } = useConfetti({
    confettiEnabled: settings.confettiEnabled,
  });

  const segments = useMemo(() => computeWheelSegments(contestants), [contestants]);
  const palette = THEME_PALETTES[settings.wheelTheme] ?? THEME_PALETTES.obsidian;

  // Cancel any in-flight spin or tick animation on unmount
  useEffect(() => {
    return () => {
      if (spinTimerRef.current) {
        clearTimeout(spinTimerRef.current);
        spinTimerRef.current = null;
      }
      if (tickRafRef.current !== null) {
        cancelAnimationFrame(tickRafRef.current);
        tickRafRef.current = null;
      }
    };
  }, []);

  // Auto-advance winner overlay countdown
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

  // Focus accept button and allow Escape to dismiss winner dialog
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

  const handleSpin = useCallback(() => {
    if (isSpinning || segments.length === 0) return;

    const weights = segments.map((s) => s.weight);
    const winningIndex = pickWeightedIndex(weights);
    const winningSegment = segments[winningIndex];
    if (!winningSegment) return;

    const reduced = prefersReducedMotion();
    const duration = reduced ? REDUCED_SPIN_MS : SPIN_DURATION_MS;
    const startRotation = rotation;
    const targetRotation = computeTargetRotation(startRotation, winningSegment, reduced ? 1 : 6);

    setSpinDurationMs(duration);
    setIsSpinning(true);
    setSelectedWinner(null);
    setRotation(targetRotation);

    // Physics-synced peg tick loop: ticks whenever a new wedge crosses 12 o'clock
    if (!reduced && settings.soundEnabled && segments.length > 1) {
      const startTime = performance.now();
      let lastSegId = getSegmentAtRotation(startRotation, segments)?.id;
      const deltaAngle = targetRotation - startRotation;

      const loop = (now: number) => {
        const t = Math.min(1, (now - startTime) / duration);
        const currentAngle = startRotation + deltaAngle * easeOutWheel(t);
        const currentSeg = getSegmentAtRotation(currentAngle, segments);
        if (currentSeg && currentSeg.id !== lastSegId) {
          lastSegId = currentSeg.id;
          // Subtle pitch drop as the wheel slows down
          playTick(1.15 - t * 0.35);
        }
        if (t < 1) {
          tickRafRef.current = requestAnimationFrame(loop);
        } else {
          tickRafRef.current = null;
        }
      };
      tickRafRef.current = requestAnimationFrame(loop);
    }

    const shouldRemove = settings.removeWinnerAfterDraw;
    spinTimerRef.current = setTimeout(() => {
      spinTimerRef.current = null;
      if (tickRafRef.current !== null) {
        cancelAnimationFrame(tickRafRef.current);
        tickRafRef.current = null;
      }
      setIsSpinning(false);
      setSelectedWinner(winningSegment.name);
      setAutoAdvanceRemaining(settings.autoAdvanceSeconds > 0 ? settings.autoAdvanceSeconds : null);
      playWinnerFanfare();
      launchConfetti();
      onRecordWin(
        winningSegment.id,
        winningSegment.name,
        shouldRemove,
        createActivity('wheel', `Spun "${winningSegment.name}"`, 'Wheel Mode')
      );
    }, duration);
  }, [
    isSpinning,
    segments,
    rotation,
    settings.soundEnabled,
    settings.removeWinnerAfterDraw,
    settings.autoAdvanceSeconds,
    playTick,
    playWinnerFanfare,
    launchConfetti,
    onRecordWin,
  ]);

  // Spacebar shortcut to spin when not focused inside an input/textarea/button
  useEffect(() => {
    const onSpace = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || selectedWinner) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(target.tagName)) return;
      e.preventDefault();
      handleSpin();
    };
    window.addEventListener('keydown', onSpace);
    return () => window.removeEventListener('keydown', onSpace);
  }, [handleSpin, selectedWinner]);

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

  const getSliceTextColor = (fill: string) => {
    if (fill === '#facc15' || fill === '#f8fafc') return '#131313';
    return palette.text;
  };

  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="grid grid-cols-1 lg:grid-cols-12 gap-8"
    >
      <section className="lg:col-span-4 space-y-6 wheel-sidebar">
        <div className="space-y-1.5">
          <h2 className="text-3xl font-extrabold tracking-tight text-primary font-headline">
            Wheel Config
          </h2>
          <p className="text-on-surface-variant text-sm">
            Add names or use <code className="text-primary/90 font-mono text-xs">Name * 3</code> for weighted odds.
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

        <div className="bg-surface-container rounded-xl p-6 space-y-6 shadow-xl border border-white/5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="block text-xs font-bold uppercase tracking-widest text-primary">
                Active Contestants ({contestants.length})
              </span>
              {contestants.length > 0 && (
                <button
                  type="button"
                  disabled={isSpinning}
                  onClick={onClearContestants}
                  className="text-[11px] font-bold uppercase tracking-widest text-error/85 hover:text-error px-2 py-1 rounded disabled:opacity-40 cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>

            <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1 custom-scrollbar">
              {contestants.length === 0 ? (
                <div className="text-sm text-on-surface-variant/65 py-6 text-center border border-dashed border-outline-variant/25 rounded-lg">
                  No active contestants. Add one below or load a roster.
                </div>
              ) : (
                contestants.map((item) => {
                  const weight = item.weight ?? 1;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-surface-container-lowest hover:bg-surface-container-lowest/80 rounded-lg group border border-white/5 transition-all"
                    >
                      <span className="font-medium text-on-surface text-sm truncate flex-1" title={item.name}>
                        {item.name}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={isSpinning || weight <= 1}
                          onClick={() => onUpdateWeight(item.id, weight - 1)}
                          aria-label={`Decrease weight for ${item.name}`}
                          className="w-6 h-6 rounded bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-primary disabled:opacity-30 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" aria-hidden="true" />
                        </button>
                        <span
                          className={`text-xs font-mono font-bold min-w-[24px] text-center ${
                            weight > 1 ? 'text-primary' : 'text-on-surface-variant/70'
                          }`}
                          title={`Weight: ${weight}x`}
                        >
                          {weight}x
                        </span>
                        <button
                          type="button"
                          disabled={isSpinning || weight >= 100}
                          onClick={() => onUpdateWeight(item.id, weight + 1)}
                          aria-label={`Increase weight for ${item.name}`}
                          className="w-6 h-6 rounded bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-primary disabled:opacity-30 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={isSpinning}
                          onClick={() => onDeleteContestant(item.id)}
                          className="text-error/75 hover:text-error transition-opacity disabled:opacity-30 cursor-pointer p-1 rounded hover:bg-error/10 ml-1"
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

          <form onSubmit={handleAddItem} className="pt-2 border-t border-outline-variant/10">
            <div className="relative">
              <input
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                disabled={isSpinning}
                className="w-full bg-surface-container-lowest border border-outline-variant/15 rounded-lg py-3.5 pl-4 pr-14 text-on-surface placeholder:text-on-surface-variant/60 focus:ring-1 focus:ring-primary/40 focus:border-primary/40 outline-none text-sm transition-all disabled:opacity-50"
                placeholder="Add a name (or Alice * 2)..."
                aria-label="Add a contestant name"
                type="text"
              />
              <button
                type="submit"
                disabled={isSpinning || !newItemName.trim()}
                aria-label="Add contestant"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-gradient-to-br from-primary to-primary-container text-on-primary flex items-center justify-center shadow-lg active:scale-90 transition-transform disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </form>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label
                htmlFor="wheel-bulk"
                className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant/75"
              >
                Paste many or import
              </label>
              <button
                type="button"
                disabled={isSpinning}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-primary hover:brightness-110 disabled:opacity-40 cursor-pointer"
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
              className="w-full bg-surface-container-lowest border border-outline-variant/15 rounded-lg p-3.5 text-on-surface placeholder:text-on-surface-variant/60 focus:ring-1 focus:ring-primary/40 focus:border-primary/40 min-h-[88px] resize-none outline-none text-sm transition-all custom-scrollbar disabled:opacity-50"
              placeholder="One name per line, or comma-separated..."
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-on-surface-variant/65">
                {bulkEntries.length} {bulkEntries.length === 1 ? 'entry' : 'entries'} ready
              </span>
              <button
                type="button"
                onClick={handleBulkAdd}
                disabled={isSpinning || bulkEntries.length === 0}
                className="px-4 py-1.5 rounded-full bg-surface-container-highest text-primary text-xs font-bold uppercase tracking-widest border border-primary/15 hover:bg-surface-variant transition-colors disabled:opacity-40 cursor-pointer"
              >
                Add all
              </button>
            </div>
          </div>
        </div>

        <div className="bg-surface-container-low rounded-xl p-6 space-y-4 border border-white/5 shadow-lg">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-widest text-primary">
              Winner History ({winnerHistory.length})
            </h3>
            {winnerHistory.length > 0 && (
              <button
                type="button"
                onClick={handleExportWinners}
                className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant hover:text-primary cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                CSV
              </button>
            )}
          </div>
          <div className="space-y-3 max-h-[200px] overflow-y-auto pr-1 custom-scrollbar">
            {winnerHistory.length === 0 ? (
              <div className="text-xs text-on-surface-variant/60 py-2">No spins yet.</div>
            ) : (
              winnerHistory.map((h, i) => {
                const timeStr = new Date(h.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <div
                    key={h.id}
                    className="flex items-center gap-3.5 border-b border-outline-variant/10 pb-2.5 last:border-b-0"
                  >
                    <div
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        i === 0
                          ? 'bg-secondary animate-pulse shadow-[0_0_8px_rgba(234,107,30,0.6)]'
                          : 'bg-primary/40'
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-on-surface truncate">{h.name}</p>
                      <p className="text-[10px] text-on-surface-variant/60">{timeStr}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      <section className="lg:col-span-8 order-first lg:order-none flex flex-col items-center justify-center min-h-[580px] relative wheel-stage">
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none" aria-hidden="true">
          <div className="w-96 h-96 bg-primary/5 rounded-full blur-[140px]" />
        </div>

        <div className="sr-only" aria-live="assertive">
          {selectedWinner ? `Winner selected: ${selectedWinner}` : ''}
        </div>

        <AnimatePresence>
          {selectedWinner && (
            <m.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="wheel-winner-title"
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.85, opacity: 0 }}
              className="absolute z-40 bg-[#131313]/95 backdrop-blur-md px-10 py-8 rounded-xl border-2 border-primary/30 text-center shadow-[0_20px_50px_rgba(0,0,0,0.85)] max-w-sm w-full mx-4"
            >
              <div className="w-12 h-12 rounded-full bg-primary/15 text-primary flex items-center justify-center mx-auto mb-4">
                <Star className="w-6 h-6 fill-primary" aria-hidden="true" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-secondary">
                Winner
              </span>
              <h3
                id="wheel-winner-title"
                className="text-3xl font-black text-primary font-headline mt-1 tracking-tight break-words"
              >
                {selectedWinner}
              </h3>
              <p className="text-on-surface-variant text-xs mt-3 leading-relaxed">
                The wheel has stopped.
              </p>
              {autoAdvanceRemaining !== null && autoAdvanceRemaining > 0 && (
                <p className="text-primary/80 text-[10px] mt-2 font-bold uppercase tracking-[0.2em]">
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
                className="mt-6 px-6 py-2.5 bg-primary text-on-primary font-bold rounded-full text-xs uppercase tracking-widest hover:brightness-110 active:scale-95 transition-all cursor-pointer"
              >
                Accept Outcome
              </button>
            </m.div>
          )}
        </AnimatePresence>

        <div className="w-full mb-8 flex justify-between items-end">
          <div className="space-y-1">
            <span className="text-secondary font-bold text-xs uppercase tracking-widest block">
              Live Session
            </span>
            <h3 className="text-3xl md:text-4xl font-extrabold tracking-tighter text-on-surface font-headline">
              Spin the Wheel
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-4 py-1.5 rounded-full bg-surface-container-highest/80 text-[10px] font-bold uppercase tracking-widest border border-outline-variant/15 text-on-surface">
              {contestants.length} {contestants.length === 1 ? 'Entry' : 'Entries'}
            </span>
          </div>
        </div>

        <div className="relative w-full max-w-[440px] aspect-square flex items-center justify-center mb-14">
          {/* Top 12 o'clock pointer */}
          <div
            className="absolute -top-4 left-1/2 -translate-x-1/2 z-20 drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)] pointer-events-none"
            aria-hidden="true"
          >
            <svg width="36" height="36" viewBox="0 0 36 36">
              <polygon points="18,32 4,6 32,6" fill="#f2ca50" stroke="#131313" strokeWidth="2.5" />
            </svg>
          </div>

          <div className="w-full h-full rounded-full border-[10px] border-surface-container shadow-[0_0_60px_rgba(0,0,0,0.65)] overflow-hidden relative">
            <div
              className="w-full h-full rounded-full relative"
              style={{
                transform: `rotate(${rotation}deg)`,
                transition: isSpinning
                  ? `transform ${spinDurationMs}ms cubic-bezier(0.1, 0.8, 0.1, 1)`
                  : 'none',
              }}
            >
              {segments.length === 0 ? (
                <div className="absolute inset-0 flex items-center justify-center bg-surface-container">
                  <span className="text-on-surface-variant/50 font-bold uppercase tracking-widest text-sm">
                    No contestants
                  </span>
                </div>
              ) : (
                <svg viewBox="0 0 400 400" className="w-full h-full" role="img" aria-label={`Lottery wheel with ${segments.length} entries`}>
                  {segments.length === 1 ? (
                    <g>
                      <circle
                        cx="200"
                        cy="200"
                        r="200"
                        fill={palette.fills[0]}
                        stroke={palette.stroke}
                        strokeWidth="2"
                      />
                      <text
                        x="200"
                        y="115"
                        fill={getSliceTextColor(palette.fills[0])}
                        fontSize="16"
                        fontWeight="700"
                        letterSpacing="0.06em"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        className="select-none uppercase"
                      >
                        {segments[0].name.length > 16
                          ? `${segments[0].name.slice(0, 14)}…`
                          : segments[0].name}
                      </text>
                    </g>
                  ) : (
                    segments.map((seg, index) => {
                      const fill = palette.fills[index % palette.fills.length];
                      const radStart = (Math.PI * (seg.startAngle - 90)) / 180;
                      const radEnd = (Math.PI * (seg.endAngle - 90)) / 180;
                      const x1 = 200 + 200 * Math.cos(radStart);
                      const y1 = 200 + 200 * Math.sin(radStart);
                      const x2 = 200 + 200 * Math.cos(radEnd);
                      const y2 = 200 + 200 * Math.sin(radEnd);
                      const largeArcFlag = seg.sweepAngle > 180 ? 1 : 0;
                      const pathData = `M 200 200 L ${x1} ${y1} A 200 200 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;

                      const radText = (Math.PI * (seg.midAngle - 90)) / 180;
                      const tx = 200 + 122 * Math.cos(radText);
                      const ty = 200 + 122 * Math.sin(radText);

                      return (
                        <g key={seg.id}>
                          <path d={pathData} fill={fill} stroke={palette.stroke} strokeWidth="2" />
                          {seg.sweepAngle >= 8 && (
                            <text
                              x={tx}
                              y={ty}
                              transform={`rotate(${seg.midAngle}, ${tx}, ${ty})`}
                              fill={getSliceTextColor(fill)}
                              fontSize={segments.length > 14 ? '9' : segments.length > 8 ? '10' : '12'}
                              fontWeight="700"
                              letterSpacing="0.06em"
                              textAnchor="middle"
                              dominantBaseline="middle"
                              className="select-none uppercase"
                            >
                              {seg.name.length > 12 ? `${seg.name.slice(0, 10)}…` : seg.name}
                            </text>
                          )}
                        </g>
                      );
                    })
                  )}
                </svg>
              )}

              {segments.length > 0 && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-20 h-20 rounded-full bg-background border-4 border-surface-container-highest shadow-inner flex items-center justify-center z-10">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#f2ca50] to-[#d4af37] shadow-[0_0_20px_rgba(242,202,80,0.45)]" />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="absolute -bottom-7 z-30">
            <button
              type="button"
              onClick={handleSpin}
              disabled={isSpinning || segments.length === 0}
              className="px-10 py-4 rounded-xl text-on-primary font-bold text-base shadow-[0_15px_30px_rgba(0,0,0,0.55)] hover:scale-105 active:scale-95 transition-all flex items-center gap-2.5 cursor-pointer select-none bg-gradient-to-br from-primary to-primary-container disabled:opacity-40 disabled:pointer-events-none"
            >
              <RefreshCw
                className={`w-5 h-5 ${isSpinning ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {isSpinning ? 'SPINNING...' : 'SPIN WHEEL'}
            </button>
          </div>
        </div>

        <p className="text-[11px] text-on-surface-variant/50 mb-6 hidden sm:block">
          Tip: Press <kbd className="px-1.5 py-0.5 rounded bg-surface-container-high font-mono text-primary">Space</kbd> to spin
        </p>

        <div className="grid grid-cols-3 gap-6 w-full max-w-xl text-center border-t border-outline-variant/15 pt-8">
          <div>
            <p className="text-on-surface-variant text-[10px] font-bold uppercase tracking-widest mb-1.5">
              Total Spins
            </p>
            <p className="text-2xl font-bold font-mono text-on-surface">
              {totalSpins.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-on-surface-variant text-[10px] font-bold uppercase tracking-widest mb-1.5">
              Winners
            </p>
            <p className="text-2xl font-bold font-mono text-secondary">
              {winnerHistory.length.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-on-surface-variant text-[10px] font-bold uppercase tracking-widest mb-1.5">
              Recent Win
            </p>
            <p
              className="text-2xl font-bold text-on-surface truncate px-2"
              title={winnerHistory[0]?.name || 'None'}
            >
              {winnerHistory[0]?.name || 'N/A'}
            </p>
          </div>
        </div>
      </section>
    </m.div>
  );
}
