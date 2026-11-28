import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { NumberBatchEntry, ActivityEntry, Settings } from '../types';
import { useSoundEffects } from '../hooks/useSoundEffects';
import { useTransientFlag } from '../hooks/useTransientFlag';
import { createActivity, copyToClipboard } from '../utils';
import { safeParseJSON } from '../state';
import { STORAGE_KEYS } from '../storageKeys';

interface NumberViewProps {
  batches: NumberBatchEntry[];
  onAddBatch: (batch: NumberBatchEntry) => void;
  onAddActivity: (activity: ActivityEntry) => void;
  onClearBatches: () => void;
  settings: Settings;
}

const DRAW_DELAY_MS = 800;

export default function NumberView({
  batches,
  onAddBatch,
  onAddActivity,
  onClearBatches,
  settings,
}: NumberViewProps) {
  const [minVal, setMinVal] = useState(1);
  const [maxVal, setMaxVal] = useState(99);
  const [quantity, setQuantity] = useState(6);
  const [latestDraw, setLatestDraw] = useState<number[]>([]);
  const [drawId, setDrawId] = useState(0);
  const [savedDrawId, setSavedDrawId] = useState<number | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const drawTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [copied, markCopied] = useTransientFlag();
  const [excludeDrawn, setExcludeDrawn] = useState(false);
  const [drawnNumbers, setDrawnNumbers] = useState<Set<number>>(() => {
    try {
      const saved = safeParseJSON<number[]>(localStorage.getItem(STORAGE_KEYS.drawnNumbers), []);
      return new Set(saved);
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.drawnNumbers, JSON.stringify([...drawnNumbers]));
    } catch {
      // ignore quota and storage availability errors
    }
  }, [drawnNumbers]);

  // Leaving Number mode mid-draw cancels the pending reveal so no ghost activity is logged.
  useEffect(() => {
    return () => {
      if (drawTimerRef.current) {
        clearTimeout(drawTimerRef.current);
        drawTimerRef.current = null;
      }
    };
  }, []);

  const { playReveal } = useSoundEffects({ soundEnabled: settings.soundEnabled });

  // Odds are computed on the same normalized range and pool the draw actually uses.
  const odds = useMemo(() => {
    const lo = Math.min(minVal, maxVal);
    const hi = Math.max(minVal, maxVal);
    const rangeSize = hi - lo + 1;

    let excludedInRange = 0;
    if (excludeDrawn) {
      drawnNumbers.forEach((num) => {
        if (num >= lo && num <= hi) excludedInRange++;
      });
    }
    const n = rangeSize - excludedInRange;
    const k = Math.min(n, quantity);
    if (n <= 0 || k <= 0) return null;

    // C(n, k) computed on the smaller side for fewer iterations.
    const r = Math.min(k, n - k);
    let combinations = 1;
    for (let i = 1; i <= r; i++) {
      combinations *= (n - r + i) / i;
    }
    const exactSet = 1 / combinations;
    const perNumber = k / n;

    const formatPct = (p: number, digits: number) => {
      const pct = p * 100;
      if (pct > 0 && pct < 1 / 10 ** digits) return `< ${(1 / 10 ** digits).toFixed(digits)}%`;
      return `${pct.toFixed(digits)}%`;
    };

    return {
      exactSet: formatPct(exactSet, 8),
      perNumber: formatPct(perNumber, 2),
      n,
      k,
    };
  }, [minVal, maxVal, quantity, excludeDrawn, drawnNumbers]);

  const handleDrawNumbers = () => {
    if (isDrawing) return;
    setIsDrawing(true);

    const rangeStart = Math.min(minVal, maxVal);
    const rangeEnd = Math.max(minVal, maxVal);
    const poolSize = rangeEnd - rangeStart + 1;
    const drawSize = Math.min(poolSize, quantity);

    let available = Array.from({ length: poolSize }, (_, i) => rangeStart + i);
    
    if (excludeDrawn) {
      available = available.filter((num) => !drawnNumbers.has(num));
    }

    const drawn: number[] = [];

    for (let i = 0; i < Math.min(drawSize, available.length); i++) {
      const idx = Math.floor(Math.random() * available.length);
      drawn.push(available[idx]);
      available.splice(idx, 1);
    }

    drawn.sort((a, b) => a - b);

    drawTimerRef.current = setTimeout(() => {
      drawTimerRef.current = null;
      setLatestDraw(drawn);
      setDrawId((prev) => prev + 1);
      setIsDrawing(false);
      playReveal();

      if (excludeDrawn) {
        setDrawnNumbers((prev) => {
          const newSet = new Set(prev);
          drawn.forEach((num) => newSet.add(num));
          return newSet;
        });
      }

      onAddActivity(createActivity('number', `Drew numbers: [${drawn.join(', ')}]`, 'Number Mode'));
    }, DRAW_DELAY_MS);
  };

  const isLatestSaved = drawId > 0 && savedDrawId === drawId;

  const handleSaveBatch = () => {
    if (isLatestSaved || latestDraw.length === 0) return;
    // Derived from the highest existing batch number, so it never repeats within the list.
    const nextBatchNum = batches.reduce((max, b) => Math.max(max, b.batchNumber), 0) + 1;
    const newBatch: NumberBatchEntry = {
      id: 'batch-' + Date.now(),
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
    const text = latestDraw.join(', ');
    if (await copyToClipboard(text)) markCopied();
  };

  const handleClearHistory = () => {
    if (!confirm('Clear batch history and the drawn-number record? This cannot be undone.')) return;
    onClearBatches();
    setDrawnNumbers(new Set());
    setLatestDraw([]);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className="space-y-16"
    >
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-surface-container p-8 rounded-lg shadow-xl border border-white/5">
            <h2 className="text-xs font-bold uppercase tracking-widest text-primary mb-6">Parameters</h2>
            <div className="space-y-8">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label htmlFor="num-min" className="text-xs font-bold uppercase tracking-wider text-on-surface-variant/70">Min Value</label>
                  <input
                    id="num-min"
                    value={minVal}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '' || val === '-') {
                        setMinVal(val === '-' ? -0 : 0);
                      } else {
                        const parsed = parseInt(val, 10);
                        if (!isNaN(parsed)) setMinVal(parsed);
                      }
                    }}
                    className="w-full bg-surface-container-lowest border border-outline-variant/10 rounded-md p-4 text-primary font-mono focus:ring-1 focus:ring-primary/40 focus:border-primary/40 outline-none text-sm transition-all"
                    type="number"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="num-max" className="text-xs font-bold uppercase tracking-wider text-on-surface-variant/70">Max Value</label>
                  <input
                    id="num-max"
                    value={maxVal}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '' || val === '-') {
                        setMaxVal(val === '-' ? -0 : 0);
                      } else {
                        const parsed = parseInt(val, 10);
                        if (!isNaN(parsed)) setMaxVal(parsed);
                      }
                    }}
                    className="w-full bg-surface-container-lowest border border-outline-variant/10 rounded-md p-4 text-primary font-mono focus:ring-1 focus:ring-primary/40 focus:border-primary/40 outline-none text-sm transition-all"
                    type="number"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <label htmlFor="num-qty" className="text-xs font-bold uppercase tracking-wider text-on-surface-variant/70">Quantity</label>
                  <span className="text-primary font-bold font-mono">{quantity.toString().padStart(2, '0')}</span>
                </div>
                <input
                  id="num-qty"
                  value={quantity}
                  onChange={(e) => setQuantity(parseInt(e.target.value, 10) || 1)}
                  className="w-full h-1 bg-surface-container-lowest rounded-full appearance-none cursor-pointer accent-primary focus:outline-none"
                  max="20"
                  min="1"
                  type="range"
                />
              </div>

              <div className="flex items-center justify-between">
                <span id="num-exclude-label" className="text-sm font-medium text-on-surface">Exclude Drawn Numbers</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={excludeDrawn}
                  aria-labelledby="num-exclude-label"
                  onClick={() => setExcludeDrawn(!excludeDrawn)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                    excludeDrawn ? 'bg-primary' : 'bg-surface-container-highest'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-on-primary transition-transform ${
                      excludeDrawn ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              <p className="text-xs text-on-surface-variant/60">Prevent previously drawn numbers from being selected again</p>

              <button
                onClick={handleDrawNumbers}
                disabled={isDrawing}
                className="w-full py-5 bg-gradient-to-br from-primary to-primary-container hover:brightness-110 disabled:opacity-50 text-on-primary font-bold rounded-xl active:scale-95 transition-all shadow-xl shadow-primary/15 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">casino</span>
                {isDrawing ? 'DRAWING...' : 'Draw Numbers'}
              </button>
            </div>
          </div>

          <div className="bg-surface-container-high p-8 rounded-lg relative overflow-hidden group border border-white/5 shadow-lg">
            <div className="relative z-10 space-y-4">
              <div>
                <p className="text-on-surface-variant/70 text-xs font-bold uppercase tracking-widest mb-1.5">Odds of this exact set</p>
                <h3 className="text-3xl font-bold font-headline text-primary font-mono">{odds ? odds.exactSet : '—'}</h3>
              </div>
              <div>
                <p className="text-on-surface-variant/70 text-xs font-bold uppercase tracking-widest mb-1">Chance per number</p>
                <p className="text-lg font-bold font-mono text-on-surface">{odds ? odds.perNumber : '—'}</p>
              </div>
              <p className="text-xs text-on-surface-variant/60">
                {odds ? `Pool of ${odds.n} numbers, drawing ${odds.k}.` : 'No numbers left in the pool to draw.'}
              </p>
            </div>
            <div className="absolute -right-4 -bottom-4 opacity-10 group-hover:opacity-25 transition-opacity duration-300 pointer-events-none">
              <span className="material-symbols-outlined text-[120px] text-primary" aria-hidden="true">calculate</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-8">
          <div className="bg-surface-container-low rounded-lg p-1 text-center border border-white/5 shadow-2xl">
            <div className="py-12 px-4 rounded-[1.75rem] bg-[#131313] relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-tr from-primary/5 to-transparent"></div>
              <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-on-surface-variant/60 mb-12 relative z-10">Latest Draw Result</h2>

              <div className="flex flex-wrap justify-center gap-6 relative z-10 min-h-[100px] items-center">
                {latestDraw.length === 0 ? (
                  <div className="text-on-surface-variant/60 text-sm">
                    Set range and quantity, then draw
                  </div>
                ) : (
                  latestDraw.map((num, i) => (
                    <motion.div
                      key={`${num}-${i}`}
                      initial={{ scale: 0.3, opacity: 0, y: 30 }}
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      transition={{ type: 'spring', damping: 12, stiffness: 100, delay: i * 0.1 }}
                      className="w-20 h-20 md:w-24 md:h-24 rounded-full bg-gradient-to-br from-primary to-primary-container flex items-center justify-center text-on-primary text-3xl md:text-4xl font-extrabold shadow-2xl shadow-primary/20 border-t-2 border-white/20 select-none"
                    >
                      {num.toString().padStart(2, '0')}
                    </motion.div>
                  ))
                )}
              </div>

              {latestDraw.length > 0 && (
                <div className="mt-12 flex justify-center gap-4 relative z-10">
                  <button
                    onClick={handleSaveBatch}
                    disabled={isLatestSaved}
                    className="px-6 py-3 rounded-full bg-surface-container-highest text-primary text-xs font-bold uppercase tracking-widest hover:bg-surface-variant transition-colors border border-primary/10 disabled:opacity-60 disabled:pointer-events-none cursor-pointer"
                  >
                    {isLatestSaved ? 'Saved' : 'Save to Batch'}
                  </button>
                  <button
                    onClick={handleCopyAll}
                    className="px-6 py-3 rounded-full bg-transparent border-2 border-outline-variant/30 text-on-surface-variant text-xs font-bold uppercase tracking-widest hover:border-primary/50 transition-colors cursor-pointer"
                    aria-live="polite"
                  >
                    {copied ? 'Copied' : 'Copy All'}
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-6">
            <div className="flex justify-between items-end">
              <h2 className="text-2xl font-bold text-on-surface font-headline">Batch History</h2>
              <button
                onClick={handleClearHistory}
                className="px-4 py-2 rounded-full border border-outline-variant/30 text-xs font-bold uppercase tracking-widest hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer"
              >
                Clear History
              </button>
            </div>
            <div className="space-y-4 max-h-[360px] overflow-y-auto pr-1 custom-scrollbar">
              {batches.length === 0 ? (
                <div className="p-8 text-center text-on-surface-variant/60 bg-surface-container rounded-lg border border-dashed border-outline-variant/15">
                  No batches saved yet.
                </div>
              ) : (
                batches.map((batch) => (
                  <div
                    key={batch.id}
                    className="flex items-center justify-between p-6 bg-surface-container hover:bg-surface-container-high rounded-lg group border border-white/5 transition-colors shadow-md"
                  >
                    <div className="flex items-center gap-8">
                      <div className="text-left">
                        <p className="text-[10px] uppercase tracking-widest text-primary font-bold mb-1">Batch #{batch.batchNumber}</p>
                        <p className="text-sm font-bold text-on-surface">
                          {new Date(batch.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {batch.numbers.map((num, idx) => (
                          <span
                            key={idx}
                            className="w-8 h-8 rounded-full bg-surface-container-lowest border border-white/5 flex items-center justify-center text-xs text-primary font-bold shadow-sm"
                          >
                            {num.toString().padStart(2, '0')}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </motion.div>
  );
}
