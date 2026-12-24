import { m } from 'motion/react';
import {
  ArrowRight,
  Bookmark,
  Dices,
  Hash,
  History,
  Star,
  User,
  UserX,
  Users,
} from 'lucide-react';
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

const MODE_DECKS = [
  {
    code: '01',
    mode: 'wheel' as const,
    Icon: Dices,
    title: 'Physics Wheel',
    desc: 'Drag-to-spin canvas wheel with metallic pegs, flexing vermilion flapper, and weighted entries.',
    action: 'Launch Wheel',
  },
  {
    code: '02',
    mode: 'number' as const,
    Icon: Hash,
    title: 'Number Generator',
    desc: 'Unbiased Web Crypto number draws up to ±1B with live pool progress and exact odds.',
    action: 'Launch Number',
  },
  {
    code: '03',
    mode: 'group' as const,
    Icon: Users,
    title: 'Team Organizer',
    desc: 'Balanced grouping with keep-apart rules, manual member swaps, and UTF-8 CSV export.',
    action: 'Launch Group',
  },
];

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
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="space-y-8"
    >
      <section className="studio-panel p-7 md:p-10 relative overflow-hidden">
        <div
          className="absolute right-0 top-0 w-96 h-96 bg-[radial-gradient(circle_at_top_right,rgba(240,200,80,0.09),transparent_65%)] pointer-events-none"
          aria-hidden="true"
        />
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <h1 className="text-4xl md:text-5xl font-headline font-extrabold tracking-tight text-on-surface leading-[1.06]">
              Precision Randomizer <span className="text-primary">Studio</span>
            </h1>
            <p className="text-on-surface-variant text-base max-w-[52ch] leading-relaxed">
              Flick-spin a physics wheel, draw cryptographically fair numbers, or build balanced teams. Offline-ready and private.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('wheel')}
                className="studio-btn-vermilion px-6 py-3 text-sm tracking-wide inline-flex items-center gap-2"
              >
                Open Wheel
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('number')}
                className="px-5 py-3 rounded-md bg-surface-container-high border border-white/[0.1] text-on-surface font-semibold text-sm hover:border-primary/45 transition-colors cursor-pointer"
              >
                Draw Numbers
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            {[
              { label: 'WHEEL ENTRIES', value: contestantCount, Icon: Dices, accent: 'text-primary' },
              { label: 'TOTAL SPINS', value: totalSpins, Icon: Star, accent: 'text-secondary' },
              { label: 'SAVED ROSTERS', value: rosterCount, Icon: Bookmark, accent: 'text-on-surface' },
              { label: 'NUMBER BATCHES', value: batchCount, Icon: Hash, accent: 'text-on-surface' },
            ].map(({ label, value, Icon, accent }) => (
              <div key={label} className="studio-well p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between text-[10px] font-mono tracking-wider text-on-surface-variant">
                  <span>{label}</span>
                  <Icon className="w-3.5 h-3.5 text-on-surface-variant/60" aria-hidden="true" />
                </div>
                <p className={`text-3xl font-bold font-mono tabular-nums mt-2 ${accent}`}>
                  {value.toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-5" aria-label="Randomizer Modes">
        {MODE_DECKS.map(({ code, mode, Icon, title, desc, action }) => (
          <button
            key={mode}
            type="button"
            onClick={() => onNavigate(mode)}
            className="text-left group studio-panel hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/60 outline-none p-6 flex flex-col justify-between gap-6 cursor-pointer transition-all duration-200"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-md studio-well flex items-center justify-center group-hover:border-primary/40 transition-colors">
                  <Icon className="w-5 h-5 text-primary" aria-hidden="true" />
                </div>
                <span className="font-mono text-xs font-bold text-on-surface-variant/60">
                  MOD // {code}
                </span>
              </div>
              <div>
                <h2 className="text-xl font-bold font-headline text-on-surface group-hover:text-primary transition-colors">
                  {title}
                </h2>
                <p className="text-on-surface-variant text-sm leading-relaxed mt-1.5">{desc}</p>
              </div>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-white/[0.06] text-primary font-mono font-bold text-xs tracking-wider uppercase">
              <span>{action}</span>
              <ArrowRight
                className="w-4 h-4 group-hover:translate-x-1 transition-transform"
                aria-hidden="true"
              />
            </div>
          </button>
        ))}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 studio-panel p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-headline font-bold text-on-surface flex items-center gap-2">
              <History className="w-4 h-4 text-primary" aria-hidden="true" />
              Session Log
            </h2>
            {activities.length > 0 && (
              <button
                type="button"
                onClick={onClearActivities}
                className="px-3 py-1 rounded-md border border-white/[0.1] text-[11px] font-mono uppercase tracking-wider text-on-surface-variant hover:text-on-surface hover:border-white/25 transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          <div className="studio-well divide-y divide-white/[0.05] overflow-hidden">
            {activities.length === 0 ? (
              <div className="p-8 text-center text-on-surface-variant text-sm">
                No session events yet. Spin the wheel, draw numbers, or organize a team.
              </div>
            ) : (
              activities.slice(0, 12).map((act) => {
                const Icon = act.type === 'wheel' ? Dices : act.type === 'number' ? Hash : Users;
                return (
                  <div
                    key={act.id}
                    className="px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-8 h-8 rounded-md bg-surface-container border border-white/[0.07] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-primary" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-on-surface truncate">{act.title}</p>
                        <p className="text-[11px] font-mono text-on-surface-variant">
                          {act.subtitle}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-on-surface-variant/75 shrink-0 tabular-nums">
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

        <div className="lg:col-span-4 studio-panel p-6 flex flex-col justify-between space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-headline font-bold text-on-surface flex items-center gap-2">
              <Star className="w-4 h-4 text-primary fill-primary" aria-hidden="true" />
              Last Winner
            </h2>
            <span className="font-mono text-[10px] uppercase tracking-wider text-secondary font-bold">
              LATEST
            </span>
          </div>

          <div className="studio-well p-6 flex-1 flex flex-col items-center justify-center text-center space-y-4">
            {lastWinnerName ? (
              <>
                <div className="w-20 h-20 rounded-full bg-surface-container border-2 border-primary flex items-center justify-center shadow-[0_0_24px_rgba(240,200,80,0.18)]">
                  <User className="w-9 h-9 text-primary" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-xl font-extrabold font-headline text-primary break-words">
                    {lastWinnerName}
                  </h3>
                  {lastWinnerTimestamp && (
                    <p className="text-on-surface-variant font-mono text-[11px] mt-1">
                      {new Date(lastWinnerTimestamp).toLocaleString([], {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="w-20 h-20 rounded-full bg-surface-container border border-white/[0.08] flex items-center justify-center">
                  <UserX className="w-8 h-8 text-on-surface-variant/45" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-base font-bold font-headline text-on-surface-variant/80">
                    No winners yet
                  </h3>
                  <p className="text-on-surface-variant/55 text-xs mt-1">
                    Spin the wheel to record a winner
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </m.div>
  );
}
