import { useMemo, useState } from 'react';
import { m } from 'motion/react';
import {
  Check,
  Copy,
  DownloadSimple,
  Image as ImageIcon,
  LinkSimple,
  LinkSimpleBreak,
  PushPin,
  PushPinSlash,
  Shuffle,
  SlidersHorizontal,
  Sparkle,
  Trash,
} from '@phosphor-icons/react';
import {
  ActivityEntry,
  Contestant,
  GroupAssignment,
  GroupDraftState,
  PairRule,
  SavedRoster,
  Settings,
} from '../types';
import { copyToClipboard, createActivity } from '../utils';
import { buildGroupsWithPins, parseNames, shuffle, toAssignments } from '../grouping';
import { downloadCsv } from '../lib/csv';
import { exportGroupsAsPng } from '../lib/exportGroupPng';
import { generateId } from '../lib/random';
import { useTransientFlag } from '../hooks/useTransientFlag';
import { useSoundEffects } from '../hooks/useSoundEffects';
import RosterBar from './ui/RosterBar';
import EditorialDrawer from './ui/EditorialDrawer';
import EventTitleBanner from './ui/EventTitleBanner';

const ACCENT_COLORS = [
  'border-secondary',
  'border-on-surface',
  'border-emerald-400',
  'border-amber-400',
  'border-sky-400',
  'border-rose-400',
];

const SAMPLE_MEMBERS =
  'Maya Lin\nDevon Brooks\nPriya Nair\nLiam O’Connor\nSofia Alvarez\nKenji Sato\nAmara Okafor\nNoah Kim\nElena Rossi\nMarcus Grant\nChloe Dubois\nTariq Hassan';

interface GroupViewProps {
  groups: GroupAssignment[];
  draft: GroupDraftState;
  rosters: SavedRoster[];
  wheelContestants: Contestant[];
  settings: Settings;
  onSetGroups: (groups: GroupAssignment[]) => void;
  onUpdateDraft: (patch: Partial<GroupDraftState>) => void;
  onTogglePinMember: (groupId: string, memberName: string) => void;
  onMoveMember: (fromGroupId: string, memberIndex: number, toGroupId: string) => void;
  onSaveRoster: (name: string, members: string[]) => void;
  onDeleteRoster: (id: string) => void;
  onAddActivity: (activity: ActivityEntry) => void;
  onNotify: (message: string, tone?: 'info' | 'success' | 'error') => void;
  onUpdateEventTitle?: (title: string) => void;
}

export default function GroupView({
  groups,
  draft,
  rosters,
  wheelContestants,
  settings,
  onSetGroups,
  onUpdateDraft,
  onTogglePinMember,
  onMoveMember,
  onSaveRoster,
  onDeleteRoster,
  onAddActivity,
  onNotify,
  onUpdateEventTitle,
}: GroupViewProps) {
  const [configOpen, setConfigOpen] = useState(false);
  const [ruleA, setRuleA] = useState('');
  const [ruleB, setRuleB] = useState('');
  const [ruleType, setRuleType] = useState<'apart' | 'together'>('apart');
  const [copied, markCopied] = useTransientFlag();

  const { playShuffle } = useSoundEffects({ soundEnabled: settings.soundEnabled });
  const parsedMembers = useMemo(() => parseNames(draft.registryText), [draft.registryText]);

  const runOrganize = (sourceText?: string) => {
    const members = parseNames(sourceText ?? draft.registryText);
    if (members.length === 0) {
      setConfigOpen(true);
      onNotify('Enter at least one member name first.', 'error');
      return;
    }

    const customNames = parseNames(draft.groupNamesText);
    const { plans, pinnedByGroup } = buildGroupsWithPins(
      shuffle(members),
      draft.strategy,
      draft.strategyVal,
      customNames,
      draft.rules,
      groups
    );
    const newGroups = toAssignments(plans, ACCENT_COLORS, pinnedByGroup);
    onSetGroups(newGroups);
    playShuffle();
    setConfigOpen(false);
    onAddActivity(
      createActivity('group', `Organized ${members.length} into ${newGroups.length} groups`, 'Group Mode')
    );
  };

  const handleLoadSample = () => {
    onUpdateDraft({ registryText: SAMPLE_MEMBERS, strategy: 'count', strategyVal: 3 });
    runOrganize(SAMPLE_MEMBERS);
  };

  const handleAddRule = () => {
    const a = ruleA.trim();
    const b = ruleB.trim();
    if (!a || !b || a.toLowerCase() === b.toLowerCase()) {
      onNotify('Choose two different names for a rule.', 'error');
      return;
    }
    const nextRule: PairRule = { id: generateId('rule'), a, b, type: ruleType };
    onUpdateDraft({ rules: [...draft.rules, nextRule] });
    setRuleA('');
    setRuleB('');
  };

  const handleImportFromWheel = () => {
    if (wheelContestants.length === 0) return;
    onUpdateDraft({ registryText: wheelContestants.map((c) => c.name).join('\n') });
    onNotify(`Imported ${wheelContestants.length} names from Wheel.`, 'success');
  };

  const handleCopyLists = async () => {
    if (groups.length === 0) return;
    const text = groups
      .map((g) => `${g.name} (${g.members.length}):\n` + g.members.map((m) => ` - ${m}`).join('\n'))
      .join('\n\n');
    if (await copyToClipboard(text)) markCopied();
  };

  const handleExportCSV = () => {
    if (groups.length === 0) return;
    const rows: string[][] = [['Group', 'Member']];
    groups.forEach((g) => g.members.forEach((m) => rows.push([g.name, m])));
    downloadCsv('groups.csv', rows);
  };

  const handleExportPng = () => {
    if (groups.length === 0) return;
    if (
      exportGroupsAsPng(groups, 'lucky-draw-teams.png', {
        eventTitle: settings.eventTitle,
        mood: settings.mood,
      })
    ) {
      onNotify('Team sheet PNG downloaded.', 'success');
    }
  };

  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="min-h-[calc(100dvh-7.5rem)] flex flex-col justify-between gap-10"
    >
      {/* Top Minimal Editorial Masthead */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b editorial-divider">
        <div>
          {onUpdateEventTitle ? (
            <EventTitleBanner
              value={settings.eventTitle}
              onChange={onUpdateEventTitle}
              fallbackLabel="03 // Team Board"
            />
          ) : (
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-on-surface-variant">
              03 // Team Board
            </span>
          )}
          <h1 className="font-headline font-extrabold text-3xl md:text-4xl tracking-[-0.03em] text-on-surface mt-0.5">
            Teams
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setConfigOpen(true)}
            className="editorial-btn-ghost px-4 py-2 text-xs font-mono uppercase tracking-[0.14em] inline-flex items-center gap-2"
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            Configure ({parsedMembers.length})
          </button>
          {parsedMembers.length > 0 && (
            <button
              type="button"
              onClick={() => runOrganize()}
              className="editorial-btn-accent px-5 py-2 text-xs font-mono uppercase tracking-[0.16em] inline-flex items-center gap-1.5"
            >
              <Shuffle size={14} weight="bold" aria-hidden="true" />
              {groups.length > 0 ? 'Re-Shuffle' : 'Organize Teams'}
            </button>
          )}
        </div>
      </div>

      {/* Full-Width Editorial Poster Grid */}
      <div className="flex-1 flex flex-col justify-center">
        {groups.length === 0 ? (
          <div className="text-center max-w-lg mx-auto space-y-6 py-12">
            <h2 className="font-headline font-extrabold text-4xl md:text-6xl tracking-[-0.04em] text-on-surface leading-[0.98]">
              Build balanced teams.
            </h2>
            <p className="text-on-surface-variant text-base leading-relaxed">
              Paste a roster, set keep-apart rules, pin captains, and export a clean PNG team sheet.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleLoadSample}
                className="editorial-btn-accent px-6 py-3.5 text-xs font-mono uppercase tracking-[0.16em] inline-flex items-center gap-2"
              >
                <Sparkle size={15} weight="bold" aria-hidden="true" />
                Load Sample Roster (12)
              </button>
              <button
                type="button"
                onClick={() => setConfigOpen(true)}
                className="editorial-btn-ghost px-6 py-3.5 text-xs font-mono uppercase tracking-[0.16em]"
              >
                Configure Roster
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-12 items-start">
            {groups.map((group, gIdx) => (
              <div key={group.id} className={`border-t-2 ${group.color} pt-5 space-y-5`}>
                <div className="flex items-baseline justify-between gap-3">
                  <div>
                    <span className="font-mono text-[10px] tracking-[0.2em] text-on-surface-variant block">
                      0{gIdx + 1}
                    </span>
                    <h2 className="font-headline font-extrabold text-2xl md:text-3xl tracking-tight text-on-surface truncate">
                      {group.name}
                    </h2>
                  </div>
                  <span className="font-mono text-xs text-on-surface-variant shrink-0">
                    {group.members.length}
                  </span>
                </div>

                <ul className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                  {group.members.map((member, mIdx) => {
                    const isPinned = group.pinnedMembers?.includes(member) ?? false;
                    return (
                      <li
                        key={`${member}-${mIdx}`}
                        className="py-3 flex items-center justify-between gap-2 group/item"
                      >
                        <span
                          className={`text-sm font-medium truncate ${
                            isPinned ? 'text-secondary font-semibold' : 'text-on-surface'
                          }`}
                        >
                          {member}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onTogglePinMember(group.id, member)}
                            aria-label={isPinned ? `Unpin ${member}` : `Pin ${member} to ${group.name}`}
                            title={isPinned ? 'Pinned — stays on re-shuffle' : 'Pin member'}
                            className={`p-1 transition-colors cursor-pointer ${
                              isPinned
                                ? 'text-secondary'
                                : 'text-on-surface-variant/50 hover:text-on-surface opacity-0 group-hover/item:opacity-100 focus:opacity-100'
                            }`}
                          >
                            {isPinned ? <PushPinSlash size={15} /> : <PushPin size={15} />}
                          </button>
                          {groups.length > 1 && (
                            <select
                              aria-label={`Move ${member} to another group`}
                              value={group.id}
                              onChange={(e) => onMoveMember(group.id, mIdx, e.target.value)}
                              className="opacity-0 group-hover/item:opacity-100 focus:opacity-100 bg-background border border-white/[0.15] px-1.5 py-0.5 text-[11px] font-mono text-on-surface-variant hover:text-on-surface cursor-pointer outline-none"
                            >
                              {groups.map((target) => (
                                <option key={target.id} value={target.id}>
                                  {target.id === group.id ? 'Move…' : `→ ${target.name}`}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Export Strip */}
      {groups.length > 0 && (
        <div className="pt-5 border-t border-white/[0.1] flex flex-wrap items-center justify-between gap-4">
          <span className="font-mono text-xs text-on-surface-variant">
            Hover any member to pin captain or move between teams
          </span>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopyLists()}
              className="editorial-btn-ghost px-4 py-2 text-xs font-mono uppercase tracking-[0.14em] inline-flex items-center gap-1.5"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="editorial-btn-ghost px-4 py-2 text-xs font-mono uppercase tracking-[0.14em] inline-flex items-center gap-1.5"
            >
              <DownloadSimple size={14} />
              CSV
            </button>
            <button
              type="button"
              onClick={handleExportPng}
              className="editorial-btn-ink px-5 py-2 text-xs font-mono uppercase tracking-[0.14em] inline-flex items-center gap-1.5"
            >
              <ImageIcon size={14} weight="bold" />
              PNG Card
            </button>
          </div>
        </div>
      )}

      {/* Slide-Over Configure Teams Drawer */}
      <EditorialDrawer
        open={configOpen}
        onOpenChange={setConfigOpen}
        title="Configure Teams"
        subtitle={`${parsedMembers.length} members ready`}
      >
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="group-registry"
              className="font-mono text-[10px] uppercase tracking-[0.18em] text-on-surface-variant"
            >
              Member Registry ({parsedMembers.length})
            </label>
            {wheelContestants.length > 0 && (
              <button
                type="button"
                onClick={handleImportFromWheel}
                className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary hover:underline cursor-pointer"
              >
                Import from Wheel ({wheelContestants.length})
              </button>
            )}
          </div>
          <textarea
            id="group-registry"
            value={draft.registryText}
            onChange={(e) => onUpdateDraft({ registryText: e.target.value })}
            className="editorial-field w-full p-3 text-sm min-h-[140px] resize-none"
            placeholder="Enter names separated by commas or lines…"
          />
        </div>

        <div className="space-y-2">
          <label
            htmlFor="group-names"
            className="block font-mono text-[10px] uppercase tracking-[0.18em] text-on-surface-variant"
          >
            Group Names (optional)
          </label>
          <textarea
            id="group-names"
            value={draft.groupNamesText}
            onChange={(e) => onUpdateDraft({ groupNamesText: e.target.value })}
            className="editorial-field w-full p-3 text-sm min-h-[76px] resize-none"
            placeholder={'Team Alpha\nTeam Beta\nTeam Gamma'}
          />
        </div>

        <div className="space-y-4 border-y border-white/[0.08] py-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-on-surface-variant">
              Strategy
            </span>
            <div className="flex border border-white/[0.15]">
              <button
                type="button"
                onClick={() => onUpdateDraft({ strategy: 'count' })}
                className={`px-3 py-1 text-xs font-mono uppercase cursor-pointer ${
                  draft.strategy === 'count' ? 'bg-on-surface text-background font-bold' : 'text-on-surface-variant'
                }`}
              >
                By Count
              </button>
              <button
                type="button"
                onClick={() => onUpdateDraft({ strategy: 'size' })}
                className={`px-3 py-1 text-xs font-mono uppercase cursor-pointer ${
                  draft.strategy === 'size' ? 'bg-on-surface text-background font-bold' : 'text-on-surface-variant'
                }`}
              >
                By Size
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <label
              htmlFor="group-strategy-num"
              className="font-mono text-xs text-on-surface-variant"
            >
              {draft.strategy === 'count' ? 'Number of Groups' : 'Max Members / Group'}
            </label>
            <input
              id="group-strategy-num"
              type="number"
              min={2}
              max={50}
              value={draft.strategyVal}
              onChange={(e) => {
                const parsed = parseInt(e.target.value, 10);
                if (!Number.isNaN(parsed)) {
                  onUpdateDraft({ strategyVal: Math.max(2, Math.min(50, parsed)) });
                }
              }}
              className="editorial-input w-16 py-1 text-right font-mono text-sm"
            />
          </div>
        </div>

        <div className="space-y-3">
          <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-on-surface-variant">
            Pair Rules ({draft.rules.length})
          </span>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={ruleA}
              onChange={(e) => setRuleA(e.target.value)}
              placeholder="Person A"
              aria-label="Rule member A"
              className="editorial-input py-1.5 text-xs"
            />
            <input
              type="text"
              value={ruleB}
              onChange={(e) => setRuleB(e.target.value)}
              placeholder="Person B"
              aria-label="Rule member B"
              className="editorial-input py-1.5 text-xs"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Rule type"
              value={ruleType}
              onChange={(e) => setRuleType(e.target.value as 'apart' | 'together')}
              className="editorial-field flex-1 px-2.5 py-1.5 text-xs font-mono"
            >
              <option value="apart">Keep Apart</option>
              <option value="together">Keep Together</option>
            </select>
            <button
              type="button"
              onClick={handleAddRule}
              className="editorial-btn-ghost px-3 py-1.5 text-xs font-mono uppercase"
            >
              Add Rule
            </button>
          </div>
          {draft.rules.length > 0 && (
            <ul className="divide-y divide-white/[0.07] border-y border-white/[0.08]">
              {draft.rules.map((r) => (
                <li key={r.id} className="py-2 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5">
                    {r.type === 'apart' ? (
                      <LinkSimpleBreak size={13} className="text-secondary" />
                    ) : (
                      <LinkSimple size={13} className="text-emerald-400" />
                    )}
                    {r.a} &amp; {r.b} ({r.type})
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateDraft({ rules: draft.rules.filter((x) => x.id !== r.id) })}
                    aria-label={`Remove rule for ${r.a} and ${r.b}`}
                    className="text-on-surface-variant hover:text-error cursor-pointer"
                  >
                    <Trash size={13} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <RosterBar
          rosters={rosters}
          currentMembers={parsedMembers}
          onLoadRoster={(members, name) => {
            onUpdateDraft({ registryText: members.join('\n') });
            onNotify(`Loaded roster "${name}".`, 'success');
          }}
          onSaveRoster={onSaveRoster}
          onDeleteRoster={onDeleteRoster}
        />

        <button
          type="button"
          onClick={() => runOrganize()}
          className="editorial-btn-accent w-full py-3.5 text-xs font-mono uppercase tracking-[0.2em]"
        >
          Organize Teams
        </button>
      </EditorialDrawer>
    </m.div>
  );
}
