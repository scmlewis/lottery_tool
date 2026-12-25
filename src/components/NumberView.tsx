import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { m } from 'motion/react';
import {
  ArrowCounterClockwise,
  Calculator,
  Check,
  Copy,
  DiceFive,
  FloppyDisk,
  ShieldCheck,
  Trash,
} from '@phosphor-icons/react';
import { ActivityEntry, NumberBatchEntry, Settings } from '../types';
import { useSoundEffects } from '../hooks/useSoundEffects';
import { useTransientFlag } from '../hooks/useTransientFlag';
import { copyToClipboard, createActivity, prefersReducedMotion } from '../utils';
import { computeDrawOdds, drawNumbers, generateId, secureRandomInt } from '../lib/random';
import { DrawReceipt, createDrawReceipt, formatReceiptForChat } from '../lib/fairness';
import Switch from './ui/Switch';
import Slider from './ui/Slider';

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
}

const DRAW_DELAY_MS = 650;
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
}: NumberViewProps) {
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
    const remaining = Math.max(0, total - excludedInRange);
    return { total, excludedInRange, remaining };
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

      if (excludeDrawn && drawn.length > 0) {
        onAddDrawnNumbers(drawn);
      }

      if (drawn.length > 0) {
        const outcomeStr =
          bonusNum !== null ? `[${drawn.join(', ')}] + Bonus ${bonusNum}` : `[${drawn.join(', ')}]`;
        onAddActivity(createActivity('number', `Drew numbers: ${outcomeStr}`, 'Number Mode'));
        void createDrawReceipt({
          id: generateId('rcpt'),
          mode: 'number',
          poolSummary: `Range [${Math.min(minVal, maxVal)}..${Math.max(minVal, maxVal)}]${
            bonusEnabled
              ? ` + Bonus [${Math.min(bonusMinVal, bonusMaxVal)}..${Math.max(bonusMinVal, bonusMaxVal)}]`
              : ''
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
      if (e.code !== 'Space' || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(target.tagName)) return;
      e.preventDefault();
      handleDrawNumbers();
    };
    window.addEventListener('keydown', onSpace);
    return () => window.removeEventListener('keydown', onSpace);
  }, [handleDrawNumbers]);

  const isLatestSaved = drawId > 0 && savedDrawId === drawId;

  const handleSaveBatch = () => {
    if (isLatestSaved || latestDraw.length === 0 || minVal === null || maxVal === null) return;
    const nextBatchNum = batches.reduce((max, b) => Math.max(max, b.batchNumber), 0) + 1;
    const newBatch: NumberBatchEntry = {
      id: generateId('batch'),
      batchNumber: nextBatchNum,
      timestamp: Date.now(),
      numbers: latestDraw,
      ...(latestBonus !== null ? { bonusNumber: latestBonus } : {}),
      min: Math.min(minVal, maxVal),
      max: Math.max(minVal, maxVal),
    };
    onAddBatch(newBatch);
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

  const formatBall = (num: number) => {
    if (num >= 0 && num < 10) return `0${num}`;
    return String(num);
  };

  return (
    <m.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="display-root space-y-8"
    >
      <div className="display-hide space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-on-surface">Number generator</h1>
        <p className="text-on-surface-variant text-xs leading-relaxed">
          Cryptographically unbiased sampling with optional bonus ball, exclusion pool, and live odds.
        </p>
      </div>

      <section className="display-grid grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <div className="display-hide lg:col-span-4 space-y-5">
          <div className="studio-panel p-5 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-medium text-on-surface">Parameters</h2>
              <span className="text-[11px] font-mono text-on-surface-variant">Web Crypto</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="px-2.5 py-1 rounded-lg bg-surface-container-lowest border border-white/[0.07] text-xs font-medium text-on-surface-variant hover:text-on-surface hover:border-white/[0.18] transition-colors cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="num-min" className="block text-xs font-medium text-on-surface-variant">
                  Min Value
                </label>
                <input
                  id="num-min"
                  value={minInput}
                  inputMode="numeric"
                  onChange={(e) => setMinInput(e.target.value)}
                  onBlur={() => {
                    if (minVal === null) setMinInput('0');
                  }}
                  className="input-field w-full p-2.5 text-primary font-mono text-sm tabular-nums"
                  type="text"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="num-max" className="block text-xs font-medium text-on-surface-variant">
                  Max Value
                </label>
                <input
                  id="num-max"
                  value={maxInput}
                  inputMode="numeric"
                  onChange={(e) => setMaxInput(e.target.value)}
                  onBlur={() => {
                    if (maxVal === null) setMaxInput('99');
                  }}
                  className="input-field w-full p-2.5 text-primary font-mono text-sm tabular-nums"
                  type="text"
                />
              </div>
            </div>

            {!isRangeValid && (
              <p className="text-xs text-error" role="alert">
                Enter valid whole numbers between -1,000,000,000 and 1,000,000,000.
              </p>
            )}

            <div className="space-y-2">
              <div className="flex justify-between items-center gap-3">
                <label htmlFor="num-qty-input" className="text-xs font-medium text-on-surface-variant">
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
                    if (!Number.isNaN(parsed)) {
                      setQuantity(Math.max(1, Math.min(100, parsed)));
                    }
                  }}
                  className="input-field w-16 text-right px-2 py-1 text-primary font-mono font-medium text-sm tabular-nums"
                />
              </div>
              <Slider
                ariaLabel="Quantity slider"
                min={1}
                max={20}
                value={Math.min(20, quantity)}
                onValueChange={setQuantity}
              />
            </div>

            <div className="space-y-4 pt-2 border-t border-white/[0.06]">
              <Switch
                id="num-exclude-label"
                label="Exclude drawn numbers"
                description="Prevent previously drawn numbers from being picked again."
                checked={excludeDrawn}
                onChange={setExcludeDrawn}
              />
              <Switch
                id="num-dupes-label"
                label="Allow duplicates"
                description="Sample with replacement (for rolling dice)."
                checked={allowDuplicates}
                onChange={setAllowDuplicates}
              />
              <Switch
                id="num-bonus-label"
                label="Bonus ball"
                description="Draw one extra bonus ball from its own range."
                checked={bonusEnabled}
                onChange={setBonusEnabled}
              />
              {bonusEnabled && (
                <div className="grid grid-cols-2 gap-3 pl-3 border-l border-secondary/45">
                  <div className="space-y-1">
                    <label htmlFor="bonus-min" className="text-xs text-on-surface-variant">
                      Bonus min
                    </label>
                    <input
                      id="bonus-min"
                      type="text"
                      inputMode="numeric"
                      value={bonusMinInput}
                      onChange={(e) => setBonusMinInput(e.target.value)}
                      className="input-field w-full px-2.5 py-1.5 text-xs font-mono text-secondary tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="bonus-max" className="text-xs text-on-surface-variant">
                      Bonus max
                    </label>
                    <input
                      id="bonus-max"
                      type="text"
                      inputMode="numeric"
                      value={bonusMaxInput}
                      onChange={(e) => setBonusMaxInput(e.target.value)}
                      className="input-field w-full px-2.5 py-1.5 text-xs font-mono text-secondary tabular-nums"
                    />
                  </div>
                </div>
              )}
            </div>

            {excludeDrawn && poolStats && (
              <div className="studio-well p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-on-surface-variant">
                    Pool remaining:{' '}
                    <strong className="text-primary font-mono tabular-nums">
                      {poolStats.remaining.toLocaleString()}
                    </strong>{' '}
                    / {poolStats.total.toLocaleString()}
                  </span>
                  {poolStats.excludedInRange > 0 && (
                    <button
                      type="button"
                      onClick={onClearDrawnNumbers}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:brightness-110 cursor-pointer"
                    >
                      <ArrowCounterClockwise size={12} weight="bold" aria-hidden="true" />
                      Reset
                    </button>
                  )}
                </div>
                <div className="h-1.5 w-full rounded-full bg-surface-container-high overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-300 ease-expo"
                    style={{
                      width: `${poolStats.total > 0 ? (poolStats.remaining / poolStats.total) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleDrawNumbers}
              disabled={!canDraw}
              className="btn-primary w-full py-3 text-sm"
            >
              <DiceFive size={17} weight="bold" aria-hidden="true" />
              {isDrawing
                ? 'Drawing...'
                : odds === null && isRangeValid
                  ? 'Pool exhausted'
                  : 'Draw numbers'}
            </button>
          </div>

          <div className="studio-panel p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-on-surface-variant">Odds of exact set</span>
              <Calculator size={15} weight="regular" className="text-on-surface-variant" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xl font-semibold text-primary font-mono tabular-nums">
                {odds ? odds.exactSet : '—'}
              </p>
              {odds && (
                <p className="text-xs font-mono text-on-surface-variant mt-0.5 tabular-nums">
                  {odds.oneIn}
                </p>
              )}
            </div>
            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs">
              <span className="text-on-surface-variant">Chance per number</span>
              <span className="font-mono font-medium text-on-surface tabular-nums">
                {odds ? odds.perNumber : '—'}
              </span>
            </div>
          </div>
        </div>

        <div className="display-stage lg:col-span-8 space-y-6">
          <div className="display-stage bezel-outer">
            <div className="bezel-inner p-6 md:p-8 text-center flex flex-col justify-between gap-6">
              <div className="display-stage-header flex items-center justify-between gap-2 shrink-0">
                <span className="text-xs font-medium text-on-surface-variant">Draw tray</span>
                <span className="text-xs font-mono text-on-surface-variant tabular-nums">
                  {odds
                    ? `${odds.k} ball${odds.k === 1 ? '' : 's'}${bonusEnabled ? ' + 1 bonus' : ''} · pool ${odds.n.toLocaleString()}`
                    : 'Adjust range'}
                </span>
              </div>

              <div className="studio-well flex-1 flex flex-col items-center justify-center py-12 px-5">
                <div
                  aria-live="polite"
                  className="flex flex-wrap justify-center gap-3.5 md:gap-4 min-h-[104px] items-center"
                >
                  {latestDraw.length === 0 ? (
                    <div className="space-y-5 w-full">
                      <div
                        className="flex flex-wrap justify-center gap-3 items-center"
                        aria-hidden="true"
                      >
                        {Array.from({ length: Math.min(quantity, 10) }).map((_, idx) => (
                          <div
                            key={idx}
                            className="w-16 h-16 md:w-[74px] md:h-[74px] rounded-full border border-dashed border-white/[0.14] bg-surface-container/50 flex items-center justify-center font-mono text-xs text-on-surface-variant/50 tabular-nums"
                          >
                            {String(idx + 1).padStart(2, '0')}
                          </div>
                        ))}
                        {quantity > 10 && (
                          <div className="px-3 h-16 rounded-full border border-dashed border-white/[0.14] bg-surface-container/50 flex items-center justify-center font-mono text-xs text-on-surface-variant/65">
                            +{quantity - 10}
                          </div>
                        )}
                        {bonusEnabled && (
                          <div className="w-16 h-16 md:w-[74px] md:h-[74px] rounded-full border border-dashed border-secondary/45 bg-secondary/10 flex items-center justify-center font-mono text-[10px] text-secondary">
                            Bonus
                          </div>
                        )}
                      </div>
                      <p className="text-on-surface-variant text-xs">
                        Press <kbd className="kbd-cap">Space</kbd> or click Draw numbers to sample.
                      </p>
                    </div>
                  ) : (
                    latestDraw.map((num, i) => {
                      const label = formatBall(num);
                      const isLong = label.length > 4;
                      return (
                        <m.div
                          key={`${drawId}-${i}-${num}`}
                          initial={{ scale: 0.6, opacity: 0, y: 16 }}
                          animate={{ scale: 1, opacity: 1, y: 0 }}
                          transition={{
                            type: 'spring',
                            damping: 18,
                            stiffness: 210,
                            delay: Math.min(i * 0.05, 0.45),
                          }}
                          className={`${
                            isLong
                              ? 'px-5 h-16 rounded-xl text-xl md:text-2xl'
                              : 'w-20 h-20 md:w-[88px] md:h-[88px] rounded-full text-2xl md:text-3xl'
                          } bg-primary text-on-primary flex items-center justify-center font-bold font-mono tabular-nums shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_24px_-8px_rgba(229,185,78,0.35)] select-none`}
                        >
                          {label}
                        </m.div>
                      );
                    })
                  )}
                  {latestBonus !== null && (
                    <m.div
                      key={`${drawId}-bonus-${latestBonus}`}
                      initial={{ scale: 0.6, opacity: 0, y: 16 }}
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      transition={{ type: 'spring', damping: 18, stiffness: 210, delay: 0.3 }}
                      title="Bonus Ball"
                      className="w-20 h-20 md:w-[88px] md:h-[88px] rounded-full text-2xl md:text-3xl bg-secondary text-on-secondary flex items-center justify-center font-bold font-mono tabular-nums shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_8px_24px_-8px_rgba(212,114,78,0.35)] select-none relative"
                    >
                      <span className="absolute -top-2.5 px-1.5 py-0.5 rounded bg-background border border-secondary/50 text-[10px] font-mono text-secondary">
                        Bonus
                      </span>
                      {formatBall(latestBonus)}
                    </m.div>
                  )}
                </div>

                {latestDraw.length > 0 && (
                  <div className="mt-8 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleSaveBatch}
                      disabled={isLatestSaved}
                      className="btn-secondary px-4 py-2 text-xs"
                    >
                      {isLatestSaved ? (
                        <Check size={14} weight="bold" className="text-primary" aria-hidden="true" />
                      ) : (
                        <FloppyDisk size={14} weight="regular" aria-hidden="true" />
                      )}
                      {isLatestSaved ? 'Saved' : 'Save batch'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyAll}
                      className="btn-secondary px-4 py-2 text-xs"
                      aria-live="polite"
                    >
                      {copied ? (
                        <Check size={14} weight="bold" className="text-primary" aria-hidden="true" />
                      ) : (
                        <Copy size={14} weight="regular" aria-hidden="true" />
                      )}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    {latestReceipt && (
                      <button
                        type="button"
                        onClick={() => void handleCopyProof()}
                        className="btn-secondary px-4 py-2 text-xs text-success border-success/30 hover:border-success/50"
                      >
                        <ShieldCheck size={14} weight="regular" aria-hidden="true" />
                        {proofCopied ? 'Proof copied' : `Proof #${latestReceipt.digest.slice(0, 6)}`}
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="hidden display-only-bar w-full items-center justify-between gap-4 pt-4 border-t border-white/[0.06] shrink-0">
                <span className="text-xs text-on-surface-variant">
                  Press <kbd className="kbd-cap">Space</kbd> to draw
                </span>
                <button
                  type="button"
                  onClick={handleDrawNumbers}
                  disabled={!canDraw}
                  className="btn-primary px-7 py-3 text-sm"
                >
                  <DiceFive size={17} weight="bold" aria-hidden="true" />
                  {isDrawing ? 'Drawing...' : 'Draw numbers'}
                </button>
              </div>
            </div>
          </div>

          <div className="display-hide space-y-3.5">
            <div className="flex justify-between items-center">
              <h2 className="text-sm font-semibold text-on-surface">
                Batch history{' '}
                <span className="font-mono text-on-surface-variant tabular-nums">
                  ({batches.length})
                </span>
              </h2>
              {(batches.length > 0 || drawnNumbers.length > 0) && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="btn-ghost px-2.5 py-1 text-xs"
                >
                  Clear history
                </button>
              )}
            </div>
            <div className="studio-panel divide-y divide-white/[0.05] max-h-[360px] overflow-y-auto custom-scrollbar">
              {batches.length === 0 ? (
                <div className="p-8 text-center text-on-surface-variant text-sm">
                  No batches saved yet.
                </div>
              ) : (
                batches.map((batch) => (
                  <div
                    key={batch.id}
                    className="flex items-center justify-between gap-4 p-4 hover:bg-white/[0.02] transition-colors"
                  >
                    <div className="flex items-center gap-5 min-w-0 flex-1">
                      <div className="text-left shrink-0">
                        <p className="text-xs font-medium text-on-surface">
                          Batch #{batch.batchNumber}
                        </p>
                        <p className="text-[11px] font-mono text-on-surface-variant tabular-nums">
                          {new Date(batch.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          · [{batch.min}..{batch.max}]
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {batch.numbers.map((num, idx) => (
                          <span
                            key={idx}
                            className="min-w-[30px] h-7 px-2 rounded-md bg-surface-container-lowest border border-white/[0.07] flex items-center justify-center text-xs text-primary font-medium font-mono tabular-nums"
                          >
                            {formatBall(num)}
                          </span>
                        ))}
                        {batch.bonusNumber !== undefined && (
                          <span
                            title="Bonus Ball"
                            className="min-w-[30px] h-7 px-2 rounded-md bg-secondary/15 border border-secondary/40 flex items-center justify-center text-xs text-secondary font-medium font-mono tabular-nums"
                          >
                            +{formatBall(batch.bonusNumber)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCopyBatch(batch)}
                        aria-label={`Copy batch ${batch.batchNumber}`}
                        className="btn-ghost p-2"
                      >
                        {copiedBatchId === batch.id ? (
                          <Check size={15} weight="bold" className="text-primary" aria-hidden="true" />
                        ) : (
                          <Copy size={15} weight="regular" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBatch(batch.id)}
                        aria-label={`Delete batch ${batch.batchNumber}`}
                        className="btn-ghost p-2 hover:text-error"
                      >
                        <Trash size={15} weight="regular" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </m.div>
  );
}
