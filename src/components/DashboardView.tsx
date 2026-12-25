import { m } from 'motion/react';
import { ArrowUpRight } from '@phosphor-icons/react';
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
  const indexRows = [
    {
      num: '01',
      mode: 'wheel' as const,
      title: 'The Wheel',
      desc: 'Flick-spin physics canvas with weighted slices, prize queues, and absent re-spin.',
      meta: `${contestantCount} entries · ${totalSpins} spins`,
    },
    {
      num: '02',
      mode: 'number' as const,
      title: 'Numbers',
      desc: 'Cryptographically fair draws up to ±1B with Powerball bonus ball and SHA-256 proof.',
      meta: `${batchCount} saved batches`,
    },
    {
      num: '03',
      mode: 'group' as const,
      title: 'Teams',
      desc: 'Balanced rosters with pinned captains, keep-apart rules, and high-DPI PNG export.',
      meta: `${rosterCount} saved rosters`,
    },
  ];

  return (
    <m.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -14 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-16 md:space-y-20 pt-4 md:pt-8"
    >
      {/* Asymmetric Editorial Poster Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end pb-12 border-b border-white/[0.12]">
        <div className="lg:col-span-8 space-y-6">
          <h1 className="font-headline font-extrabold tracking-[-0.04em] leading-[0.94] text-[clamp(3.2rem,8.5vw,7.2rem)] text-on-surface">
            CHANCE,
            <br />
            <span className="text-secondary">CURATED.</span>
          </h1>
        </div>

        <div className="lg:col-span-4 space-y-6 lg:pb-2">
          <p className="text-on-surface-variant text-base leading-relaxed max-w-[36ch]">
            A high-contrast interactive stage for live raffles, verifiable number draws, and balanced teams.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('wheel')}
              className="editorial-btn-accent px-7 py-3.5 text-sm uppercase tracking-[0.12em] inline-flex items-center gap-2"
            >
              Open Wheel
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('number')}
              className="editorial-btn-ghost px-6 py-3.5 text-sm font-headline font-bold uppercase tracking-[0.12em]"
            >
              Numbers
            </button>
          </div>
        </div>
      </section>

      {/* Full-Width Hairline Editorial Index */}
      <section aria-label="Randomizer Modes">
        <div className="divide-y divide-white/[0.12] border-b border-white/[0.12]">
          {indexRows.map((row) => (
            <button
              key={row.mode}
              type="button"
              onClick={() => onNavigate(row.mode)}
              className="w-full text-left py-8 md:py-10 group grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-baseline cursor-pointer transition-colors hover:bg-white/[0.02] px-2 -mx-2"
            >
              <span className="md:col-span-1 font-mono text-xs tracking-[0.2em] text-on-surface-variant group-hover:text-secondary transition-colors">
                {row.num}
              </span>
              <h2 className="md:col-span-4 font-headline font-extrabold text-3xl md:text-5xl tracking-[-0.03em] text-on-surface group-hover:translate-x-2 transition-transform duration-300">
                {row.title}
              </h2>
              <p className="md:col-span-4 text-sm text-on-surface-variant leading-relaxed">
                {row.desc}
              </p>
              <div className="md:col-span-3 flex items-center justify-between md:justify-end gap-4">
                <span className="font-mono text-xs text-on-surface-variant/80">{row.meta}</span>
                <ArrowUpRight
                  className="w-6 h-6 text-on-surface-variant group-hover:text-secondary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0"
                  aria-hidden="true"
                />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Minimal Editorial Footer Strip: Latest Winner + Recent Log */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-8">
        <div className="lg:col-span-4 space-y-3">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-on-surface-variant">
            Latest Winner
          </p>
          {lastWinnerName ? (
            <div>
              <p className="font-headline font-extrabold text-3xl md:text-4xl tracking-tight text-on-surface break-words">
                {lastWinnerName}
              </p>
              {lastWinnerTimestamp && (
                <p className="font-mono text-xs text-on-surface-variant mt-1.5">
                  {new Date(lastWinnerTimestamp).toLocaleString([], {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </p>
              )}
            </div>
          ) : (
            <p className="font-headline text-2xl text-on-surface-variant/50">None yet</p>
          )}
        </div>

        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-on-surface-variant">
              Recent Activity ({activities.length})
            </p>
            {activities.length > 0 && (
              <button
                type="button"
                onClick={onClearActivities}
                className="font-mono text-[11px] uppercase tracking-[0.16em] text-on-surface-variant hover:text-secondary transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          {activities.length === 0 ? (
            <p className="text-sm text-on-surface-variant/60">
              Your session trail will appear here as you spin, draw, or organize.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
              {activities.slice(0, 6).map((act) => (
                <div
                  key={act.id}
                  className="py-3 flex items-baseline justify-between gap-4 text-sm"
                >
                  <span className="font-medium text-on-surface truncate">{act.title}</span>
                  <span className="font-mono text-[11px] text-on-surface-variant shrink-0 tabular-nums">
                    {new Date(act.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </m.div>
  );
}
