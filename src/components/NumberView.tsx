import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { m } from 'motion/react';
import {
  Calculator,
  Check,
  Copy,
  Dices,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { ActivityEntry, NumberBatchEntry, Settings } from '../types';
import { useSoundEffects } from '../hooks/useSoundEffects';
import { useTransientFlag } from '../hooks/useTransientFlag';
import { copyToClipboard, createActivity, prefersReducedMotion } from '../utils';
import { computeDrawOdds, drawNumbers, generateId } from '../lib/random';
import Switch from './ui/Switch';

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
  { label: '6 / 49', min: 1, max: 49, qty: 6 },
  { label: '1 – 100', min: 1, max: 100, qty: 1 },
  { label: 'Dice (1–6)', min: 1, max: 6, qty: 2 },
  { label: '-50 .. 50', min: -50, max: 50, qty: 5 },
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
  const [drawId, setDrawId] = useState(0);
  const [savedDrawId, setSavedDrawId] = useState<number | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [excludeDrawn, setExcludeDrawn] = useState(false);
  const [allowDuplicates, setAllowDuplicates] = useState(false);
  const [copiedBatchId, setCopiedBatchId] = useState<string | null>(null);
  const [copied, markCopied] = useTransientFlag();

  const drawTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const drawnSet = useMemo(() => new Set(drawnNumbers), [drawnNumbers]);

  const minVal = useMemo(() => parseClampedInt(minInput), [minInput]);
  const maxVal = useMemo(() => parseClampedInt(maxInput), [maxInput]);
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

    const delay = prefersReducedMotion() ? 60 : DRAW_DELAY_MS;
    drawTimerRef.current = setTimeout(() => {
      drawTimerRef.current = null;
      setLatestDraw(drawn);
      setDrawId((prev) => prev + 1);
      setIsDrawing(false);
      playReveal();

      if (excludeDrawn && drawn.length > 0) {
        onAddDrawnNumbers(drawn);
      }

      if (drawn.length > 0) {
        onAddActivity(
          createActivity('number', `Drew numbers: [${drawn.join(', ')}]`, 'Number Mode')
        );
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
      min: Math.min(minVal, maxVal),
      max: Math.max(minVal, maxVal),
    };
    onAddBatch(newBatch);
    setSavedDrawId(drawId);
    onAddActivity(createActivity('number', `Saved Batch #${nextBatchNum}`, 'Number Mode'));
  };

  const handleCopyAll = async () => {
    if (latestDraw.length === 0) return;
    if (await copyToClipboard(latestDraw.join(', '))) markCopied();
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
  };

  const formatBall = (num: number) => {
    if (num >= 0 && num < 10) return `0${num}`;
    return String(num);
  };

  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="space-y-12"
    >
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-surface-container p-6 md:p-7 rounded-xl shadow-xl border border-white/5 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-widest text-primary">Parameters</h2>
              <span className="text-[10px] font-mono text-on-surface-variant/70">CSPRNG</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="px-2.5 py-1 rounded-full bg-surface-container-lowest border border-white/5 text-[11px] font-semibold text-on-surface-variant hover:text-primary hover:border-primary/30 transition-colors cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="num-min"
                  className="text-xs font-bold uppercase tracking-wider text-on-surface-variant/75"
                >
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
                  className="w-full bg-surface-container-lowest border border-outline-variant/20 rounded-lg p-3.5 text-primary font-mono focus:ring-1 focus:ring-primary/40 focus:border-primary/40 outline-none text-sm transition-all"
                  type="text"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="num-max"
                  className="text-xs font-bold uppercase tracking-wider text-on-surface-variant/75"
                >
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
                  className="w-full bg-surface-container-lowest border border-outline-variant/20 rounded-lg p-3.5 text-primary font-mono focus:ring-1 focus:ring-primary/40 focus:border-primary/40 outline-none text-sm transition-all"
                  type="text"
                />
              </div>
            </div>

            {!isRangeValid && (
              <p className="text-xs text-error" role="alert">
                Enter valid whole numbers between -1,000,000,000 and 1,000,000,000.
              </p>
            )}

            <div className="space-y-3">
              <div className="flex justify-between items-center gap-3">
                <label
                  htmlFor="num-qty-input"
                  className="text-xs font-bold uppercase tracking-wider text-on-surface-variant/75"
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
                    if (!Number.isNaN(parsed)) {
                      setQuantity(Math.max(1, Math.min(100, parsed)));
                    }
                  }}
                  className="w-16 text-right bg-surface-container-lowest border border-outline-variant/20 rounded-md px-2 py-1 text-primary font-bold font-mono text-sm outline-none focus:border-primary/50"
                />
              </div>
              <input
                aria-label="Quantity slider"
                value={Math.min(20, quantity)}
                onChange={(e) => setQuantity(parseInt(e.target.value, 10) || 1)}
                className="w-full h-1.5 bg-surface-container-lowest rounded-full appearance-none cursor-pointer accent-primary"
                max="20"
                min="1"
                type="range"
              />
            </div>

            <div className="space-y-4 pt-1">
              <Switch
                id="num-exclude-label"
                label="Exclude Drawn Numbers"
                description="Prevent previously drawn numbers from being picked again."
                checked={excludeDrawn}
                onChange={setExcludeDrawn}
              />
              <Switch
                id="num-dupes-label"
                label="Allow Duplicates in Draw"
                description="Sample with replacement (e.g. rolling multiple dice)."
                checked={allowDuplicates}
                onChange={setAllowDuplicates}
              />
            </div>

            {excludeDrawn && poolStats && (
              <div className="p-3.5 rounded-lg bg-surface-container-lowest border border-white/5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-on-surface-variant">
                    Pool remaining:{' '}
                    <strong className="text-primary font-mono">
                      {poolStats.remaining.toLocaleString()}
                    </strong>{' '}
                    / {poolStats.total.toLocaleString()}
                  </span>
                  {poolStats.excludedInRange > 0 && (
                    <button
                      type="button"
                      onClick={onClearDrawnNumbers}
                      className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-primary hover:brightness-110 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      Reset Pool
                    </button>
                  )}
                </div>
                <div className="h-1.5 w-full rounded-full bg-surface-container-high overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-300"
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
              className="w-full py-4 bg-gradient-to-br from-primary to-primary-container hover:brightness-110 disabled:opacity-45 disabled:pointer-events-none text-on-primary font-bold rounded-xl active:scale-95 transition-all shadow-xl shadow-primary/15 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Dices className="w-5 h-5" aria-hidden="true" />
              {isDrawing
                ? 'DRAWING...'
                : odds === null && isRangeValid
                  ? 'Pool Exhausted'
                  : 'Draw Numbers'}
            </button>
          </div>

          <div className="bg-surface-container-high p-7 rounded-xl relative overflow-hidden group border border-white/5 shadow-lg">
            <div className="relative z-10 space-y-3.5">
              <div>
                <p className="text-on-surface-variant/75 text-xs font-bold uppercase tracking-widest mb-1">
                  Odds of this exact set
                </p>
                <h3 className="text-2xl font-bold font-headline text-primary font-mono">
                  {odds ? odds.exactSet : '—'}
                </h3>
                {odds && (
                  <p className="text-xs font-mono text-on-surface-variant mt-0.5">{odds.oneIn}</p>
                )}
              </div>
              <div>
                <p className="text-on-surface-variant/75 text-xs font-bold uppercase tracking-widest mb-0.5">
                  Chance per number
                </p>
                <p className="text-lg font-bold font-mono text-on-surface">
                  {odds ? odds.perNumber : '—'}
                </p>
              </div>
              <p className="text-xs text-on-surface-variant/65">
                {odds
                  ? `Pool of ${odds.n.toLocaleString()} numbers, drawing ${odds.k}.`
                  : 'No numbers available in the current range.'}
              </p>
            </div>
            <div
              className="absolute -right-4 -bottom-4 opacity-10 group-hover:opacity-20 transition-opacity duration-300 pointer-events-none"
              aria-hidden="true"
            >
              <Calculator className="w-28 h-28 text-primary" />
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-8">
          <div className="bg-surface-container-low rounded-xl p-1 text-center border border-white/5 shadow-2xl">
            <div className="py-12 px-5 rounded-[1.25rem] bg-[#131313] relative overflow-hidden">
              <div
                className="absolute inset-0 bg-gradient-to-tr from-primary/5 to-transparent pointer-events-none"
                aria-hidden="true"
              />
              <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-on-surface-variant/65 mb-10 relative z-10">
                Latest Draw Result
              </h2>

              <div
                aria-live="polite"
                className="flex flex-wrap justify-center gap-4 md:gap-5 relative z-10 min-h-[104px] items-center"
              >
                {latestDraw.length === 0 ? (
                  <div className="text-on-surface-variant/65 text-sm">
                    Set range and quantity, then press Draw Numbers (or Space)
                  </div>
                ) : (
                  latestDraw.map((num, i) => {
                    const label = formatBall(num);
                    const isLong = label.length > 4;
                    return (
                      <m.div
                        key={`${drawId}-${i}-${num}`}
                        initial={{ scale: 0.4, opacity: 0, y: 24 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        transition={{
                          type: 'spring',
                          damping: 14,
                          stiffness: 140,
                          delay: Math.min(i * 0.06, 0.6),
                        }}
                        className={`${
                          isLong
                            ? 'px-5 h-16 rounded-2xl text-xl md:text-2xl'
                            : 'w-20 h-20 md:w-24 md:h-24 rounded-full text-2xl md:text-4xl'
                        } bg-gradient-to-br from-primary to-primary-container flex items-center justify-center text-on-primary font-extrabold font-mono shadow-2xl shadow-primary/20 border-t-2 border-white/25 select-none`}
                      >
                        {label}
                      </m.div>
                    );
                  })
                )}
              </div>

              {latestDraw.length > 0 && (
                <div className="mt-10 flex flex-wrap justify-center gap-3 relative z-10">
                  <button
                    type="button"
                    onClick={handleSaveBatch}
                    disabled={isLatestSaved}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-surface-container-highest text-primary text-xs font-bold uppercase tracking-widest hover:bg-surface-variant transition-colors border border-primary/15 disabled:opacity-55 disabled:pointer-events-none cursor-pointer"
                  >
                    {isLatestSaved ? (
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {isLatestSaved ? 'Saved' : 'Save to Batch'}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyAll}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-transparent border border-outline-variant/40 text-on-surface-variant text-xs font-bold uppercase tracking-widest hover:border-primary/50 hover:text-on-surface transition-colors cursor-pointer"
                    aria-live="polite"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {copied ? 'Copied' : 'Copy All'}
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-5">
            <div className="flex justify-between items-end">
              <h2 className="text-2xl font-bold text-on-surface font-headline">
                Batch History ({batches.length})
              </h2>
              {(batches.length > 0 || drawnNumbers.length > 0) && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="px-4 py-1.5 rounded-full border border-outline-variant/30 text-xs font-bold uppercase tracking-widest hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer"
                >
                  Clear History
                </button>
              )}
            </div>
            <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1 custom-scrollbar">
              {batches.length === 0 ? (
                <div className="p-8 text-center text-on-surface-variant/65 bg-surface-container rounded-xl border border-dashed border-outline-variant/20 text-sm">
                  No batches saved yet.
                </div>
              ) : (
                batches.map((batch) => (
                  <div
                    key={batch.id}
                    className="flex items-center justify-between gap-4 p-5 bg-surface-container hover:bg-surface-container-high rounded-xl border border-white/5 transition-colors shadow-md"
                  >
                    <div className="flex items-center gap-6 min-w-0 flex-1">
                      <div className="text-left shrink-0">
                        <p className="text-[10px] uppercase tracking-widest text-primary font-bold mb-0.5">
                          Batch #{batch.batchNumber}
                        </p>
                        <p className="text-xs font-semibold text-on-surface">
                          {new Date(batch.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                        <p className="text-[10px] font-mono text-on-surface-variant/60">
                          [{batch.min}..{batch.max}]
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {batch.numbers.map((num, idx) => (
                          <span
                            key={idx}
                            className="min-w-[32px] h-8 px-2 rounded-full bg-surface-container-lowest border border-white/5 flex items-center justify-center text-xs text-primary font-bold font-mono shadow-sm"
                          >
                            {formatBall(num)}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCopyBatch(batch)}
                        aria-label={`Copy batch ${batch.batchNumber}`}
                        className="p-2 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container-lowest cursor-pointer"
                      >
                        {copiedBatchId === batch.id ? (
                          <Check className="w-4 h-4 text-primary" aria-hidden="true" />
                        ) : (
                          <Copy className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBatch(batch.id)}
                        aria-label={`Delete batch ${batch.batchNumber}`}
                        className="p-2 rounded-lg text-on-surface-variant hover:text-error hover:bg-error/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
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
