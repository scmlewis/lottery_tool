import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { m, AnimatePresence } from 'motion/react';
import {
  ArrowCounterClockwise,
  Check,
  DownloadSimple,
  Eye,
  EyeSlash,
  Gift,
  ListBullets,
  Minus,
  Plus,
  ShieldCheck,
  Sparkle,
  Trash,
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
import EditorialDrawer from './ui/EditorialDrawer';
import EventTitleBanner from './ui/EventTitleBanner';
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
  onToggleRemoveWinner?: (checked: boolean) => void;
  onUpdateEventTitle?: (title: string) => void;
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
  onToggleRemoveWinner,
  onUpdateEventTitle,
  onRecordWin,
}: WheelViewProps) {
  const [entriesOpen, setEntriesOpen] = useState(false);
  const [prizesOpen, setPrizesOpen] = useState(false);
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
  const segments = useMemo(() => computeWheelSegments(eligibleContestants), [eligibleContestants]);
  const activePrize = useMemo(() => prizes.find((p) => p.awardedCount < p.quantity), [prizes]);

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
    setEntriesOpen(false);
    setPrizesOpen(false);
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

  const handleTelemetry = useCallback((_rpm: number, activeName: string) => {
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
      if (e.code !== 'Space' || e.repeat || pendingOutcome || entriesOpen || prizesOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(target.tagName)) return;
      e.preventDefault();
      triggerSpin();
    };
    window.addEventListener('keydown', onSpace);
    return () => window.removeEventListener('keydown', onSpace);
  }, [triggerSpin, pendingOutcome, entriesOpen, prizesOpen]);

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
    if (entries.length > 0) onAddContestants(entries);
  };

  const handleLoadSampleEvent = () => {
    onReplaceContestants(SAMPLE_CLASS, 'Sample Raffle (12)');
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
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="min-h-[calc(100dvh-7.5rem)] flex flex-col justify-between gap-8"
    >
      {/* Top Minimal Editorial Masthead Strip */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b editorial-divider">
        <div>
          {onUpdateEventTitle ? (
            <EventTitleBanner
              value={settings.eventTitle}
              onChange={onUpdateEventTitle}
              fallbackLabel="01 // Physics Stage"
            />
          ) : (
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-on-surface-variant">
              01 // Physics Stage
            </span>
          )}
          <h1 className="font-headline font-extrabold text-3xl md:text-4xl tracking-[-0.03em] text-on-surface mt-0.5">
            {activePrize ? activePrize.title : 'The Wheel'}
          </h1>
          {activePrize && (
            <p className="font-mono text-xs text-secondary mt-1">
              Prize Queue · {activePrize.quantity - activePrize.awardedCount} remaining
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {eliminatedCount > 0 && (
            <button
              type="button"
              disabled={isSpinning}
              onClick={onRestoreEliminated}
              className="editorial-btn-ghost px-3.5 py-2 text-xs font-mono uppercase tracking-[0.14em] inline-flex items-center gap-1.5"
            >
              <ArrowCounterClockwise size={14} aria-hidden="true" />
              Restore ({eliminatedCount})
            </button>
          )}
          <button
            type="button"
            onClick={() => setEntriesOpen(true)}
            className="editorial-btn-ghost px-4 py-2 text-xs font-mono uppercase tracking-[0.14em] inline-flex items-center gap-2"
          >
            <ListBullets size={15} aria-hidden="true" />
            Entries ({eligibleContestants.length})
          </button>
          <button
            type="button"
            onClick={() => setPrizesOpen(true)}
            className="editorial-btn-ghost px-4 py-2 text-xs font-mono uppercase tracking-[0.14em] inline-flex items-center gap-2"
          >
            <Gift size={15} aria-hidden="true" />
            Prizes &amp; Log ({winnerHistory.length})
          </button>
        </div>
      </div>

      {/* Uncluttered Centerpiece Stage */}
      <div className="flex-1 flex flex-col items-center justify-center relative py-2">
        <div className="sr-only" aria-live="assertive">
          {pendingOutcome ? `Winner selected: ${pendingOutcome.segment.name}` : ''}
        </div>

        {segments.length === 0 ? (
          <div className="text-center max-w-lg space-y-6 py-12">
            <h2 className="font-headline font-extrabold text-4xl md:text-6xl tracking-[-0.04em] text-on-surface leading-[0.98]">
              Add names to spin.
            </h2>
            <p className="text-on-surface-variant text-base leading-relaxed">
              Open the Entries drawer to paste a list, upload a CSV, or load a sample raffle to test the physics wheel right away.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleLoadSampleEvent}
                className="editorial-btn-accent px-6 py-3.5 text-xs font-mono uppercase tracking-[0.16em] inline-flex items-center gap-2"
              >
                <Sparkle size={15} weight="bold" aria-hidden="true" />
                Load Sample Raffle (12)
              </button>
              <button
                type="button"
                onClick={() => setEntriesOpen(true)}
                className="editorial-btn-ghost px-6 py-3.5 text-xs font-mono uppercase tracking-[0.16em]"
              >
                Add Entries
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-6 w-full max-w-[520px]">
            <PhysicsWheelCanvas
              ref={wheelRef}
              segments={segments}
              theme={settings.wheelTheme}
              mood={settings.mood}
              isSpinning={isSpinning}
              onSpinStart={handleSpinStart}
              onPegCross={handlePegCross}
              onTelemetry={handleTelemetry}
              onSpinComplete={handleSpinComplete}
            />

            {/* Minimal Live Needle Readout */}
            <div className="flex items-center gap-3 text-sm font-mono tracking-wider">
              <span className="w-2 h-2 rounded-full bg-secondary" aria-hidden="true" />
              <span ref={needleReadoutRef} className="text-on-surface font-semibold uppercase">
                {segments[0]?.name ?? '—'}
              </span>
            </div>
          </div>
        )}

        {/* Full-Bleed Editorial Winner Reveal */}
        <AnimatePresence>
          {pendingOutcome && (
            <m.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="wheel-winner-title"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.25 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-[#090909]/90 backdrop-blur-md"
            >
              <div className="max-w-xl w-full text-center space-y-8 border-y border-white/[0.14] py-12 px-4">
                <p className="font-mono text-xs uppercase tracking-[0.25em] text-secondary">
                  {pendingOutcome.prize ? pendingOutcome.prize.title : 'Selected Winner'}
                </p>
                <h2
                  id="wheel-winner-title"
                  className="font-headline font-extrabold tracking-[-0.04em] leading-[0.95] text-[clamp(2.8rem,8vw,5.5rem)] text-on-surface break-words"
                >
                  {pendingOutcome.segment.name}
                </h2>

                {pendingOutcome.receipt && (
                  <div className="inline-flex items-center gap-3 px-4 py-2 border border-white/[0.12] font-mono text-xs">
                    <span className="inline-flex items-center gap-1.5 text-emerald-400">
                      <ShieldCheck size={14} weight="bold" aria-hidden="true" />
                      #{pendingOutcome.receipt.digest}
                    </span>
                    <span className="text-white/20">|</span>
                    <button
                      type="button"
                      onClick={() => void handleCopyProof()}
                      className="text-on-surface hover:text-secondary transition-colors cursor-pointer inline-flex items-center gap-1"
                    >
                      {proofCopied ? <Check size={13} aria-hidden="true" /> : null}
                      {proofCopied ? 'Copied' : 'Copy Proof'}
                    </button>
                  </div>
                )}

                {autoAdvanceRemaining !== null && autoAdvanceRemaining > 0 && (
                  <p className="font-mono text-xs uppercase tracking-[0.18em] text-on-surface-variant">
                    Accepting in {autoAdvanceRemaining}s
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    ref={acceptBtnRef}
                    type="button"
                    onClick={() => commitOutcome(pendingOutcome)}
                    className="editorial-btn-accent px-8 py-4 text-xs font-mono uppercase tracking-[0.18em]"
                  >
                    {pendingOutcome.prize ? 'Accept & Award Prize' : 'Accept Outcome'}
                  </button>
                  {segments.length > 1 && (
                    <button
                      type="button"
                      onClick={handleAbsentAndRespin}
                      className="editorial-btn-ghost px-6 py-4 text-xs font-mono uppercase tracking-[0.16em] inline-flex items-center gap-2"
                    >
                      <UserMinus size={15} aria-hidden="true" />
                      Absent — Re-Spin
                    </button>
                  )}
                </div>
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Clean Action Bar */}
      <div className="pt-5 border-t border-white/[0.1] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <span className="font-mono text-xs text-on-surface-variant">
            Flick wheel or press <kbd className="text-on-surface">Space</kbd>
          </span>
          {onToggleRemoveWinner && (
            <div className="hidden sm:block">
              <Switch
                id="wheel-inline-remove"
                label="Remove winner"
                checked={settings.removeWinnerAfterDraw}
                onChange={onToggleRemoveWinner}
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-6 ml-auto">
          <span className="hidden md:inline font-mono text-xs text-on-surface-variant tabular-nums">
            {totalSpins} spins
          </span>
          <button
            type="button"
            onClick={triggerSpin}
            disabled={isSpinning || Boolean(pendingOutcome) || segments.length === 0}
            className="editorial-btn-accent px-10 py-4 text-xs font-mono uppercase tracking-[0.2em]"
          >
            {isSpinning ? 'Spinning…' : 'Spin Wheel'}
          </button>
        </div>
      </div>

      {/* Slide-Over Entries & Rosters Drawer */}
      <EditorialDrawer
        open={entriesOpen}
        onOpenChange={setEntriesOpen}
        title="Entries & Rosters"
        subtitle={`${eligibleContestants.length} active of ${contestants.length} total`}
      >
        <form onSubmit={handleAddItem} className="flex items-end gap-3">
          <div className="flex-1">
            <label
              htmlFor="wheel-add-single"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-on-surface-variant mb-1.5"
            >
              Add Entry (use Name * 3 for weight)
            </label>
            <input
              id="wheel-add-single"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              disabled={isSpinning}
              className="editorial-input w-full py-2 text-sm"
              placeholder="Alice * 2"
              aria-label="Add a contestant name"
              type="text"
            />
          </div>
          <button
            type="submit"
            disabled={isSpinning || !newItemName.trim()}
            aria-label="Add contestant"
            className="editorial-btn-ink px-4 py-2 text-xs font-mono uppercase tracking-wider"
          >
            Add
          </button>
        </form>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-on-surface-variant">
              Active List ({contestants.length})
            </span>
            {contestants.length > 0 && (
              <button
                type="button"
                onClick={onClearContestants}
                className="font-mono text-[10px] uppercase tracking-[0.16em] text-error hover:underline cursor-pointer"
              >
                Clear All
              </button>
            )}
          </div>

          <div className="divide-y divide-white/[0.07] border-y border-white/[0.08] max-h-[260px] overflow-y-auto custom-scrollbar">
            {contestants.length === 0 ? (
              <p className="py-6 text-xs text-on-surface-variant text-center">No entries yet.</p>
            ) : (
              contestants.map((item) => {
                const weight = item.weight ?? 1;
                const inactive = Boolean(item.absent || item.eliminated);
                return (
                  <div
                    key={item.id}
                    className={`py-2.5 flex items-center justify-between gap-2 ${inactive ? 'opacity-45' : ''}`}
                  >
                    <span className={`text-sm truncate flex-1 ${inactive ? 'line-through' : ''}`}>
                      {item.name}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isSpinning || Boolean(item.eliminated)}
                        onClick={() => onToggleAbsent(item.id)}
                        aria-label={item.absent ? `Restore ${item.name}` : `Pause ${item.name}`}
                        className="p-1 text-on-surface-variant hover:text-secondary cursor-pointer disabled:opacity-30"
                      >
                        {item.absent ? <EyeSlash size={15} /> : <Eye size={15} />}
                      </button>
                      <button
                        type="button"
                        disabled={isSpinning || weight <= 1 || inactive}
                        onClick={() => onUpdateWeight(item.id, weight - 1)}
                        aria-label={`Decrease weight for ${item.name}`}
                        className="p-1 text-on-surface-variant hover:text-on-surface cursor-pointer disabled:opacity-30"
                      >
                        <Minus size={13} />
                      </button>
                      <span className="font-mono text-xs min-w-[24px] text-center">{weight}x</span>
                      <button
                        type="button"
                        disabled={isSpinning || weight >= 100 || inactive}
                        onClick={() => onUpdateWeight(item.id, weight + 1)}
                        aria-label={`Increase weight for ${item.name}`}
                        className="p-1 text-on-surface-variant hover:text-on-surface cursor-pointer disabled:opacity-30"
                      >
                        <Plus size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={isSpinning}
                        onClick={() => onDeleteContestant(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="p-1 text-on-surface-variant hover:text-error cursor-pointer"
                      >
                        <Trash size={14} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="wheel-bulk"
              className="font-mono text-[10px] uppercase tracking-[0.18em] text-on-surface-variant"
            >
              Bulk Paste / Import
            </label>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <UploadSimple size={13} aria-hidden="true" />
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
            onChange={(e) => setBulkText(e.target.value)}
            className="editorial-field w-full p-3 text-sm min-h-[88px] resize-none"
            placeholder="One name per line, or comma-separated…"
          />
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs text-on-surface-variant">{bulkEntries.length} ready</span>
            <button
              type="button"
              onClick={handleBulkAdd}
              disabled={bulkEntries.length === 0}
              className="editorial-btn-ghost px-4 py-1.5 text-xs font-mono uppercase tracking-wider"
            >
              Add All
            </button>
          </div>
        </div>

        <RosterBar
          rosters={rosters}
          currentMembers={contestants.map((c) => c.name)}
          onLoadRoster={onReplaceContestants}
          onSaveRoster={onSaveRoster}
          onDeleteRoster={onDeleteRoster}
          disabled={isSpinning}
        />
      </EditorialDrawer>

      {/* Slide-Over Prize Queue & Winner Log Drawer */}
      <EditorialDrawer
        open={prizesOpen}
        onOpenChange={setPrizesOpen}
        title="Prizes & Winner Log"
        subtitle={`${prizes.length} prizes · ${winnerHistory.length} recorded wins`}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-on-surface-variant">
              Prize Queue
            </span>
            {prizes.some((p) => p.awardedCount > 0) && (
              <button
                type="button"
                onClick={onResetPrizes}
                className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary hover:underline cursor-pointer"
              >
                Reset Counts
              </button>
            )}
          </div>
          <form onSubmit={handleAddPrizeSubmit} className="flex items-end gap-2">
            <input
              type="text"
              value={prizeTitle}
              onChange={(e) => setPrizeTitle(e.target.value)}
              placeholder="Grand Prize — MacBook"
              aria-label="Prize title"
              className="editorial-input flex-1 py-2 text-sm"
            />
            <input
              type="number"
              min={1}
              max={99}
              value={prizeQty}
              onChange={(e) => setPrizeQty(Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1)))}
              aria-label="Prize quantity"
              className="editorial-input w-12 py-2 text-sm font-mono text-center"
            />
            <button
              type="submit"
              disabled={!prizeTitle.trim()}
              aria-label="Add prize"
              className="editorial-btn-ink px-3.5 py-2 text-xs font-mono uppercase"
            >
              Add
            </button>
          </form>

          {prizes.length > 0 && (
            <ul className="divide-y divide-white/[0.07] border-y border-white/[0.08]">
              {prizes.map((p) => (
                <li key={p.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                  <span className={p.awardedCount >= p.quantity ? 'line-through opacity-45' : ''}>
                    {p.title}
                  </span>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-xs text-secondary">
                      {p.awardedCount}/{p.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeletePrize(p.id)}
                      aria-label={`Remove prize ${p.title}`}
                      className="text-on-surface-variant hover:text-error cursor-pointer"
                    >
                      <Trash size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-on-surface-variant">
              Winner History
            </span>
            {winnerHistory.length > 0 && (
              <button
                type="button"
                onClick={handleExportWinners}
                className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <DownloadSimple size={13} aria-hidden="true" />
                Export CSV
              </button>
            )}
          </div>
          {winnerHistory.length === 0 ? (
            <p className="text-xs text-on-surface-variant">No winners recorded yet.</p>
          ) : (
            <div className="divide-y divide-white/[0.07] border-y border-white/[0.08]">
              {winnerHistory.map((h) => (
                <div key={h.id} className="py-3 flex items-baseline justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-on-surface truncate">{h.name}</p>
                    {h.prize && <p className="font-mono text-[11px] text-secondary">{h.prize}</p>}
                  </div>
                  <span className="font-mono text-[11px] text-on-surface-variant shrink-0">
                    {new Date(h.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </EditorialDrawer>
    </m.div>
  );
}
