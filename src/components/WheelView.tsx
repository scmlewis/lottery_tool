import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { m, AnimatePresence } from 'motion/react';
import {
  ArrowCounterClockwise,
  ArrowsClockwise,
  Check,
  DownloadSimple,
  Eye,
  EyeSlash,
  Gauge,
  Gift,
  HandGrabbing,
  Minus,
  Plus,
  ShieldCheck,
  Sparkle,
  Trash,
  Trophy,
  UploadSimple,
  UserMinus,
} from '@phosphor-icons/react';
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
import Switch from './ui/Switch';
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
  onToggleRemoveWinner: (checked: boolean) => void;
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
  onToggleRemoveWinner,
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
    onToggleAbsent(pendingOutcome.segment.id);
    setPendingOutcome(null);
    setAutoAdvanceRemaining(null);
    clearConfetti();
    setTimeout(() => {
      wheelRef.current?.launchSpin();
    }, 60);
  }, [pendingOutcome, onToggleAbsent, clearConfetti]);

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
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="display-root grid grid-cols-1 lg:grid-cols-12 gap-7 items-start"
    >
      {/* Left Configuration Column */}
      <section className="lg:col-span-4 space-y-5 wheel-sidebar">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-on-surface">Physics wheel</h1>
          <p className="text-on-surface-variant text-xs leading-relaxed">
            Pause absent entries without deleting, or queue prizes for multi-round raffles.
          </p>
        </div>

        {/* Prize Queue */}
        <div className="studio-panel p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-on-surface flex items-center gap-1.5">
              <Gift size={15} weight="regular" className="text-primary" aria-hidden="true" />
              Prize queue
              <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                ({prizes.length})
              </span>
            </span>
            {prizes.some((p) => p.awardedCount > 0) && (
              <button
                type="button"
                onClick={onResetPrizes}
                className="text-xs font-medium text-on-surface-variant hover:text-primary cursor-pointer transition-colors"
              >
                Reset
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
              className="input-field flex-1 px-3 py-1.5 text-xs"
            />
            <input
              type="number"
              min={1}
              max={99}
              value={prizeQty}
              onChange={(e) =>
                setPrizeQty(Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1)))
              }
              aria-label="Prize quantity"
              title="Quantity"
              className="input-field w-12 px-2 py-1.5 text-xs font-mono text-center text-primary tabular-nums"
            />
            <button
              type="submit"
              disabled={!prizeTitle.trim()}
              aria-label="Add prize to queue"
              className="btn-primary px-2.5 py-1.5"
            >
              <Plus size={14} weight="bold" aria-hidden="true" />
            </button>
          </form>

          {prizes.length > 0 && (
            <ul className="space-y-1.5 max-h-[132px] overflow-y-auto custom-scrollbar">
              {prizes.map((p) => {
                const isDone = p.awardedCount >= p.quantity;
                const isCurrent = activePrize?.id === p.id;
                return (
                  <li
                    key={p.id}
                    className={`studio-well px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                      isCurrent ? 'border-primary/40' : ''
                    } ${isDone ? 'opacity-45 line-through' : ''}`}
                  >
                    <span className="truncate font-medium text-on-surface flex items-center gap-2">
                      {isCurrent && (
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                      )}
                      <span className="truncate">{p.title}</span>
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                        {p.awardedCount}/{p.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeletePrize(p.id)}
                        aria-label={`Remove prize ${p.title}`}
                        className="text-on-surface-variant/70 hover:text-error cursor-pointer transition-colors"
                      >
                        <Trash size={13} weight="regular" aria-hidden="true" />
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

        {/* Entries Panel */}
        <div className="studio-panel p-5 space-y-5">
          <div className="pb-4 border-b border-white/[0.06]">
            <Switch
              id="wheel-auto-remove"
              label="Auto-remove drawn entries"
              description="Remove winners from the wheel after each draw so they are not picked twice."
              checked={settings.removeWinnerAfterDraw}
              onChange={onToggleRemoveWinner}
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-on-surface">
                Entries{' '}
                <span className="font-mono text-on-surface-variant tabular-nums">
                  ({eligibleContestants.length}/{contestants.length})
                </span>
              </span>
              <div className="flex items-center gap-2.5">
                {eliminatedCount > 0 && (
                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={onRestoreEliminated}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:brightness-110 disabled:opacity-40 cursor-pointer"
                    title="Restore all drawn winners back onto the wheel"
                  >
                    <ArrowCounterClockwise size={13} weight="bold" aria-hidden="true" />
                    Restore ({eliminatedCount})
                  </button>
                )}
                {contestants.length > 0 && (
                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={onClearContestants}
                    className="text-xs font-medium text-error/85 hover:text-error disabled:opacity-40 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-1 custom-scrollbar">
              {contestants.length === 0 ? (
                <div className="studio-well text-xs text-on-surface-variant py-6 px-4 text-center space-y-3">
                  <p>No entries yet. Add names below or load a sample raffle.</p>
                  <button
                    type="button"
                    onClick={handleLoadSampleEvent}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Sparkle size={14} weight="regular" className="text-primary" aria-hidden="true" />
                    Load sample raffle (12)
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
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-primary/15 text-primary shrink-0">
                            Won
                          </span>
                        )}
                        {item.absent && !item.eliminated && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.07] text-on-surface-variant shrink-0">
                            Paused
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={isSpinning || Boolean(item.eliminated)}
                          onClick={() => onToggleAbsent(item.id)}
                          aria-label={
                            item.absent ? `Restore ${item.name}` : `Pause ${item.name} (absent)`
                          }
                          title={item.absent ? 'Include in wheel' : 'Mark absent / pause'}
                          className={`w-6 h-6 rounded-md border flex items-center justify-center disabled:opacity-30 cursor-pointer transition-colors ${
                            item.absent
                              ? 'bg-secondary/15 border-secondary/40 text-secondary'
                              : 'bg-surface-container border-white/[0.06] text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          {item.absent ? (
                            <EyeSlash size={13} weight="regular" aria-hidden="true" />
                          ) : (
                            <Eye size={13} weight="regular" aria-hidden="true" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={isSpinning || weight <= 1 || inactive}
                          onClick={() => onUpdateWeight(item.id, weight - 1)}
                          aria-label={`Decrease weight for ${item.name}`}
                          className="w-6 h-6 rounded-md bg-surface-container border border-white/[0.06] flex items-center justify-center text-on-surface-variant hover:text-on-surface disabled:opacity-30 cursor-pointer"
                        >
                          <Minus size={12} weight="bold" aria-hidden="true" />
                        </button>
                        <span
                          className={`text-xs font-mono font-medium min-w-[24px] text-center tabular-nums ${
                            weight > 1 ? 'text-primary' : 'text-on-surface-variant'
                          }`}
                        >
                          {weight}x
                        </span>
                        <button
                          type="button"
                          disabled={isSpinning || weight >= 100 || inactive}
                          onClick={() => onUpdateWeight(item.id, weight + 1)}
                          aria-label={`Increase weight for ${item.name}`}
                          className="w-6 h-6 rounded-md bg-surface-container border border-white/[0.06] flex items-center justify-center text-on-surface-variant hover:text-on-surface disabled:opacity-30 cursor-pointer"
                        >
                          <Plus size={12} weight="bold" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={isSpinning}
                          onClick={() => onDeleteContestant(item.id)}
                          className="text-on-surface-variant/70 hover:text-error disabled:opacity-30 cursor-pointer p-1 rounded hover:bg-error/10 ml-0.5 transition-colors"
                          title="Delete permanently"
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash size={14} weight="regular" aria-hidden="true" />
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
                className="input-field w-full py-2.5 pl-3.5 pr-11 text-sm disabled:opacity-50"
                placeholder="Add a name (or Alice * 2)..."
                aria-label="Add a contestant name"
                type="text"
              />
              <button
                type="submit"
                disabled={isSpinning || !newItemName.trim()}
                aria-label="Add contestant"
                className="btn-primary absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7"
              >
                <Plus size={14} weight="bold" aria-hidden="true" />
              </button>
            </div>
          </form>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="wheel-bulk" className="block text-xs font-medium text-on-surface-variant">
                Bulk paste or import
              </label>
              <button
                type="button"
                disabled={isSpinning}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:brightness-110 disabled:opacity-40 cursor-pointer"
              >
                <UploadSimple size={13} weight="bold" aria-hidden="true" />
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
              className="input-field w-full p-3 min-h-[76px] resize-none text-sm custom-scrollbar disabled:opacity-50"
              placeholder="One name per line, or comma-separated..."
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-mono text-on-surface-variant tabular-nums">
                {bulkEntries.length} ready
              </span>
              <button
                type="button"
                onClick={handleBulkAdd}
                disabled={isSpinning || bulkEntries.length === 0}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                Add all
              </button>
            </div>
          </div>
        </div>

        {/* Winner Log */}
        <div className="studio-panel p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-medium text-on-surface">
              Winner log{' '}
              <span className="font-mono text-on-surface-variant tabular-nums">
                ({winnerHistory.length})
              </span>
            </h2>
            {winnerHistory.length > 0 && (
              <button
                type="button"
                onClick={handleExportWinners}
                className="inline-flex items-center gap-1 text-xs font-medium text-on-surface-variant hover:text-primary cursor-pointer transition-colors"
              >
                <DownloadSimple size={14} weight="regular" aria-hidden="true" />
                CSV
              </button>
            )}
          </div>
          <div className="studio-well p-3 space-y-2 max-h-[180px] overflow-y-auto custom-scrollbar">
            {winnerHistory.length === 0 ? (
              <div className="text-xs text-on-surface-variant/70 py-2 text-center">No spins yet.</div>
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
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          i === 0 ? 'bg-primary' : 'bg-white/25'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-on-surface truncate">{h.name}</p>
                        {h.prize && (
                          <p className="text-[11px] font-mono text-primary/90 truncate">{h.prize}</p>
                        )}
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-on-surface-variant/75 shrink-0 tabular-nums">
                      {timeStr}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* Right Machined Wheel Stage */}
      <section className="lg:col-span-8 order-first lg:order-none bezel-outer wheel-stage">
        <div className="bezel-inner p-6 md:p-8 flex flex-col items-center justify-between min-h-[620px] relative overflow-hidden">
          <div className="sr-only" aria-live="assertive">
            {pendingOutcome ? `Winner selected: ${pendingOutcome.segment.name}` : ''}
          </div>

          <div className="w-full space-y-3 mb-2 relative z-10 shrink-0">
            <div className="display-stage-header flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-on-surface-variant">Wheel stage</span>
              {segments.length === 0 ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-primary">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                  Add entries to begin
                </span>
              ) : isSpinning ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-primary">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping" />
                  Spinning
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-on-surface-variant tabular-nums">
                  <span className="w-1.5 h-1.5 rounded-full bg-success" />
                  {segments.length} eligible
                </span>
              )}
            </div>

            {activePrize && (
              <div className="studio-well border-primary/30 px-4 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Gift size={15} weight="regular" className="text-primary shrink-0" aria-hidden="true" />
                  <span className="text-xs text-on-surface-variant shrink-0">Drawing for</span>
                  <span className="text-sm font-semibold text-on-surface truncate">
                    {activePrize.title}
                  </span>
                </div>
                <span className="text-xs font-mono text-primary shrink-0 tabular-nums">
                  {activePrize.quantity - activePrize.awardedCount} left
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="studio-well px-3.5 py-2 flex items-center justify-between">
                <span className="text-xs text-on-surface-variant flex items-center gap-1.5">
                  <Gauge size={14} weight="regular" className="text-primary" aria-hidden="true" />
                  Speed
                </span>
                <span className="font-mono text-xs font-medium text-on-surface tabular-nums">
                  <span ref={rpmReadoutRef}>000</span> RPM
                </span>
              </div>
              <div className="studio-well px-3.5 py-2 flex items-center justify-between sm:col-span-2 gap-3">
                <span className="text-xs text-on-surface-variant shrink-0">Pointer</span>
                <span
                  ref={needleReadoutRef}
                  className="font-mono text-xs font-medium text-primary truncate"
                >
                  {segments[0]?.name ?? '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Winner Overlay Dialog */}
          <AnimatePresence>
            {pendingOutcome && (
              <m.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="wheel-winner-title"
                initial={{ scale: 0.94, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.94, opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm rounded-[10px]"
              >
                <div className="bezel-outer max-w-sm w-full shadow-2xl">
                  <div className="bezel-inner px-7 py-6 text-center space-y-4">
                    <div className="w-11 h-11 rounded-xl bg-primary/10 border border-primary/30 text-primary flex items-center justify-center mx-auto">
                      <Trophy size={22} weight="fill" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs font-mono text-on-surface-variant">
                        {pendingOutcome.prize ? pendingOutcome.prize.title : 'Selected outcome'}
                      </span>
                      <h3
                        id="wheel-winner-title"
                        className="text-3xl font-semibold text-primary tracking-tight break-words"
                      >
                        {pendingOutcome.segment.name}
                      </h3>
                    </div>

                    {pendingOutcome.receipt && (
                      <div className="studio-well px-3 py-2 flex items-center justify-between gap-2 text-xs font-mono">
                        <span className="inline-flex items-center gap-1.5 text-success truncate">
                          <ShieldCheck size={14} weight="regular" className="shrink-0" aria-hidden="true" />
                          #{pendingOutcome.receipt.digest}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyProof()}
                          className="text-on-surface hover:text-primary shrink-0 cursor-pointer inline-flex items-center gap-1 transition-colors"
                        >
                          {proofCopied && <Check size={12} weight="bold" aria-hidden="true" />}
                          {proofCopied ? 'Copied' : 'Copy proof'}
                        </button>
                      </div>
                    )}

                    {autoAdvanceRemaining !== null && autoAdvanceRemaining > 0 && (
                      <p className="text-on-surface-variant text-xs font-mono tabular-nums">
                        Auto-accepting in {autoAdvanceRemaining}s
                      </p>
                    )}

                    <div className="space-y-2 pt-1">
                      <button
                        ref={acceptBtnRef}
                        type="button"
                        onClick={() => commitOutcome(pendingOutcome)}
                        className="btn-primary w-full py-2.5 text-sm"
                      >
                        {pendingOutcome.prize ? 'Accept & award prize' : 'Accept outcome'}
                      </button>
                      {segments.length > 1 && (
                        <button
                          type="button"
                          onClick={handleAbsentAndRespin}
                          className="btn-secondary w-full py-2 text-xs"
                        >
                          <UserMinus size={14} weight="regular" aria-hidden="true" />
                          Absent — pause &amp; re-spin
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </m.div>
            )}
          </AnimatePresence>

          <div className="display-wheel-area w-full flex flex-col items-center justify-center my-2 relative z-10">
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
              <p className="display-hide mt-2 inline-flex items-center gap-1.5 text-xs text-on-surface-variant pointer-events-none">
                <HandGrabbing size={14} weight="regular" className="text-primary" aria-hidden="true" />
                Drag and flick the rim to spin, or press <kbd className="kbd-cap">Space</kbd>
              </p>
            )}
          </div>

          <div className="w-full space-y-4 pt-4 border-t border-white/[0.06] relative z-10 shrink-0">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-on-surface-variant">
                <span>
                  Shortcut: <kbd className="kbd-cap">Space</kbd> to spin,{' '}
                  <kbd className="kbd-cap">F</kbd> for display mode
                </span>
              </div>
              <button
                type="button"
                onClick={triggerSpin}
                disabled={isSpinning || Boolean(pendingOutcome) || segments.length === 0}
                className="btn-primary px-7 py-3 text-sm w-full sm:w-auto"
              >
                <ArrowsClockwise
                  size={16}
                  weight="bold"
                  className={isSpinning ? 'animate-spin' : ''}
                  aria-hidden="true"
                />
                {isSpinning ? 'Spinning...' : 'Spin wheel'}
              </button>
            </div>

            <dl className="display-hide grid grid-cols-3 gap-2.5 text-center">
              <div className="studio-well py-2.5 px-3">
                <dt className="text-[11px] text-on-surface-variant">Total spins</dt>
                <dd className="text-base font-semibold font-mono text-on-surface tabular-nums mt-0.5">
                  {totalSpins.toLocaleString()}
                </dd>
              </div>
              <div className="studio-well py-2.5 px-3">
                <dt className="text-[11px] text-on-surface-variant">Winners</dt>
                <dd className="text-base font-semibold font-mono text-on-surface tabular-nums mt-0.5">
                  {winnerHistory.length.toLocaleString()}
                </dd>
              </div>
              <div className="studio-well py-2.5 px-3">
                <dt className="text-[11px] text-on-surface-variant">Latest</dt>
                <dd
                  className="text-base font-semibold text-primary truncate mt-0.5"
                  title={winnerHistory[0]?.name || 'None'}
                >
                  {winnerHistory[0]?.name || '—'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>
    </m.div>
  );
}
