import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { m, AnimatePresence } from 'motion/react';
import {
  Check,
  Download,
  Eye,
  EyeOff,
  Gauge,
  Gift,
  Hand,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
  UserX,
} from 'lucide-react';
import { Contestant, PrizeItem, SavedRoster, Settings, WinnerHistoryEntry } from '../types';
import { useSoundEffects } from '../hooks/useSoundEffects';
import { useConfetti } from '../hooks/useConfetti';
import { copyToClipboard, createActivity } from '../utils';
import { parseWeightedNames } from '../grouping';
import { WheelSegment, computeWheelSegments } from '../lib/wheelMath';
import { downloadCsv } from '../lib/csv';
import { DrawReceipt, createDrawReceipt, formatReceiptForChat } from '../lib/fairness';
import { generateId } from '../lib/random';
import { useTransientFlag } from '../hooks/useTransientFlag';
import RosterBar from './ui/RosterBar';
import PhysicsWheelCanvas, { PhysicsWheelHandle } from './wheel/PhysicsWheelCanvas';

interface WheelViewProps {
  contestants: Contestant[];
  prizes: PrizeItem[];
  winnerHistory: WinnerHistoryEntry[];
  totalSpins: number;
  rosters: SavedRoster[];
  settings: Settings;
  onAddContestant: (name: string, weight?: number) => void;
  onAddContestants: (entries: Array<{ name: string; weight?: number }>) => void;
  onUpdateWeight: (id: string, weight: number) => void;
  onToggleAbsent: (id: string) => void;
  onRestoreEliminated: () => void;
  onDeleteContestant: (id: string) => void;
  onClearContestants: () => void;
  onReplaceContestants: (names: string[], label: string) => void;
  onAddPrize: (title: string, quantity: number) => void;
  onDeletePrize: (id: string) => void;
  onResetPrizes: () => void;
  onSaveRoster: (name: string, members: string[]) => void;
  onDeleteRoster: (id: string) => void;
  onRecordWin: (params: {
    winnerId: string;
    winnerName: string;
    removeAfterDraw: boolean;
    prizeId?: string;
    prizeTitle?: string;
    receiptDigest?: string;
    activity: ReturnType<typeof createActivity>;
  }) => void;
}

interface PendingOutcome {
  segment: WheelSegment;
  prize?: PrizeItem;
  receipt: DrawReceipt | null;
}

const SAMPLE_CLASS = [
  'Maya Lin',
  'Devon Brooks',
  'Priya Nair',
  'Liam O’Connor',
  'Sofia Alvarez',
  'Kenji Sato',
  'Amara Okafor',
  'Noah Kim',
  'Elena Rossi',
  'Marcus Grant',
  'Chloe Dubois',
  'Tariq Hassan',
];

export default function WheelView({
  contestants,
  prizes,
  winnerHistory,
  totalSpins,
  rosters,
  settings,
  onAddContestant,
  onAddContestants,
  onUpdateWeight,
  onToggleAbsent,
  onRestoreEliminated,
  onDeleteContestant,
  onClearContestants,
  onReplaceContestants,
  onAddPrize,
  onDeletePrize,
  onResetPrizes,
  onSaveRoster,
  onDeleteRoster,
  onRecordWin,
}: WheelViewProps) {
  const [newItemName, setNewItemName] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [prizeTitle, setPrizeTitle] = useState('');
  const [prizeQty, setPrizeQty] = useState(1);
  const [isSpinning, setIsSpinning] = useState(false);
  const [pendingOutcome, setPendingOutcome] = useState<PendingOutcome | null>(null);
  const [autoAdvanceRemaining, setAutoAdvanceRemaining] = useState<number | null>(null);
  const [proofCopied, markProofCopied] = useTransientFlag();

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

  // Only active (non-absent, non-eliminated) contestants appear on the wheel
  const eligibleContestants = useMemo(
    () => contestants.filter((c) => !c.absent && !c.eliminated),
    [contestants]
  );
  const eliminatedCount = useMemo(
    () => contestants.filter((c) => c.eliminated).length,
    [contestants]
  );
  const segments = useMemo(
    () => computeWheelSegments(eligibleContestants),
    [eligibleContestants]
  );

  // Next unawarded prize in the queue
  const activePrize = useMemo(
    () => prizes.find((p) => p.awardedCount < p.quantity),
    [prizes]
  );

  const commitOutcome = useCallback(
    (outcome: PendingOutcome) => {
      const prizeLabel = outcome.prize?.title;
      onRecordWin({
        winnerId: outcome.segment.id,
        winnerName: outcome.segment.name,
        removeAfterDraw: settings.removeWinnerAfterDraw,
        prizeId: outcome.prize?.id,
        prizeTitle: prizeLabel,
        receiptDigest: outcome.receipt?.digest,
        activity: createActivity(
          'wheel',
          prizeLabel
            ? `Awarded "${prizeLabel}" to ${outcome.segment.name}`
            : `Spun "${outcome.segment.name}"`,
          'Wheel Mode'
        ),
      });
      setPendingOutcome(null);
      setAutoAdvanceRemaining(null);
      clearConfetti();
    },
    [onRecordWin, settings.removeWinnerAfterDraw, clearConfetti]
  );

  const handleAbsentAndRespin = useCallback(() => {
    if (!pendingOutcome) return;
    // Mark absent so they won't be picked again today, without awarding the prize or logging a win
    onToggleAbsent(pendingOutcome.segment.id);
    setPendingOutcome(null);
    setAutoAdvanceRemaining(null);
    clearConfetti();
    // Re-spin on next frame once absent contestant is filtered out
    setTimeout(() => {
      wheelRef.current?.launchSpin();
    }, 60);
  }, [pendingOutcome, onToggleAbsent, clearConfetti]);

  // Auto-advance commits the pending winner automatically when countdown finishes
  useEffect(() => {
    if (!pendingOutcome || settings.autoAdvanceSeconds <= 0) return;

    let remaining = settings.autoAdvanceSeconds;
    const interval = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(interval);
        commitOutcome(pendingOutcome);
        return;
      }
      setAutoAdvanceRemaining(remaining);
    }, 1000);

    return () => clearInterval(interval);
  }, [pendingOutcome, settings.autoAdvanceSeconds, commitOutcome]);

  useEffect(() => {
    if (!pendingOutcome) return;
    acceptBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        commitOutcome(pendingOutcome);
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [pendingOutcome, commitOutcome]);

  const triggerSpin = useCallback(() => {
    if (isSpinning || pendingOutcome || segments.length === 0) return;
    wheelRef.current?.launchSpin();
  }, [isSpinning, pendingOutcome, segments.length]);

  const handleSpinStart = useCallback(() => {
    setIsSpinning(true);
    setPendingOutcome(null);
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
      playWinnerFanfare();
      launchConfetti();

      const currentPrize = activePrize;
      const totalWeight = segments.reduce((sum, s) => sum + s.weight, 0);
      const poolSummary = `${segments.length} eligible entries (total weight ${totalWeight})`;

      setPendingOutcome({ segment: winner, prize: currentPrize, receipt: null });
      setAutoAdvanceRemaining(settings.autoAdvanceSeconds > 0 ? settings.autoAdvanceSeconds : null);

      void createDrawReceipt({
        id: generateId('rcpt'),
        mode: 'wheel',
        poolSummary,
        outcome: winner.name,
        prize: currentPrize?.title,
      }).then((receipt) => {
        setPendingOutcome((cur) =>
          cur && cur.segment.id === winner.id ? { ...cur, receipt } : cur
        );
      });
    },
    [activePrize, segments, settings.autoAdvanceSeconds, playWinnerFanfare, launchConfetti]
  );

  useEffect(() => {
    const onSpace = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || pendingOutcome) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(target.tagName)) return;
      e.preventDefault();
      triggerSpin();
    };
    window.addEventListener('keydown', onSpace);
    return () => window.removeEventListener('keydown', onSpace);
  }, [triggerSpin, pendingOutcome]);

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

  const handleAddPrizeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prizeTitle.trim()) return;
    onAddPrize(prizeTitle.trim(), prizeQty);
    setPrizeTitle('');
    setPrizeQty(1);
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

  const handleLoadSampleEvent = () => {
    onReplaceContestants(SAMPLE_CLASS, 'Sample Class (12)');
    if (prizes.length === 0) {
      onAddPrize('3rd Prize — Coffee Gift Card', 2);
      onAddPrize('2nd Prize — Wireless Earbuds', 1);
      onAddPrize('Grand Prize — Studio Headphones', 1);
    }
  };

  const handleExportWinners = () => {
    if (winnerHistory.length === 0) return;
    const rows: string[][] = [['Rank', 'Winner', 'Prize', 'Proof Hash', 'Timestamp']];
    winnerHistory.forEach((w, idx) => {
      rows.push([
        String(idx + 1),
        w.name,
        w.prize ?? '',
        w.receiptDigest ? `#${w.receiptDigest}` : '',
        new Date(w.timestamp).toISOString(),
      ]);
    });
    downloadCsv('wheel-winners.csv', rows);
  };

  const handleCopyProof = async () => {
    if (!pendingOutcome?.receipt) return;
    if (await copyToClipboard(formatReceiptForChat(pendingOutcome.receipt))) {
      markProofCopied();
    }
  };

  return (
    <m.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="grid grid-cols-1 lg:grid-cols-12 gap-7"
    >
      {/* Left Hardware Config Rack */}
      <section className="lg:col-span-4 space-y-5 wheel-sidebar">
        <div className="space-y-1">
          <h2 className="text-2xl font-extrabold tracking-tight text-on-surface font-headline">
            Wheel Deck
          </h2>
          <p className="text-on-surface-variant text-xs">
            Pause absent entries without deleting, or queue prizes for multi-round raffles.
          </p>
        </div>

        {/* Prize Queue Panel (Maya — Event MC) */}
        <div className="studio-panel p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
              <Gift className="w-3.5 h-3.5" aria-hidden="true" />
              Prize Queue ({prizes.length})
            </span>
            {prizes.some((p) => p.awardedCount > 0) && (
              <button
                type="button"
                onClick={onResetPrizes}
                className="text-[10px] font-mono font-bold uppercase tracking-wider text-on-surface-variant hover:text-primary cursor-pointer"
              >
                Reset Queue
              </button>
            )}
          </div>

          <form onSubmit={handleAddPrizeSubmit} className="flex gap-1.5">
            <input
              type="text"
              value={prizeTitle}
              onChange={(e) => setPrizeTitle(e.target.value)}
              placeholder="Add prize (e.g. Grand Prize)"
              aria-label="Prize title"
              className="studio-well flex-1 px-3 py-1.5 text-xs text-on-surface placeholder:text-on-surface-variant/55 outline-none focus:border-primary/50"
            />
            <input
              type="number"
              min={1}
              max={99}
              value={prizeQty}
              onChange={(e) => setPrizeQty(Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1)))}
              aria-label="Prize quantity"
              title="Quantity"
              className="studio-well w-12 px-2 py-1.5 text-xs font-mono text-center text-primary outline-none"
            />
            <button
              type="submit"
              disabled={!prizeTitle.trim()}
              aria-label="Add prize to queue"
              className="px-2.5 py-1.5 rounded bg-primary text-on-primary text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </form>

          {prizes.length > 0 && (
            <ul className="space-y-1.5 max-h-[130px] overflow-y-auto custom-scrollbar">
              {prizes.map((p) => {
                const isDone = p.awardedCount >= p.quantity;
                const isCurrent = activePrize?.id === p.id;
                return (
                  <li
                    key={p.id}
                    className={`studio-well px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                      isCurrent ? 'border-primary/50' : ''
                    } ${isDone ? 'opacity-50 line-through' : ''}`}
                  >
                    <span className="truncate font-medium text-on-surface">
                      {isCurrent && (
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-secondary mr-1.5 align-middle" />
                      )}
                      {p.title}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-[10px] text-primary">
                        {p.awardedCount}/{p.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeletePrize(p.id)}
                        aria-label={`Remove prize ${p.title}`}
                        className="text-on-surface-variant hover:text-error cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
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
                Entries ({eligibleContestants.length}/{contestants.length} active)
              </span>
              <div className="flex items-center gap-2">
                {eliminatedCount > 0 && (
                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={onRestoreEliminated}
                    className="inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase tracking-wider text-primary hover:brightness-110 disabled:opacity-40 cursor-pointer"
                    title="Restore all drawn winners back onto the wheel"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    Restore ({eliminatedCount})
                  </button>
                )}
                {contestants.length > 0 && (
                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={onClearContestants}
                    className="text-[10px] font-mono font-bold uppercase tracking-wider text-error/85 hover:text-error disabled:opacity-40 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-1 custom-scrollbar">
              {contestants.length === 0 ? (
                <div className="studio-well text-xs text-on-surface-variant/75 py-5 px-4 text-center space-y-3">
                  <p>No entries yet. Add names below or try a starter pack.</p>
                  <button
                    type="button"
                    onClick={handleLoadSampleEvent}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary/15 border border-primary/35 text-primary text-[11px] font-mono font-bold uppercase tracking-wider hover:bg-primary/25 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    Load Sample Raffle (12)
                  </button>
                </div>
              ) : (
                contestants.map((item) => {
                  const weight = item.weight ?? 1;
                  const inactive = Boolean(item.absent || item.eliminated);
                  return (
                    <div
                      key={item.id}
                      className={`studio-well flex items-center justify-between gap-2 px-3 py-2 ${
                        inactive ? 'opacity-45' : ''
                      }`}
                    >
                      <div className="min-w-0 flex-1 flex items-center gap-2">
                        <span
                          className={`font-medium text-sm truncate ${
                            inactive ? 'line-through text-on-surface-variant' : 'text-on-surface'
                          }`}
                          title={item.name}
                        >
                          {item.name}
                        </span>
                        {item.eliminated && (
                          <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-primary/15 text-primary shrink-0">
                            Won
                          </span>
                        )}
                        {item.absent && !item.eliminated && (
                          <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-white/10 text-on-surface-variant shrink-0">
                            Paused
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={isSpinning || Boolean(item.eliminated)}
                          onClick={() => onToggleAbsent(item.id)}
                          aria-label={item.absent ? `Restore ${item.name}` : `Pause ${item.name} (absent)`}
                          title={item.absent ? 'Include in wheel' : 'Mark absent / pause'}
                          className={`w-6 h-6 rounded border flex items-center justify-center disabled:opacity-30 cursor-pointer ${
                            item.absent
                              ? 'bg-secondary/15 border-secondary/40 text-secondary'
                              : 'bg-surface-container border-white/[0.06] text-on-surface-variant hover:text-primary'
                          }`}
                        >
                          {item.absent ? (
                            <EyeOff className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <Eye className="w-3 h-3" aria-hidden="true" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={isSpinning || weight <= 1 || inactive}
                          onClick={() => onUpdateWeight(item.id, weight - 1)}
                          aria-label={`Decrease weight for ${item.name}`}
                          className="w-6 h-6 rounded bg-surface-container border border-white/[0.06] flex items-center justify-center text-on-surface-variant hover:text-primary disabled:opacity-30 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" aria-hidden="true" />
                        </button>
                        <span
                          className={`text-xs font-mono font-bold min-w-[24px] text-center tabular-nums ${
                            weight > 1 ? 'text-primary' : 'text-on-surface-variant/70'
                          }`}
                        >
                          {weight}x
                        </span>
                        <button
                          type="button"
                          disabled={isSpinning || weight >= 100 || inactive}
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
                          title="Delete permanently"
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
              className="studio-well w-full p-3 text-on-surface placeholder:text-on-surface-variant/55 focus:ring-1 focus:ring-primary/50 focus:border-primary/50 min-h-[76px] resize-none outline-none text-sm custom-scrollbar disabled:opacity-50"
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
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-on-surface truncate">{h.name}</p>
                        {h.prize && (
                          <p className="text-[10px] font-mono text-primary truncate">{h.prize}</p>
                        )}
                      </div>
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

      {/* Right Precision Physics Stage (Tier 1 Focal Surface) */}
      <section className="lg:col-span-8 order-first lg:order-none studio-stage p-6 md:p-8 flex flex-col items-center justify-between wheel-stage min-h-[620px]">
        <div
          className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px] h-[420px] rounded-full blur-[110px] transition-all duration-700 ${
            isSpinning ? 'bg-secondary/20 scale-110' : 'bg-primary/10 scale-100'
          }`}
          aria-hidden="true"
        />
        <div className="sr-only" aria-live="assertive">
          {pendingOutcome ? `Winner selected: ${pendingOutcome.segment.name}` : ''}
        </div>

        <div className="w-full space-y-3 mb-4 relative z-10">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-on-surface-variant">
              Stage 01 // Physics Wheel
            </span>
            {segments.length === 0 ? (
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-primary bg-primary/10 border border-primary/30 px-2.5 py-0.5 rounded-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                Step 1: Add entries on left
              </span>
            ) : isSpinning ? (
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-secondary bg-secondary/15 border border-secondary/35 px-2.5 py-0.5 rounded-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-ping" />
                In Motion
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 rounded-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                Ready · {segments.length} on wheel
              </span>
            )}
          </div>

          {activePrize && (
            <div className="studio-well border-primary/35 px-4 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Gift className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span className="text-[10px] font-mono uppercase tracking-wider text-on-surface-variant shrink-0">
                  Now Drawing
                </span>
                <span className="text-sm font-bold text-primary truncate">{activePrize.title}</span>
              </div>
              <span className="text-xs font-mono font-bold text-on-surface-variant shrink-0">
                {activePrize.quantity - activePrize.awardedCount} left
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
        </div>

        {/* Winner Overlay Dialog with Accept vs Absent/Re-Spin + SHA-256 Proof */}
        <AnimatePresence>
          {pendingOutcome && (
            <m.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="wheel-winner-title"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs rounded-lg"
            >
              <div className="studio-panel bg-surface-container-high border-primary/40 px-7 py-6 text-center max-w-sm w-full space-y-4">
                <div className="w-12 h-12 rounded-full bg-primary/15 border border-primary/40 text-primary flex items-center justify-center mx-auto">
                  <Star className="w-6 h-6 fill-primary" aria-hidden="true" />
                </div>
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-secondary">
                    {pendingOutcome.prize ? pendingOutcome.prize.title : 'Selected Outcome'}
                  </span>
                  <h3
                    id="wheel-winner-title"
                    className="text-3xl font-black text-primary font-headline mt-1 tracking-tight break-words"
                  >
                    {pendingOutcome.segment.name}
                  </h3>
                </div>

                {pendingOutcome.receipt && (
                  <div className="studio-well px-3 py-2 flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="inline-flex items-center gap-1.5 text-emerald-400 truncate">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      #{pendingOutcome.receipt.digest}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyProof()}
                      className="text-primary hover:underline shrink-0 cursor-pointer inline-flex items-center gap-1"
                    >
                      {proofCopied ? <Check className="w-3 h-3" aria-hidden="true" /> : null}
                      {proofCopied ? 'Copied' : 'Copy Proof'}
                    </button>
                  </div>
                )}

                {autoAdvanceRemaining !== null && autoAdvanceRemaining > 0 && (
                  <p className="text-primary/80 text-[11px] font-mono uppercase tracking-wider">
                    Auto-accepting in {autoAdvanceRemaining}s
                  </p>
                )}

                <div className="space-y-2 pt-1">
                  <button
                    ref={acceptBtnRef}
                    type="button"
                    onClick={() => commitOutcome(pendingOutcome)}
                    className="studio-btn-primary w-full py-2.5 text-xs uppercase tracking-widest"
                  >
                    {pendingOutcome.prize ? 'Accept & Award Prize' : 'Accept Outcome'}
                  </button>
                  {segments.length > 1 && (
                    <button
                      type="button"
                      onClick={handleAbsentAndRespin}
                      className="w-full py-2 rounded-md border border-white/[0.12] bg-surface-container text-on-surface-variant hover:text-secondary hover:border-secondary/40 text-xs font-mono font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                      Absent — Pause &amp; Re-Spin
                    </button>
                  )}
                </div>
              </div>
            </m.div>
          )}
        </AnimatePresence>

        <div className="w-full flex flex-col items-center justify-center my-2 relative z-10">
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
          {!isSpinning && !pendingOutcome && segments.length > 0 && (
            <div className="mt-2 studio-hint pointer-events-none">
              <Hand className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Drag &amp; flick rim to spin manually, or press Space</span>
            </div>
          )}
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
              disabled={isSpinning || Boolean(pendingOutcome) || segments.length === 0}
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
