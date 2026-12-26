import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { m } from 'motion/react';
import {
  ArrowCounterClockwise,
  Check,
  Copy,
  FloppyDisk,
  ShieldCheck,
  SlidersHorizontal,
  Trash,
} from '@phosphor-icons/react';
import { ActivityEntry, NumberBatchEntry, Settings } from '../types';
import { useSoundEffects } from '../hooks/useSoundEffects';
import { useTransientFlag } from '../hooks/useTransientFlag';
import { copyToClipboard, createActivity, prefersReducedMotion } from '../utils';
import { computeDrawOdds, drawNumbers, generateId, secureRandomInt } from '../lib/random';
import { DrawReceipt, createDrawReceipt, formatReceiptForChat } from '../lib/fairness';
import Switch from './ui/Switch';
import EditorialDrawer from './ui/EditorialDrawer';
import EventTitleBanner from './ui/EventTitleBanner';

interface NumberViewProps {
  batches: NumberBatchEntry[];
  drawnNumbers: number[];
  settings: Settings;
  onAddBatch: (batch: NumberBatchEntry) => void;
  onDeleteBatch: (id: string) => void;
  onAddDrawnNumbers: (numbers: number[]) => void;
  onClearDrawnNumbers: () => void;
  onClearHistory: () => void;
  onAddActivity: (activity: ActivityEntry) => void;
  onUpdateEventTitle?: (title: string) => void;
}

const DRAW_DELAY_MS = 520;
const MIN_ALLOWED = -1_000_000_000;
const MAX_ALLOWED = 1_000_000_000;

const PRESETS = [
  { label: 'Powerball 5+1', min: 1, max: 69, qty: 5, bonus: true, bonusMin: 1, bonusMax: 26 },
  { label: '6 / 49', min: 1, max: 49, qty: 6, bonus: false, bonusMin: 1, bonusMax: 10 },
  { label: '1 – 100', min: 1, max: 100, qty: 1, bonus: false, bonusMin: 1, bonusMax: 10 },
  { label: 'Dice (1–6)', min: 1, max: 6, qty: 2, bonus: false, bonusMin: 1, bonusMax: 6 },
];

function parseClampedInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-' || trimmed === '+') return null;
  if (!/^[+-]?\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed)) return null;
  return Math.max(MIN_ALLOWED, Math.min(MAX_ALLOWED, parsed));
}

export default function NumberView({
  batches,
  drawnNumbers,
  settings,
  onAddBatch,
  onDeleteBatch,
  onAddDrawnNumbers,
  onClearDrawnNumbers,
  onClearHistory,
  onAddActivity,
  onUpdateEventTitle,
}: NumberViewProps) {
  const [configOpen, setConfigOpen] = useState(false);
  const [minInput, setMinInput] = useState('1');
  const [maxInput, setMaxInput] = useState('99');
  const [quantity, setQuantity] = useState(6);
  const [latestDraw, setLatestDraw] = useState<number[]>([]);
  const [latestBonus, setLatestBonus] = useState<number | null>(null);
  const [latestReceipt, setLatestReceipt] = useState<DrawReceipt | null>(null);
  const [bonusEnabled, setBonusEnabled] = useState(false);
  const [bonusMinInput, setBonusMinInput] = useState('1');
  const [bonusMaxInput, setBonusMaxInput] = useState('26');
  const [drawId, setDrawId] = useState(0);
  const [savedDrawId, setSavedDrawId] = useState<number | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [excludeDrawn, setExcludeDrawn] = useState(false);
  const [allowDuplicates, setAllowDuplicates] = useState(false);
  const [copiedBatchId, setCopiedBatchId] = useState<string | null>(null);
  const [copied, markCopied] = useTransientFlag();
  const [proofCopied, markProofCopied] = useTransientFlag();

  const drawTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const drawnSet = useMemo(() => new Set(drawnNumbers), [drawnNumbers]);

  const minVal = useMemo(() => parseClampedInt(minInput), [minInput]);
  const maxVal = useMemo(() => parseClampedInt(maxInput), [maxInput]);
  const bonusMinVal = useMemo(() => parseClampedInt(bonusMinInput) ?? 1, [bonusMinInput]);
  const bonusMaxVal = useMemo(() => parseClampedInt(bonusMaxInput) ?? 26, [bonusMaxInput]);
  const isRangeValid = minVal !== null && maxVal !== null;

  useEffect(() => {
    return () => {
      if (drawTimerRef.current) {
        clearTimeout(drawTimerRef.current);
        drawTimerRef.current = null;
      }
    };
  }, []);

  const { playReveal } = useSoundEffects({ soundEnabled: settings.soundEnabled });

  const odds = useMemo(() => {
    if (minVal === null || maxVal === null) return null;
    return computeDrawOdds(minVal, maxVal, quantity, excludeDrawn, drawnSet, allowDuplicates);
  }, [minVal, maxVal, quantity, excludeDrawn, drawnSet, allowDuplicates]);

  const poolStats = useMemo(() => {
    if (minVal === null || maxVal === null) return null;
    const lo = Math.min(minVal, maxVal);
    const hi = Math.max(minVal, maxVal);
    const total = hi - lo + 1;
    let excludedInRange = 0;
    drawnSet.forEach((n) => {
      if (n >= lo && n <= hi) excludedInRange++;
    });
    return { total, excludedInRange, remaining: Math.max(0, total - excludedInRange) };
  }, [minVal, maxVal, drawnSet]);

  const canDraw = !isDrawing && isRangeValid && odds !== null && odds.k > 0;

  const handleDrawNumbers = useCallback(() => {
    if (!canDraw || minVal === null || maxVal === null) return;
    setIsDrawing(true);

    const drawn = drawNumbers(minVal, maxVal, quantity, {
      allowDuplicates,
      excluded: excludeDrawn ? drawnSet : undefined,
    });
    const bonusNum = bonusEnabled ? secureRandomInt(bonusMinVal, bonusMaxVal) : null;

    const delay = prefersReducedMotion() ? 60 : DRAW_DELAY_MS;
    drawTimerRef.current = setTimeout(() => {
      drawTimerRef.current = null;
      setLatestDraw(drawn);
      setLatestBonus(bonusNum);
      setDrawId((prev) => prev + 1);
      setIsDrawing(false);
      playReveal();

      if (excludeDrawn && drawn.length > 0) onAddDrawnNumbers(drawn);

      if (drawn.length > 0) {
        const outcomeStr =
          bonusNum !== null ? `[${drawn.join(', ')}] + Bonus ${bonusNum}` : `[${drawn.join(', ')}]`;
        onAddActivity(createActivity('number', `Drew numbers: ${outcomeStr}`, 'Number Mode'));
        void createDrawReceipt({
          id: generateId('rcpt'),
          mode: 'number',
          poolSummary: `Range [${Math.min(minVal, maxVal)}..${Math.max(minVal, maxVal)}]${
            bonusEnabled ? ` + Bonus [${Math.min(bonusMinVal, bonusMaxVal)}..${Math.max(bonusMinVal, bonusMaxVal)}]` : ''
          }`,
          outcome: outcomeStr,
        }).then(setLatestReceipt);
      }
    }, delay);
  }, [
    canDraw,
    minVal,
    maxVal,
    quantity,
    allowDuplicates,
    excludeDrawn,
    drawnSet,
    bonusEnabled,
    bonusMinVal,
    bonusMaxVal,
    playReveal,
    onAddDrawnNumbers,
    onAddActivity,
  ]);

  useEffect(() => {
    const onSpace = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || configOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(target.tagName)) return;
      e.preventDefault();
      handleDrawNumbers();
    };
    window.addEventListener('keydown', onSpace);
    return () => window.removeEventListener('keydown', onSpace);
  }, [handleDrawNumbers, configOpen]);

  const isLatestSaved = drawId > 0 && savedDrawId === drawId;

  const handleSaveBatch = () => {
    if (isLatestSaved || latestDraw.length === 0 || minVal === null || maxVal === null) return;
    const nextBatchNum = batches.reduce((max, b) => Math.max(max, b.batchNumber), 0) + 1;
    onAddBatch({
      id: generateId('batch'),
      batchNumber: nextBatchNum,
      timestamp: Date.now(),
      numbers: latestDraw,
      ...(latestBonus !== null ? { bonusNumber: latestBonus } : {}),
      min: Math.min(minVal, maxVal),
      max: Math.max(minVal, maxVal),
    });
    setSavedDrawId(drawId);
    onAddActivity(createActivity('number', `Saved Batch #${nextBatchNum}`, 'Number Mode'));
  };

  const handleCopyAll = async () => {
    if (latestDraw.length === 0) return;
    const text =
      latestBonus !== null ? `${latestDraw.join(', ')} + Bonus ${latestBonus}` : latestDraw.join(', ');
    if (await copyToClipboard(text)) markCopied();
  };

  const handleCopyProof = async () => {
    if (!latestReceipt) return;
    if (await copyToClipboard(formatReceiptForChat(latestReceipt))) markProofCopied();
  };

  const handleCopyBatch = async (batch: NumberBatchEntry) => {
    if (await copyToClipboard(batch.numbers.join(', '))) {
      setCopiedBatchId(batch.id);
      setTimeout(() => setCopiedBatchId((cur) => (cur === batch.id ? null : cur)), 1500);
    }
  };

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setMinInput(String(p.min));
    setMaxInput(String(p.max));
    setQuantity(p.qty);
    setBonusEnabled(p.bonus);
    setBonusMinInput(String(p.bonusMin));
    setBonusMaxInput(String(p.bonusMax));
  };

  const formatNum = (num: number) => (num >= 0 && num < 10 ? `0${num}` : String(num));

  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="min-h-[calc(100dvh-7.5rem)] flex flex-col justify-between gap-8"
    >
      {/* Top Minimal Editorial Masthead */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b editorial-divider">
        <div>
          {onUpdateEventTitle ? (
            <EventTitleBanner
              value={settings.eventTitle}
              onChange={onUpdateEventTitle}
              fallbackLabel="02 // CSPRNG Monolith"
            />
          ) : (
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-on-surface-variant">
              02 // CSPRNG Monolith
            </span>
          )}
          <h1 className="font-headline font-extrabold text-3xl md:text-4xl tracking-[-0.03em] text-on-surface mt-0.5">
            Numbers
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-xs text-on-surface-variant">
            [{minInput} — {maxInput}] · Qty {quantity}
            {bonusEnabled ? ` + Bonus [${bonusMinInput}–${bonusMaxInput}]` : ''}
          </span>
          <button
            type="button"
            onClick={() => setConfigOpen(true)}
            className="editorial-btn-ghost px-4 py-2 text-xs font-mono uppercase tracking-[0.14em] inline-flex items-center gap-2"
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            Configure &amp; Batches ({batches.length})
          </button>
        </div>
      </div>

      {/* Centerpiece Oversized Editorial Number Stage */}
      <div className="flex-1 flex flex-col items-center justify-center py-8 space-y-10">
        <div
          aria-live="polite"
          className="w-full flex flex-wrap items-baseline justify-center gap-x-8 gap-y-6 md:gap-x-12"
        >
          {latestDraw.length === 0 ? (
            <>
              {Array.from({ length: Math.min(quantity, 8) }).map((_, i) => (
                <div key={i} className="flex flex-col items-center gap-2">
                  <span className="font-headline font-extrabold tabular-nums tracking-[-0.05em] text-[clamp(3.2rem,9vw,6.8rem)] leading-none text-white/[0.12] select-none">
                    00
                  </span>
                  <span className="w-10 h-[1px] bg-white/[0.15]" aria-hidden="true" />
                </div>
              ))}
              {bonusEnabled && (
                <div className="flex flex-col items-center gap-2">
                  <span className="font-headline font-extrabold tabular-nums tracking-[-0.05em] text-[clamp(3.2rem,9vw,6.8rem)] leading-none text-secondary/35 select-none">
                    00
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-secondary/70">
                    Bonus
                  </span>
                </div>
              )}
            </>
          ) : (
            <>
              {latestDraw.map((num, i) => (
                <m.div
                  key={`${drawId}-${i}-${num}`}
                  initial={{ opacity: 0, y: 28 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.4,
                    ease: [0.22, 1, 0.36, 1],
                    delay: Math.min(i * 0.06, 0.45),
                  }}
                  className="flex flex-col items-center gap-2"
                >
                  <span className="font-headline font-extrabold tabular-nums tracking-[-0.05em] text-[clamp(3.2rem,9vw,7.2rem)] leading-none text-on-surface select-none">
                    {formatNum(num)}
                  </span>
                  <span className="w-10 h-[2px] bg-white/[0.2]" aria-hidden="true" />
                </m.div>
              ))}
              {latestBonus !== null && (
                <m.div
                  key={`${drawId}-bonus-${latestBonus}`}
                  initial={{ opacity: 0, y: 28 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
                  className="flex flex-col items-center gap-2"
                >
                  <span className="font-headline font-extrabold tabular-nums tracking-[-0.05em] text-[clamp(3.2rem,9vw,7.2rem)] leading-none text-secondary select-none">
                    {formatNum(latestBonus)}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-secondary">
                    Bonus
                  </span>
                </m.div>
              )}
            </>
          )}
        </div>

        {/* Inline Draw Actions */}
        {latestDraw.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleSaveBatch}
              disabled={isLatestSaved}
              className="editorial-btn-ghost px-4 py-2 text-xs font-mono uppercase tracking-[0.14em] inline-flex items-center gap-1.5"
            >
              {isLatestSaved ? <Check size={14} /> : <FloppyDisk size={14} />}
              {isLatestSaved ? 'Saved' : 'Save Batch'}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyAll()}
              className="editorial-btn-ghost px-4 py-2 text-xs font-mono uppercase tracking-[0.14em] inline-flex items-center gap-1.5"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            {latestReceipt && (
              <button
                type="button"
                onClick={() => void handleCopyProof()}
                className="border border-emerald-500/35 text-emerald-400 px-4 py-2 text-xs font-mono uppercase tracking-[0.14em] inline-flex items-center gap-1.5 hover:bg-emerald-500/10 cursor-pointer transition-colors"
              >
                <ShieldCheck size={14} />
                {proofCopied ? 'Proof Copied' : `Proof #${latestReceipt.digest.slice(0, 6)}`}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Bottom Preset & Draw Bar */}
      <div className="pt-5 border-t border-white/[0.1] flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p)}
              className="px-3 py-1.5 border border-white/[0.1] text-[11px] font-mono text-on-surface-variant hover:text-on-surface hover:border-white/30 transition-colors cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-6 ml-auto">
          {odds && (
            <span className="hidden md:inline font-mono text-xs text-on-surface-variant">
              {odds.oneIn}
            </span>
          )}
          <button
            type="button"
            onClick={handleDrawNumbers}
            disabled={!canDraw}
            className="editorial-btn-accent px-10 py-4 text-xs font-mono uppercase tracking-[0.2em]"
          >
            {isDrawing ? 'Drawing…' : odds === null && isRangeValid ? 'Pool Exhausted' : 'Draw Numbers'}
          </button>
        </div>
      </div>

      {/* Slide-Over Parameters & Batch History Drawer */}
      <EditorialDrawer
        open={configOpen}
        onOpenChange={setConfigOpen}
        title="Parameters & Batches"
        subtitle={odds ? `Pool of ${odds.n.toLocaleString()} · Odds ${odds.oneIn}` : 'Configure draw'}
      >
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="num-min"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-on-surface-variant mb-1.5"
            >
              Min Value
            </label>
            <input
              id="num-min"
              type="text"
              inputMode="numeric"
              value={minInput}
              onChange={(e) => setMinInput(e.target.value)}
              onBlur={() => {
                if (minVal === null) setMinInput('0');
              }}
              className="editorial-input w-full py-2 font-mono text-base"
            />
          </div>
          <div>
            <label
              htmlFor="num-max"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-on-surface-variant mb-1.5"
            >
              Max Value
            </label>
            <input
              id="num-max"
              type="text"
              inputMode="numeric"
              value={maxInput}
              onChange={(e) => setMaxInput(e.target.value)}
              onBlur={() => {
                if (maxVal === null) setMaxInput('99');
              }}
              className="editorial-input w-full py-2 font-mono text-base"
            />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label
              htmlFor="num-qty-input"
              className="font-mono text-[10px] uppercase tracking-[0.18em] text-on-surface-variant"
            >
              Quantity
            </label>
            <input
              id="num-qty-input"
              type="number"
              min={1}
              max={100}
              value={quantity}
              onChange={(e) => {
                const parsed = parseInt(e.target.value, 10);
                if (!Number.isNaN(parsed)) setQuantity(Math.max(1, Math.min(100, parsed)));
              }}
              className="editorial-input w-16 py-1 text-right font-mono text-sm"
            />
          </div>
          <input
            aria-label="Quantity slider"
            type="range"
            min="1"
            max="20"
            value={Math.min(20, quantity)}
            onChange={(e) => setQuantity(parseInt(e.target.value, 10) || 1)}
            className="w-full h-1 bg-white/15 appearance-none cursor-pointer accent-secondary"
          />
        </div>

        <div className="space-y-5 border-y border-white/[0.08] py-5">
          <Switch
            id="num-exclude-label"
            label="Exclude Drawn Numbers"
            description="Skip numbers already drawn in this session."
            checked={excludeDrawn}
            onChange={setExcludeDrawn}
          />
          {excludeDrawn && poolStats && (
            <div className="flex items-center justify-between text-xs font-mono text-on-surface-variant">
              <span>
                Remaining: {poolStats.remaining.toLocaleString()} / {poolStats.total.toLocaleString()}
              </span>
              {poolStats.excludedInRange > 0 && (
                <button
                  type="button"
                  onClick={onClearDrawnNumbers}
                  className="text-secondary hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowCounterClockwise size={12} />
                  Reset
                </button>
              )}
            </div>
          )}
          <Switch
            id="num-dupes-label"
            label="Allow Duplicates"
            description="Sample with replacement."
            checked={allowDuplicates}
            onChange={setAllowDuplicates}
          />
          <Switch
            id="num-bonus-label"
            label="Bonus Ball (Powerball)"
            description="Draw 1 extra vermilion bonus number."
            checked={bonusEnabled}
            onChange={setBonusEnabled}
          />
          {bonusEnabled && (
            <div className="grid grid-cols-2 gap-4 pt-1">
              <div>
                <label htmlFor="bonus-min" className="block font-mono text-[10px] uppercase text-on-surface-variant">
                  Bonus Min
                </label>
                <input
                  id="bonus-min"
                  type="text"
                  inputMode="numeric"
                  value={bonusMinInput}
                  onChange={(e) => setBonusMinInput(e.target.value)}
                  className="editorial-input w-full py-1.5 font-mono text-sm text-secondary"
                />
              </div>
              <div>
                <label htmlFor="bonus-max" className="block font-mono text-[10px] uppercase text-on-surface-variant">
                  Bonus Max
                </label>
                <input
                  id="bonus-max"
                  type="text"
                  inputMode="numeric"
                  value={bonusMaxInput}
                  onChange={(e) => setBonusMaxInput(e.target.value)}
                  className="editorial-input w-full py-1.5 font-mono text-sm text-secondary"
                />
              </div>
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-on-surface-variant">
              Saved Batches ({batches.length})
            </span>
            {(batches.length > 0 || drawnNumbers.length > 0) && (
              <button
                type="button"
                onClick={onClearHistory}
                className="font-mono text-[10px] uppercase tracking-[0.16em] text-error hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          {batches.length === 0 ? (
            <p className="text-xs text-on-surface-variant">No batches saved yet.</p>
          ) : (
            <div className="divide-y divide-white/[0.07] border-y border-white/[0.08]">
              {batches.map((b) => (
                <div key={b.id} className="py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] text-on-surface-variant">
                      Batch #{b.batchNumber} · [{b.min}..{b.max}]
                    </p>
                    <p className="font-mono text-sm text-on-surface mt-0.5 break-words">
                      {b.numbers.map(formatNum).join(' · ')}
                      {b.bonusNumber !== undefined && (
                        <span className="text-secondary"> +{formatNum(b.bonusNumber)}</span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopyBatch(b)}
                      aria-label={`Copy batch ${b.batchNumber}`}
                      className="p-1.5 text-on-surface-variant hover:text-on-surface cursor-pointer"
                    >
                      {copiedBatchId === b.id ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteBatch(b.id)}
                      aria-label={`Delete batch ${b.batchNumber}`}
                      className="p-1.5 text-on-surface-variant hover:text-error cursor-pointer"
                    >
                      <Trash size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </EditorialDrawer>
    </m.div>
  );
}
