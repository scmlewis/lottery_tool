import { useMemo, useState } from 'react';
import { m } from 'motion/react';
import * as Tabs from '@radix-ui/react-tabs';
import {
  CaretDown,
  CaretUp,
  Check,
  Copy,
  DownloadSimple,
  FileText,
  Image as ImageIcon,
  Link as LinkIcon,
  LinkBreak,
  Plus,
  PushPin,
  PushPinSlash,
  Shuffle,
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
import Slider from './ui/Slider';

/* Restrained, harmonious group indicator borders */
const ACCENT_COLORS = [
  'border-primary',
  'border-secondary',
  'border-success',
  'border-stone-400',
  'border-amber-600/80',
  'border-rose-400/75',
  'border-sky-400/75',
  'border-zinc-400',
];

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
}: GroupViewProps) {
  const [showRules, setShowRules] = useState(draft.rules.length > 0);
  const [ruleA, setRuleA] = useState('');
  const [ruleB, setRuleB] = useState('');
  const [ruleType, setRuleType] = useState<'apart' | 'together'>('apart');
  const [copied, markCopied] = useTransientFlag();
  const [copiedMd, markCopiedMd] = useTransientFlag();

  const { playShuffle } = useSoundEffects({ soundEnabled: settings.soundEnabled });

  const parsedMembers = useMemo(() => parseNames(draft.registryText), [draft.registryText]);

  const handleOrganize = () => {
    if (parsedMembers.length === 0) {
      onNotify('Enter at least one member name before organizing.', 'error');
      return;
    }

    const customNames = parseNames(draft.groupNamesText);
    const { plans, pinnedByGroup } = buildGroupsWithPins(
      shuffle(parsedMembers),
      draft.strategy,
      draft.strategyVal,
      customNames,
      draft.rules,
      groups
    );
    const newGroups = toAssignments(plans, ACCENT_COLORS, pinnedByGroup);
    onSetGroups(newGroups);
    playShuffle();
    onAddActivity(
      createActivity(
        'group',
        `Organized ${parsedMembers.length} into ${newGroups.length} groups`,
        'Group Mode'
      )
    );
  };

  const handleAddRule = () => {
    const a = ruleA.trim();
    const b = ruleB.trim();
    if (!a || !b || a.toLowerCase() === b.toLowerCase()) {
      onNotify('Choose two different member names for a rule.', 'error');
      return;
    }
    const nextRule: PairRule = { id: generateId('rule'), a, b, type: ruleType };
    onUpdateDraft({ rules: [...draft.rules, nextRule] });
    setRuleA('');
    setRuleB('');
  };

  const handleDeleteRule = (id: string) => {
    onUpdateDraft({ rules: draft.rules.filter((r) => r.id !== id) });
  };

  const handleImportFromWheel = () => {
    if (wheelContestants.length === 0) return;
    const names = wheelContestants.map((c) => c.name);
    onUpdateDraft({ registryText: names.join('\n') });
    onNotify(`Imported ${names.length} names from Wheel Mode.`, 'success');
  };

  const handleLoadRoster = (members: string[], rosterName: string) => {
    onUpdateDraft({ registryText: members.join('\n') });
    onNotify(`Loaded roster "${rosterName}" (${members.length} members).`, 'success');
  };

  const handleCopyLists = async () => {
    if (groups.length === 0) return;
    const text = groups
      .map(
        (g) =>
          `${g.name} (${g.members.length} members):\n` +
          g.members.map((member) => ` - ${member}`).join('\n')
      )
      .join('\n\n');
    if (await copyToClipboard(text)) markCopied();
  };

  const handleCopyMarkdown = async () => {
    if (groups.length === 0) return;
    const md = groups
      .map(
        (g) =>
          `### ${g.name} (${g.members.length})\n` + g.members.map((member) => `- ${member}`).join('\n')
      )
      .join('\n\n');
    if (await copyToClipboard(md)) markCopiedMd();
  };

  const handleExportCSV = () => {
    if (groups.length === 0) return;
    const rows: string[][] = [['Group', 'Member']];
    groups.forEach((g) => {
      g.members.forEach((member) => rows.push([g.name, member]));
    });
    downloadCsv('groups.csv', rows);
  };

  const handleExportPng = () => {
    if (groups.length === 0) return;
    if (exportGroupsAsPng(groups, 'lucky-draw-teams.png')) {
      onNotify('Team sheet PNG downloaded.', 'success');
    }
  };

  const getInitials = (name: string) => {
    const parts = name.trim().split(/\s+/);
    if (parts.length === 0) return '';
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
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
        <h1 className="text-2xl font-semibold tracking-tight text-on-surface">Team organizer</h1>
        <p className="text-on-surface-variant text-xs leading-relaxed max-w-lg">
          Add members, optionally set keep-apart or keep-together rules, then organize into balanced
          teams.
        </p>
      </div>

      <div className="display-grid grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <section className="display-hide lg:col-span-5 space-y-5">
          <RosterBar
            rosters={rosters}
            currentMembers={parsedMembers}
            onLoadRoster={handleLoadRoster}
            onSaveRoster={onSaveRoster}
            onDeleteRoster={onDeleteRoster}
          />

          <div className="studio-panel p-5 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="group-registry" className="block text-xs font-medium text-on-surface">
                  Member Registry{' '}
                  <span className="font-mono text-on-surface-variant tabular-nums">
                    ({parsedMembers.length})
                  </span>
                </label>
                {wheelContestants.length > 0 && (
                  <button
                    type="button"
                    onClick={handleImportFromWheel}
                    className="text-xs font-medium text-primary hover:brightness-110 cursor-pointer"
                  >
                    Import from wheel ({wheelContestants.length})
                  </button>
                )}
              </div>
              <textarea
                id="group-registry"
                value={draft.registryText}
                onChange={(e) => onUpdateDraft({ registryText: e.target.value })}
                className="input-field w-full p-3.5 min-h-[148px] resize-none text-sm custom-scrollbar"
                placeholder="Enter names separated by commas or lines..."
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="group-names" className="block text-xs font-medium text-on-surface">
                Group names (optional)
              </label>
              <textarea
                id="group-names"
                value={draft.groupNamesText}
                onChange={(e) => onUpdateDraft({ groupNamesText: e.target.value })}
                className="input-field w-full p-3 min-h-[80px] resize-none text-sm custom-scrollbar"
                placeholder={'Team Alpha\nTeam Beta\nTeam Gamma'}
              />
              <p className="text-xs text-on-surface-variant">
                Leave blank to auto-assign Group 1, Group 2, and so on.
              </p>
            </div>

            {/* Pair Rules Disclosure */}
            <div className="studio-well overflow-hidden">
              <button
                type="button"
                onClick={() => setShowRules((prev) => !prev)}
                aria-expanded={showRules}
                className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-medium text-on-surface-variant hover:text-on-surface cursor-pointer transition-colors"
              >
                <span>Pair rules ({draft.rules.length})</span>
                {showRules ? (
                  <CaretUp size={14} weight="bold" aria-hidden="true" />
                ) : (
                  <CaretDown size={14} weight="bold" aria-hidden="true" />
                )}
              </button>
              {showRules && (
                <div className="px-3.5 pb-3.5 space-y-3 border-t border-white/[0.06] pt-3">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={ruleA}
                      onChange={(e) => setRuleA(e.target.value)}
                      placeholder="Person A"
                      aria-label="Rule member A"
                      list="group-member-suggestions"
                      className="input-field px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={ruleB}
                      onChange={(e) => setRuleB(e.target.value)}
                      placeholder="Person B"
                      aria-label="Rule member B"
                      list="group-member-suggestions"
                      className="input-field px-2.5 py-1.5 text-xs"
                    />
                    <datalist id="group-member-suggestions">
                      {parsedMembers.map((name) => (
                        <option key={name} value={name} />
                      ))}
                    </datalist>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Rule type"
                      value={ruleType}
                      onChange={(e) => setRuleType(e.target.value as 'apart' | 'together')}
                      className="input-field flex-1 px-2.5 py-1.5 text-xs"
                    >
                      <option value="apart">Keep apart</option>
                      <option value="together">Keep together</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleAddRule}
                      className="btn-primary px-3 py-1.5 text-xs"
                    >
                      <Plus size={13} weight="bold" aria-hidden="true" />
                      Add
                    </button>
                  </div>
                  {draft.rules.length > 0 && (
                    <ul className="space-y-1.5 pt-1">
                      {draft.rules.map((r) => (
                        <li
                          key={r.id}
                          className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-md bg-surface-container border border-white/[0.05]"
                        >
                          <span className="flex items-center gap-1.5 text-on-surface truncate">
                            {r.type === 'apart' ? (
                              <LinkBreak size={13} weight="regular" className="text-secondary shrink-0" aria-hidden="true" />
                            ) : (
                              <LinkIcon size={13} weight="regular" className="text-success shrink-0" aria-hidden="true" />
                            )}
                            <span>
                              {r.a} &amp; {r.b}{' '}
                              <span className="text-on-surface-variant">
                                ({r.type === 'apart' ? 'apart' : 'together'})
                              </span>
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteRule(r.id)}
                            aria-label={`Remove rule for ${r.a} and ${r.b}`}
                            className="text-on-surface-variant hover:text-error cursor-pointer"
                          >
                            <Trash size={13} weight="regular" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-4 pt-2 border-t border-white/[0.06]">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-on-surface">Strategy</span>
                <Tabs.Root
                  value={draft.strategy}
                  onValueChange={(val) =>
                    onUpdateDraft({ strategy: val as 'count' | 'size' })
                  }
                >
                  <Tabs.List className="inline-flex p-0.5 rounded-lg bg-surface-container-lowest border border-white/[0.07]">
                    <Tabs.Trigger
                      value="count"
                      className="px-3 py-1 rounded-md text-xs font-medium text-on-surface-variant transition-colors data-[state=active]:bg-primary data-[state=active]:text-on-primary cursor-pointer"
                    >
                      By count
                    </Tabs.Trigger>
                    <Tabs.Trigger
                      value="size"
                      className="px-3 py-1 rounded-md text-xs font-medium text-on-surface-variant transition-colors data-[state=active]:bg-primary data-[state=active]:text-on-primary cursor-pointer"
                    >
                      By size
                    </Tabs.Trigger>
                  </Tabs.List>
                </Tabs.Root>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <label htmlFor="group-strategy-num" className="text-on-surface-variant">
                    {draft.strategy === 'count' ? 'Number of groups' : 'Max members per group'}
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
                    className="input-field w-16 text-right px-2 py-1 text-primary font-mono font-medium text-sm tabular-nums"
                  />
                </div>
                <Slider
                  ariaLabel={
                    draft.strategy === 'count' ? 'Number of groups slider' : 'Members per group slider'
                  }
                  min={2}
                  max={20}
                  value={Math.min(20, draft.strategyVal)}
                  onValueChange={(val) => onUpdateDraft({ strategyVal: val })}
                />
              </div>

              <button
                type="button"
                onClick={handleOrganize}
                className="btn-primary w-full py-3 text-sm"
              >
                <Shuffle size={16} weight="bold" aria-hidden="true" />
                Organize Teams
              </button>
            </div>
          </div>
        </section>

        <section className="display-stage lg:col-span-7 bezel-outer">
          <div className="bezel-inner p-6 flex flex-col gap-6">
            <div className="display-stage-header flex flex-wrap items-center justify-between gap-2 shrink-0">
              <span className="text-xs font-medium text-on-surface-variant">Team board</span>
              <span className="text-xs font-mono text-on-surface-variant tabular-nums">
                {parsedMembers.length > 0
                  ? `${parsedMembers.length} members → ${
                      draft.strategy === 'count'
                        ? Math.min(draft.strategyVal, parsedMembers.length)
                        : Math.ceil(parsedMembers.length / Math.max(1, draft.strategyVal))
                    } groups`
                  : 'Enter names to preview split'}
              </span>
            </div>

            <div className="display-board-grid grid grid-cols-1 md:grid-cols-2 gap-4 custom-scrollbar">
              {groups.length === 0 ? (
                <div className="col-span-full studio-well py-12 px-6 text-center space-y-2">
                  <p className="text-sm font-medium text-on-surface">No teams organized yet</p>
                  <p className="text-xs text-on-surface-variant max-w-sm mx-auto leading-relaxed">
                    Add members in the registry, choose a count or size strategy, and click Organize
                    Teams. You can pin captains or move members afterward.
                  </p>
                </div>
              ) : (
                groups.map((group) => (
                  <div
                    key={group.id}
                    className={`studio-well p-4 border-l-2 ${group.color} space-y-4`}
                  >
                    <div className="flex justify-between items-center gap-2">
                      <h3
                        className="font-semibold text-base text-on-surface truncate"
                        title={group.name}
                      >
                        {group.name}
                      </h3>
                      <span className="text-[11px] shrink-0 font-mono text-on-surface-variant tabular-nums">
                        {group.members.length}
                      </span>
                    </div>
                    <ul className="space-y-2.5">
                      {group.members.map((member, mIdx) => {
                        const isPinned = group.pinnedMembers?.includes(member) ?? false;
                        return (
                          <li
                            key={`${member}-${mIdx}`}
                            className="flex items-center justify-between gap-2 group/item"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`w-7 h-7 rounded-lg shrink-0 flex items-center justify-center font-mono font-semibold text-[11px] border ${
                                  isPinned
                                    ? 'bg-primary/15 text-primary border-primary/40'
                                    : 'bg-surface-container text-on-surface-variant border-white/[0.07]'
                                }`}
                              >
                                {getInitials(member)}
                              </div>
                              <span className="text-sm text-on-surface truncate">{member}</span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => onTogglePinMember(group.id, member)}
                                aria-label={
                                  isPinned ? `Unpin ${member}` : `Pin ${member} to ${group.name}`
                                }
                                title={
                                  isPinned
                                    ? 'Pinned — stays in this group on re-shuffle'
                                    : 'Pin member in this group'
                                }
                                className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
                                  isPinned
                                    ? 'bg-primary/15 border-primary/40 text-primary'
                                    : 'bg-surface-container border-white/[0.06] text-on-surface-variant/75 hover:text-on-surface'
                                }`}
                              >
                                {isPinned ? (
                                  <PushPinSlash size={13} weight="regular" aria-hidden="true" />
                                ) : (
                                  <PushPin size={13} weight="regular" aria-hidden="true" />
                                )}
                              </button>
                              {groups.length > 1 && (
                                <select
                                  aria-label={`Move ${member} to another group`}
                                  value={group.id}
                                  onChange={(e) => onMoveMember(group.id, mIdx, e.target.value)}
                                  className="bg-surface-container border border-white/[0.08] rounded-md px-2 py-1 text-[11px] text-on-surface-variant hover:text-on-surface cursor-pointer outline-none"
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
                ))
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/[0.06] shrink-0">
              <button
                type="button"
                onClick={handleOrganize}
                className="hidden display-only btn-primary px-4 py-2 text-xs mr-auto"
              >
                <Shuffle size={14} weight="bold" aria-hidden="true" />
                Re-shuffle
              </button>
              <button
                type="button"
                onClick={() => void handleCopyLists()}
                disabled={groups.length === 0}
                aria-live="polite"
                className="btn-secondary px-3.5 py-2 text-xs"
              >
                {copied ? (
                  <Check size={14} weight="bold" className="text-primary" aria-hidden="true" />
                ) : (
                  <Copy size={14} weight="regular" aria-hidden="true" />
                )}
                {copied ? 'Copied' : 'Copy text'}
              </button>
              <button
                type="button"
                onClick={() => void handleCopyMarkdown()}
                disabled={groups.length === 0}
                aria-live="polite"
                className="btn-secondary px-3.5 py-2 text-xs"
              >
                {copiedMd ? (
                  <Check size={14} weight="bold" className="text-primary" aria-hidden="true" />
                ) : (
                  <FileText size={14} weight="regular" aria-hidden="true" />
                )}
                {copiedMd ? 'Copied MD' : 'Markdown'}
              </button>
              <button
                type="button"
                onClick={handleExportCSV}
                disabled={groups.length === 0}
                className="btn-secondary px-3.5 py-2 text-xs"
              >
                <DownloadSimple size={14} weight="regular" aria-hidden="true" />
                CSV
              </button>
              <button
                type="button"
                onClick={handleExportPng}
                disabled={groups.length === 0}
                className="btn-primary px-3.5 py-2 text-xs"
              >
                <ImageIcon size={14} weight="bold" aria-hidden="true" />
                PNG sheet
              </button>
            </div>
          </div>
        </section>
      </div>
    </m.div>
  );
}
