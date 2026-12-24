import { m } from 'motion/react';
import {
  ArrowRight,
  Bookmark,
  Dices,
  Hash,
  History,
  ShieldCheck,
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

const MODE_CARDS = [
  {
    mode: 'wheel' as const,
    Icon: Dices,
    title: 'Wheel',
    desc: 'Spin a weighted or equal-odds wheel of names with physics-synced peg ticks.',
    action: 'Open Wheel',
  },
  {
    mode: 'number' as const,
    Icon: Hash,
    title: 'Number',
    desc: 'Draw cryptographically fair random numbers across any range with live odds.',
    action: 'Open Number',
  },
  {
    mode: 'group' as const,
    Icon: Users,
    title: 'Group',
    desc: 'Split rosters into balanced teams with pair rules, manual swaps, and CSV export.',
    action: 'Open Group',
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
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="space-y-12"
    >
      <section className="relative overflow-hidden rounded-xl bg-surface-container min-h-[360px] flex items-end p-8 md:p-12 shadow-2xl border border-white/5">
        <div
          className="absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_top_right,rgba(242,202,80,0.14),transparent_55%)]"
          aria-hidden="true"
        />
        <div className="absolute inset-0 z-0 bg-gradient-to-t from-background/90 via-background/30 to-transparent" aria-hidden="true" />

        <div className="relative z-10 w-full flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="space-y-5 max-w-xl">
            <div className="inline-flex items-center gap-2 text-primary font-label text-xs uppercase tracking-[0.18em] font-extrabold bg-primary/10 px-3.5 py-1.5 rounded-full border border-primary/20">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Crypto-Fair • Offline-Ready • Private
            </div>
            <h2 className="text-4xl md:text-5xl lg:text-6xl font-headline font-extrabold tracking-tight text-on-surface leading-none">
              Lucky Draw
            </h2>
            <p className="text-on-surface-variant text-base md:text-lg leading-relaxed">
              Spin a wheel of names, draw unbiased numbers, or build balanced teams. Everything runs locally in your browser with Web Crypto randomness.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('wheel')}
                className="bg-gradient-to-br from-primary to-primary-container text-on-primary font-bold px-7 py-3.5 rounded-xl text-base hover:brightness-110 active:scale-95 transition-all shadow-xl shadow-primary/15 inline-flex items-center gap-2 cursor-pointer"
              >
                Quick Start
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('number')}
                className="px-6 py-3.5 rounded-xl bg-surface-container-high border border-white/10 text-on-surface font-semibold text-base hover:border-primary/40 transition-colors cursor-pointer"
              >
                Draw Numbers
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3 shrink-0">
            {[
              { label: 'Entries', value: contestantCount, Icon: Dices },
              { label: 'Rosters', value: rosterCount, Icon: Bookmark },
              { label: 'Total Spins', value: totalSpins, Icon: Star },
              { label: 'Saved Batches', value: batchCount, Icon: Hash },
            ].map(({ label, value, Icon }) => (
              <div
                key={label}
                className="bg-background/70 backdrop-blur-sm border border-white/5 rounded-lg px-4 py-3 min-w-[120px]"
              >
                <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-on-surface-variant font-bold">
                  <Icon className="w-3 h-3 text-primary" aria-hidden="true" />
                  {label}
                </div>
                <p className="text-2xl font-bold font-mono text-on-surface mt-1">
                  {value.toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6" aria-label="Randomizer Modes">
        {MODE_CARDS.map(({ mode, Icon, title, desc, action }) => (
          <button
            key={mode}
            type="button"
            onClick={() => onNavigate(mode)}
            className="text-left group relative bg-surface-container hover:bg-surface-container-high focus-visible:ring-2 focus-visible:ring-primary/60 outline-none rounded-xl p-8 h-72 flex flex-col justify-between overflow-hidden cursor-pointer border border-white/5 hover:border-primary/25 transition-all duration-300 shadow-lg"
          >
            <div className="absolute -right-6 -top-6 opacity-5 group-hover:opacity-10 transition-opacity duration-300 pointer-events-none">
              <Icon className="w-40 h-40 text-primary" aria-hidden="true" />
            </div>
            <div className="z-10">
              <div className="w-12 h-12 rounded-full bg-surface-container-high group-hover:bg-primary/15 flex items-center justify-center mb-5 transition-colors duration-300">
                <Icon className="w-6 h-6 text-primary" aria-hidden="true" />
              </div>
              <h3 className="text-2xl font-bold font-headline mb-2 text-on-surface group-hover:text-primary transition-colors">
                {title}
              </h3>
              <p className="text-on-surface-variant text-sm leading-relaxed">{desc}</p>
            </div>
            <div className="z-10 flex items-center gap-2 text-primary font-bold text-xs tracking-widest uppercase mt-4">
              {action}
              <ArrowRight
                className="w-4 h-4 group-hover:translate-x-1 transition-transform"
                aria-hidden="true"
              />
            </div>
          </button>
        ))}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-headline font-bold text-on-surface flex items-center gap-2.5">
              <History className="w-5 h-5 text-primary" aria-hidden="true" />
              Recent Activity
            </h2>
            {activities.length > 0 && (
              <button
                type="button"
                onClick={onClearActivities}
                className="px-4 py-1.5 rounded-full border border-outline-variant/30 text-xs font-bold uppercase tracking-widest hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          <div className="bg-surface-container-low rounded-xl overflow-hidden border border-white/5 divide-y divide-outline-variant/10 shadow-lg">
            {activities.length === 0 ? (
              <div className="p-8 text-center text-on-surface-variant text-sm">
                No activity yet. Spin the wheel, draw numbers, or organize a group to begin.
              </div>
            ) : (
              activities.slice(0, 15).map((act) => {
                const Icon = act.type === 'wheel' ? Dices : act.type === 'number' ? Hash : Users;
                return (
                  <div
                    key={act.id}
                    className="p-5 flex items-center justify-between hover:bg-surface-container/50 transition-colors duration-200"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5 text-primary" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-on-surface truncate">{act.title}</p>
                        <p className="text-xs text-on-surface-variant">
                          {new Date(act.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          • {act.subtitle}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-5">
          <h2 className="text-2xl font-headline font-bold text-on-surface flex items-center gap-2.5">
            <Star className="w-5 h-5 text-primary fill-primary" aria-hidden="true" />
            Last Winner
          </h2>
          <div className="bg-gradient-to-br from-surface-container to-surface-container-lowest rounded-xl p-8 relative overflow-hidden border border-primary/15 shadow-2xl">
            <div className="absolute top-0 right-0 p-4 pointer-events-none">
              <Star className="w-5 h-5 text-primary/30 fill-primary/30" aria-hidden="true" />
            </div>
            {lastWinnerName ? (
              <div className="flex flex-col items-center text-center space-y-4">
                <div className="relative">
                  <div className="absolute -inset-1.5 bg-gradient-to-r from-primary to-secondary rounded-full blur-md opacity-40 animate-pulse" />
                  <div className="w-24 h-24 rounded-full bg-surface-container-high border-2 border-primary flex items-center justify-center relative z-10">
                    <User className="w-10 h-10 text-primary" aria-hidden="true" />
                  </div>
                </div>
                <div>
                  <h3 className="text-xl font-bold font-headline text-on-surface">{lastWinnerName}</h3>
                  {lastWinnerTimestamp && (
                    <p className="text-on-surface-variant text-xs mt-1">
                      {new Date(lastWinnerTimestamp).toLocaleString([], {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center text-center space-y-4 py-4">
                <div className="w-24 h-24 rounded-full bg-surface-container-high border-2 border-outline-variant/20 flex items-center justify-center">
                  <UserX className="w-10 h-10 text-on-surface-variant/40" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-lg font-bold font-headline text-on-surface-variant/70">
                    No winners yet
                  </h3>
                  <p className="text-on-surface-variant/50 text-sm mt-1">
                    Spin the wheel to pick a winner
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </m.div>
  );
}
