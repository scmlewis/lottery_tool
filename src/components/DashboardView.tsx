import { m } from 'motion/react';
import {
  ArrowUpRight,
  ClockCounterClockwise,
  Compass,
  Hash,
  ShieldCheck,
  Trophy,
  UsersThree,
} from '@phosphor-icons/react';
import { AppMode, ActivityEntry } from '../types';

interface DashboardViewProps {
  onNavigate: (mode: AppMode) => void;
  activities: ActivityEntry[];
  lastWinnerName?: string;
  lastWinnerTimestamp?: number | null;
  contestantCount: number;
  rosterCount: number;
  totalSpins: number;
  batchCount: number;
  onClearActivities: () => void;
}

export default function DashboardView({
  onNavigate,
  activities,
  lastWinnerName,
  lastWinnerTimestamp,
  contestantCount,
  rosterCount,
  totalSpins,
  batchCount,
  onClearActivities,
}: DashboardViewProps) {
  return (
    <m.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-10"
    >
      {/* Editorial Hero Header — Left-aligned, restrained, zero glowing orbs */}
      <section className="pt-2 pb-2 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
        <div className="space-y-4 max-w-xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-on-surface-variant">
            <ShieldCheck size={15} weight="regular" className="text-primary" aria-hidden="true" />
            <span>Web Crypto CSPRNG · SHA-256 receipts · Offline ready</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tighter text-on-surface leading-[1.06] text-balance">
            Precision randomizer for live draws and teams.
          </h1>
          <p className="text-on-surface-variant text-base leading-relaxed max-w-[52ch]">
            Flick-spin a physics wheel with prize queues, sample verifiable number sets, or balance
            groups with pinned captains.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('wheel')}
            className="group btn-primary pl-5 pr-2 py-2 rounded-full text-sm"
          >
            <span>Open wheel</span>
            <span className="w-8 h-8 rounded-full bg-black/15 flex items-center justify-center transition-transform duration-200 ease-expo group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
              <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('number')}
            className="btn-secondary px-5 py-2.5 rounded-full text-sm"
          >
            Draw numbers
          </button>
        </div>
      </section>

      {/* Asymmetrical Bento Mode Switchboard — Double-Bezel machined containers */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5" aria-label="Randomizer modes">
        {/* Featured Primary Mode: Physics Wheel (7 cols) */}
        <button
          type="button"
          onClick={() => onNavigate('wheel')}
          className="lg:col-span-7 text-left group bezel-outer transition-all duration-300 ease-expo hover:ring-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 cursor-pointer"
        >
          <div className="bezel-inner h-full p-7 sm:p-8 flex flex-col justify-between gap-8 relative overflow-hidden">
            {/* Subtle machined dial rings — pure geometric hairline, not a fake screenshot */}
            <div
              className="pointer-events-none absolute -right-16 -bottom-16 w-64 h-64 rounded-full border border-white/[0.05] flex items-center justify-center transition-transform duration-700 ease-expo group-hover:rotate-12"
              aria-hidden="true"
            >
              <div className="w-44 h-44 rounded-full border border-dashed border-primary/20 flex items-center justify-center">
                <div className="w-20 h-20 rounded-full border border-white/[0.07]" />
              </div>
            </div>

            <div className="relative z-10 flex items-start justify-between gap-4">
              <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 text-primary flex items-center justify-center">
                <Compass size={20} weight="regular" aria-hidden="true" />
              </div>
              <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                {contestantCount} {contestantCount === 1 ? 'entry' : 'entries'} · {totalSpins}{' '}
                {totalSpins === 1 ? 'spin' : 'spins'}
              </span>
            </div>

            <div className="relative z-10 space-y-2 max-w-md">
              <h2 className="text-2xl font-semibold tracking-tight text-on-surface group-hover:text-primary transition-colors">
                Physics Wheel
              </h2>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                Drag and flick the rim with spring flapper physics, weighted slices, absent-entry
                pausing, prize queues, and verifiable draw receipts.
              </p>
            </div>

            <div className="relative z-10 flex items-center justify-between pt-4 border-t border-white/[0.06]">
              <span className="text-xs font-medium text-on-surface group-hover:text-primary transition-colors">
                Launch wheel stage
              </span>
              <span className="w-7 h-7 rounded-full bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-on-surface-variant group-hover:text-primary group-hover:border-primary/40 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
              </span>
            </div>
          </div>
        </button>

        {/* Secondary Modes Stacked (5 cols) */}
        <div className="lg:col-span-5 grid grid-cols-1 gap-5">
          <button
            type="button"
            onClick={() => onNavigate('number')}
            className="text-left group bezel-outer transition-all duration-300 ease-expo hover:ring-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 cursor-pointer"
          >
            <div className="bezel-inner h-full p-6 flex flex-col justify-between gap-5">
              <div className="flex items-center justify-between gap-3">
                <div className="w-9 h-9 rounded-lg bg-surface-container-high border border-white/[0.08] text-primary flex items-center justify-center">
                  <Hash size={18} weight="regular" aria-hidden="true" />
                </div>
                <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                  {batchCount} saved {batchCount === 1 ? 'batch' : 'batches'}
                </span>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold tracking-tight text-on-surface group-hover:text-primary transition-colors">
                    Number Generator
                  </h2>
                  <ArrowUpRight
                    size={16}
                    weight="bold"
                    className="text-on-surface-variant group-hover:text-primary transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </div>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Unbiased draws up to ±1B with Powerball bonus ball, exclusion pool, and exact
                  combinatorial odds.
                </p>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('group')}
            className="text-left group bezel-outer transition-all duration-300 ease-expo hover:ring-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 cursor-pointer"
          >
            <div className="bezel-inner h-full p-6 flex flex-col justify-between gap-5">
              <div className="flex items-center justify-between gap-3">
                <div className="w-9 h-9 rounded-lg bg-surface-container-high border border-white/[0.08] text-primary flex items-center justify-center">
                  <UsersThree size={18} weight="regular" aria-hidden="true" />
                </div>
                <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                  {rosterCount} saved {rosterCount === 1 ? 'roster' : 'rosters'}
                </span>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold tracking-tight text-on-surface group-hover:text-primary transition-colors">
                    Team Organizer
                  </h2>
                  <ArrowUpRight
                    size={16}
                    weight="bold"
                    className="text-on-surface-variant group-hover:text-primary transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </div>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Balanced team splits with keep-apart rules, pinned captains, and PNG sheet export.
                </p>
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Activity Feed & Latest Winner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2 border-t border-white/[0.06]">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-on-surface flex items-center gap-2">
              <ClockCounterClockwise size={16} weight="regular" className="text-primary" aria-hidden="true" />
              Recent activity
            </h2>
            {activities.length > 0 && (
              <button
                type="button"
                onClick={onClearActivities}
                className="btn-ghost px-2.5 py-1 text-xs"
              >
                Clear
              </button>
            )}
          </div>

          <div className="studio-panel divide-y divide-white/[0.05] overflow-hidden">
            {activities.length === 0 ? (
              <div className="px-6 py-10 text-center space-y-1">
                <p className="text-sm font-medium text-on-surface">No session activity yet</p>
                <p className="text-xs text-on-surface-variant">
                  Spin the wheel, draw numbers, or organize teams to log events here.
                </p>
              </div>
            ) : (
              activities.slice(0, 10).map((act) => {
                const Icon =
                  act.type === 'wheel' ? Compass : act.type === 'number' ? Hash : UsersThree;
                return (
                  <div
                    key={act.id}
                    className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-surface-container-lowest border border-white/[0.06] flex items-center justify-center shrink-0 text-on-surface-variant">
                        <Icon size={15} weight="regular" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-on-surface truncate">{act.title}</p>
                        <p className="text-xs text-on-surface-variant">{act.subtitle}</p>
                      </div>
                    </div>
                    <span className="text-xs font-mono text-on-surface-variant/75 shrink-0 tabular-nums">
                      {new Date(act.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <h2 className="text-sm font-semibold text-on-surface flex items-center gap-2">
            <Trophy size={16} weight="regular" className="text-primary" aria-hidden="true" />
            Latest winner
          </h2>

          <div className="studio-panel p-6 flex flex-col justify-between gap-6">
            {lastWinnerName ? (
              <div className="space-y-1.5">
                <p className="text-2xl font-semibold tracking-tight text-primary break-words">
                  {lastWinnerName}
                </p>
                {lastWinnerTimestamp && (
                  <p className="text-xs font-mono text-on-surface-variant tabular-nums">
                    {new Date(lastWinnerTimestamp).toLocaleString([], {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-sm font-medium text-on-surface-variant">No winner recorded</p>
                <p className="text-xs text-on-surface-variant/70">
                  Run a wheel spin to capture the latest outcome.
                </p>
              </div>
            )}

            <dl className="grid grid-cols-2 gap-3 pt-4 border-t border-white/[0.06]">
              <div>
                <dt className="text-[11px] text-on-surface-variant">Wheel entries</dt>
                <dd className="text-lg font-mono font-semibold text-on-surface tabular-nums mt-0.5">
                  {contestantCount.toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-on-surface-variant">Total spins</dt>
                <dd className="text-lg font-mono font-semibold text-on-surface tabular-nums mt-0.5">
                  {totalSpins.toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-on-surface-variant">Saved rosters</dt>
                <dd className="text-lg font-mono font-semibold text-on-surface tabular-nums mt-0.5">
                  {rosterCount.toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-on-surface-variant">Number batches</dt>
                <dd className="text-lg font-mono font-semibold text-on-surface tabular-nums mt-0.5">
                  {batchCount.toLocaleString()}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>
    </m.div>
  );
}
