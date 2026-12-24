import { m } from 'motion/react';
import {
  ArrowRight,
  Bookmark,
  Dices,
  Hash,
  History,
  Pin,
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
      {/* Tier 1: Illuminated Stage Hero */}
      <section className="studio-stage p-7 md:p-10">
        <div
          className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-primary/10 blur-[90px] pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -left-20 -bottom-24 w-72 h-72 rounded-full bg-secondary/10 blur-[80px] pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="studio-hint">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Web Crypto Fair · SHA-256 Receipts · Offline PWA</span>
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-[3.4rem] font-headline font-extrabold tracking-tight text-on-surface leading-[1.04]">
              Precision Randomizer{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-[#fde68a] to-secondary">
                Studio
              </span>
            </h1>
            <p className="text-on-surface-variant text-base max-w-[50ch] leading-relaxed">
              Flick-spin a physics wheel with prize queues, draw verifiable numbers, or organize pinned teams with one-click PNG export.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('wheel')}
                className="studio-btn-vermilion px-6 py-3.5 text-sm tracking-wide inline-flex items-center gap-2"
              >
                Open Wheel Stage
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('number')}
                className="px-5 py-3.5 rounded-md bg-surface-container-high border border-white/[0.12] text-on-surface font-semibold text-sm hover:border-primary/50 hover:text-primary transition-colors cursor-pointer"
              >
                Draw Numbers
              </button>
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono text-on-surface-variant/75 ml-1">
                Press <kbd className="px-1.5 py-0.5 rounded bg-background border border-white/15 text-primary">?</kbd> for shortcuts
              </span>
            </div>
          </div>

          {/* Right Live Telemetry Console */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-on-surface-variant">
                Workspace Telemetry
              </span>
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                READY
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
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
        </div>
      </section>

      {/* Tier 2: Mode Switchboard with Visual Previews */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5" aria-label="Randomizer Modes">
        {/* 01 Physics Wheel Card */}
        <button
          type="button"
          onClick={() => onNavigate('wheel')}
          className="text-left group studio-panel hover:border-primary/45 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-primary/60 outline-none p-5 flex flex-col justify-between gap-5 cursor-pointer transition-all duration-200"
        >
          <div className="space-y-4">
            {/* Visual Miniature Preview */}
            <div className="studio-well h-28 relative overflow-hidden flex items-center justify-center">
              <div className="absolute top-2 left-2.5 text-[10px] font-mono text-on-surface-variant/70">
                01 // WHEEL
              </div>
              <div className="absolute top-2 right-2.5 text-[10px] font-mono text-primary bg-primary/10 border border-primary/25 px-1.5 py-0.5 rounded-sm">
                Drag-to-Spin
              </div>
              <div className="relative w-20 h-20 mt-3 rounded-full border-2 border-primary/50 bg-[conic-gradient(#1f1f24_0deg_60deg,#2c2c33_60deg_120deg,#1f1f24_120deg_180deg,#2c2c33_180deg_240deg,#1f1f24_240deg_300deg,#2c2c33_300deg_360deg)] group-hover:rotate-45 transition-transform duration-700 ease-out shadow-lg flex items-center justify-center">
                <div className="w-5 h-5 rounded-full bg-background border-2 border-primary flex items-center justify-center">
                  <div className="w-2 h-2 rounded-full bg-primary" />
                </div>
              </div>
              <div
                className="absolute top-[18px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[6px] border-r-[6px] border-t-[11px] border-l-transparent border-r-transparent border-t-secondary drop-shadow"
                aria-hidden="true"
              />
            </div>

            <div>
              <h2 className="text-lg font-bold font-headline text-on-surface group-hover:text-primary transition-colors">
                Physics Wheel
              </h2>
              <p className="text-on-surface-variant text-xs leading-relaxed mt-1">
                Flick-spin wheel with flexing flapper, prize queue, absent/re-spin, and SHA-256 proof.
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-white/[0.06] text-primary font-mono font-bold text-xs tracking-wider uppercase">
            <span>Launch Wheel</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
          </div>
        </button>

        {/* 02 Number Generator Card */}
        <button
          type="button"
          onClick={() => onNavigate('number')}
          className="text-left group studio-panel hover:border-primary/45 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-primary/60 outline-none p-5 flex flex-col justify-between gap-5 cursor-pointer transition-all duration-200"
        >
          <div className="space-y-4">
            <div className="studio-well h-28 relative overflow-hidden flex items-center justify-center gap-2.5 pt-3">
              <div className="absolute top-2 left-2.5 text-[10px] font-mono text-on-surface-variant/70">
                02 // NUMBER
              </div>
              <div className="absolute top-2 right-2.5 text-[10px] font-mono text-secondary bg-secondary/10 border border-secondary/25 px-1.5 py-0.5 rounded-sm">
                Powerball 5+1
              </div>
              {['07', '24', '41'].map((n) => (
                <span
                  key={n}
                  className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-primary-container text-on-primary font-mono font-extrabold text-sm flex items-center justify-center shadow-md group-hover:-translate-y-1 transition-transform"
                >
                  {n}
                </span>
              ))}
              <span className="w-10 h-10 rounded-full bg-gradient-to-br from-secondary to-secondary-container text-white font-mono font-extrabold text-sm flex items-center justify-center shadow-md ring-2 ring-white/20 group-hover:-translate-y-1.5 transition-transform">
                12
              </span>
            </div>

            <div>
              <h2 className="text-lg font-bold font-headline text-on-surface group-hover:text-primary transition-colors">
                Number Generator
              </h2>
              <p className="text-on-surface-variant text-xs leading-relaxed mt-1">
                Unbiased CSPRNG draws up to ±1B with bonus ball, live pool meter, and exact odds.
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-white/[0.06] text-primary font-mono font-bold text-xs tracking-wider uppercase">
            <span>Launch Number</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
          </div>
        </button>

        {/* 03 Team Organizer Card */}
        <button
          type="button"
          onClick={() => onNavigate('group')}
          className="text-left group studio-panel hover:border-primary/45 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-primary/60 outline-none p-5 flex flex-col justify-between gap-5 cursor-pointer transition-all duration-200"
        >
          <div className="space-y-4">
            <div className="studio-well h-28 relative overflow-hidden flex items-center justify-center gap-2.5 px-4 pt-4">
              <div className="absolute top-2 left-2.5 text-[10px] font-mono text-on-surface-variant/70">
                03 // GROUP
              </div>
              <div className="absolute top-2 right-2.5 text-[10px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-1.5 py-0.5 rounded-sm">
                Pin + PNG
              </div>
              <div className="flex-1 rounded bg-surface-container border-l-2 border-primary p-2 space-y-1">
                <div className="flex items-center justify-between text-[9px] font-mono text-primary">
                  <span>TEAM A</span>
                  <Pin className="w-2.5 h-2.5" aria-hidden="true" />
                </div>
                <div className="h-1.5 w-4/5 rounded bg-white/15" />
                <div className="h-1.5 w-3/5 rounded bg-white/10" />
              </div>
              <div className="flex-1 rounded bg-surface-container border-l-2 border-secondary p-2 space-y-1">
                <div className="flex items-center justify-between text-[9px] font-mono text-secondary">
                  <span>TEAM B</span>
                  <Users className="w-2.5 h-2.5" aria-hidden="true" />
                </div>
                <div className="h-1.5 w-3/4 rounded bg-white/15" />
                <div className="h-1.5 w-2/3 rounded bg-white/10" />
              </div>
            </div>

            <div>
              <h2 className="text-lg font-bold font-headline text-on-surface group-hover:text-primary transition-colors">
                Team Organizer
              </h2>
              <p className="text-on-surface-variant text-xs leading-relaxed mt-1">
                Balanced groups with keep-apart rules, pinned captains, and PNG team card export.
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-white/[0.06] text-primary font-mono font-bold text-xs tracking-wider uppercase">
            <span>Launch Group</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
          </div>
        </button>
      </section>

      {/* Tier 3: Session Log & Last Winner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 studio-panel p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-headline font-bold text-on-surface flex items-center gap-2">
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
                No session events yet. Pick a mode above to start drawing.
              </div>
            ) : (
              activities.slice(0, 12).map((act) => {
                const Icon = act.type === 'wheel' ? Dices : act.type === 'number' ? Hash : Users;
                return (
                  <div
                    key={act.id}
                    className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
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
            <h2 className="text-base font-headline font-bold text-on-surface flex items-center gap-2">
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
                <div className="w-20 h-20 rounded-full bg-surface-container border-2 border-primary flex items-center justify-center shadow-[0_0_28px_rgba(240,200,80,0.22)]">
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
