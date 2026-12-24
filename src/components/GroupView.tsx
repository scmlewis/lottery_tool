import { useMemo, useState } from 'react';
import { m } from 'motion/react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Link2,
  Pin,
  PinOff,
  Plus,
  Shuffle,
  Trash2,
  Unlink,
} from 'lucide-react';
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

const ACCENT_COLORS = [
  'border-primary',
  'border-secondary-container',
  'border-emerald-500',
  'border-blue-500',
  'border-purple-500',
  'border-rose-500',
  'border-cyan-500',
  'border-amber-500',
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
      createActivity('group', `Organized ${parsedMembers.length} into ${newGroups.length} groups`, 'Group Mode')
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
          g.members.map((m) => ` - ${m}`).join('\n')
      )
      .join('\n\n');
    if (await copyToClipboard(text)) markCopied();
  };

  const handleCopyMarkdown = async () => {
    if (groups.length === 0) return;
    const md = groups
      .map(
        (g) =>
          `### ${g.name} (${g.members.length})\n` + g.members.map((m) => `- ${m}`).join('\n')
      )
      .join('\n\n');
    if (await copyToClipboard(md)) markCopiedMd();
  };

  const handleExportCSV = () => {
    if (groups.length === 0) return;
    const rows: string[][] = [['Group', 'Member']];
    groups.forEach((g) => {
      g.members.forEach((m) => rows.push([g.name, m]));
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
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="space-y-10"
    >
      <div>
        <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-primary mb-2 font-headline">
          Group Mode
        </h2>
        <p className="text-on-surface-variant max-w-lg text-sm md:text-base leading-relaxed">
          Add members, optionally set keep-apart or keep-together rules, then organize into balanced teams.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-5 space-y-6">
          <RosterBar
            rosters={rosters}
            currentMembers={parsedMembers}
            onLoadRoster={handleLoadRoster}
            onSaveRoster={onSaveRoster}
            onDeleteRoster={onDeleteRoster}
          />

          <div className="studio-panel p-6 space-y-6">
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <label
                  htmlFor="group-registry"
                  className="block text-xs font-bold tracking-widest text-primary uppercase font-label"
                >
                  Member Registry ({parsedMembers.length})
                </label>
                {wheelContestants.length > 0 && (
                  <button
                    type="button"
                    onClick={handleImportFromWheel}
                    className="text-[11px] font-bold uppercase tracking-wider text-primary hover:brightness-110 cursor-pointer"
                  >
                    Import from Wheel ({wheelContestants.length})
                  </button>
                )}
              </div>
              <textarea
                id="group-registry"
                value={draft.registryText}
                onChange={(e) => onUpdateDraft({ registryText: e.target.value })}
                className="w-full bg-surface-container-lowest border border-outline-variant/15 rounded-lg p-4 text-on-surface focus:ring-1 focus:ring-primary/40 focus:border-primary/40 min-h-[156px] placeholder:text-on-surface-variant/60 resize-none outline-none text-sm transition-all custom-scrollbar"
                placeholder="Enter names separated by commas or lines..."
              />
            </div>

            <div>
              <label
                htmlFor="group-names"
                className="block text-xs font-bold tracking-widest text-primary uppercase mb-2.5 font-label"
              >
                Group Names (optional)
              </label>
              <textarea
                id="group-names"
                value={draft.groupNamesText}
                onChange={(e) => onUpdateDraft({ groupNamesText: e.target.value })}
                className="w-full bg-surface-container-lowest border border-outline-variant/15 rounded-lg p-3.5 text-on-surface focus:ring-1 focus:ring-primary/40 focus:border-primary/40 min-h-[84px] placeholder:text-on-surface-variant/60 resize-none outline-none text-sm transition-all custom-scrollbar"
                placeholder={'Team Alpha\nTeam Beta\nTeam Gamma'}
              />
              <p className="text-xs text-on-surface-variant/60 mt-1.5">
                Leave empty to auto-assign Group 1, Group 2, ...
              </p>
            </div>

            {/* Pair Rules Accordion */}
            <div className="border border-white/5 rounded-lg bg-surface-container-lowest/60 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowRules((prev) => !prev)}
                aria-expanded={showRules}
                className="w-full flex items-center justify-between px-4 py-3 text-xs font-bold uppercase tracking-widest text-on-surface-variant hover:text-primary cursor-pointer"
              >
                <span>Pair Rules ({draft.rules.length})</span>
                {showRules ? (
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
              {showRules && (
                <div className="px-4 pb-4 space-y-3 border-t border-white/5 pt-3">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={ruleA}
                      onChange={(e) => setRuleA(e.target.value)}
                      placeholder="Person A"
                      aria-label="Rule member A"
                      list="group-member-suggestions"
                      className="bg-surface-container border border-outline-variant/20 rounded-md px-3 py-1.5 text-xs text-on-surface outline-none focus:border-primary/50"
                    />
                    <input
                      type="text"
                      value={ruleB}
                      onChange={(e) => setRuleB(e.target.value)}
                      placeholder="Person B"
                      aria-label="Rule member B"
                      list="group-member-suggestions"
                      className="bg-surface-container border border-outline-variant/20 rounded-md px-3 py-1.5 text-xs text-on-surface outline-none focus:border-primary/50"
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
                      className="flex-1 bg-surface-container border border-outline-variant/20 rounded-md px-3 py-1.5 text-xs text-on-surface outline-none"
                    >
                      <option value="apart">Keep Apart</option>
                      <option value="together">Keep Together</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleAddRule}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-primary text-on-primary text-xs font-bold uppercase tracking-wider cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Add
                    </button>
                  </div>
                  {draft.rules.length > 0 && (
                    <ul className="space-y-1.5 pt-1">
                      {draft.rules.map((r) => (
                        <li
                          key={r.id}
                          className="flex items-center justify-between gap-2 text-xs px-3 py-1.5 rounded-md bg-surface-container"
                        >
                          <span className="flex items-center gap-1.5 text-on-surface truncate">
                            {r.type === 'apart' ? (
                              <Unlink className="w-3.5 h-3.5 text-secondary shrink-0" aria-hidden="true" />
                            ) : (
                              <Link2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                            )}
                            <span>
                              {r.a} &amp; {r.b}{' '}
                              <span className="text-on-surface-variant/70">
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
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-on-surface">Grouping Strategy</span>
                <div className="flex bg-surface-container-lowest p-1 rounded-full border border-white/5">
                  <button
                    type="button"
                    onClick={() => onUpdateDraft({ strategy: 'count' })}
                    aria-pressed={draft.strategy === 'count'}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      draft.strategy === 'count'
                        ? 'bg-primary text-on-primary shadow'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    By Count
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateDraft({ strategy: 'size' })}
                    aria-pressed={draft.strategy === 'size'}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      draft.strategy === 'size'
                        ? 'bg-primary text-on-primary shadow'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    By Size
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex justify-between items-center text-sm">
                  <label htmlFor="group-strategy-num" className="text-on-surface-variant/80">
                    {draft.strategy === 'count' ? 'Number of Groups' : 'Max Members per Group'}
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
                    className="w-16 text-right bg-surface-container-lowest border border-outline-variant/20 rounded-md px-2 py-1 text-primary font-bold font-mono text-sm outline-none focus:border-primary/50"
                  />
                </div>
                <input
                  aria-label={draft.strategy === 'count' ? 'Number of groups slider' : 'Members per group slider'}
                  value={Math.min(20, draft.strategyVal)}
                  onChange={(e) =>
                    onUpdateDraft({ strategyVal: parseInt(e.target.value, 10) || 2 })
                  }
                  className="w-full h-1.5 bg-surface-container-lowest rounded-lg appearance-none cursor-pointer accent-primary"
                  max="20"
                  min="2"
                  type="range"
                />
              </div>

              <button
                type="button"
                onClick={handleOrganize}
                className="studio-btn-vermilion w-full py-3.5 text-sm uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <Shuffle className="w-4 h-4" aria-hidden="true" />
                Organize Teams
              </button>
            </div>
          </div>
        </section>

        <section className="lg:col-span-7 studio-stage p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-on-surface-variant">
              Stage 03 // Team Board
            </span>
            <span className="studio-hint">
              {parsedMembers.length > 0
                ? `${parsedMembers.length} members → ${
                    draft.strategy === 'count'
                      ? Math.min(draft.strategyVal, parsedMembers.length)
                      : Math.ceil(parsedMembers.length / Math.max(1, draft.strategyVal))
                  } balanced groups`
                : 'Paste names on left to preview split'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {groups.length === 0 ? (
              <div className="col-span-full space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 opacity-60 pointer-events-none" aria-hidden="true">
                  {[
                    { title: 'Group 1', color: 'border-primary', badge: 'PIN CAPTAIN ★' },
                    { title: 'Group 2', color: 'border-secondary', badge: 'AUTO-BALANCED' },
                  ].map((ghost) => (
                    <div
                      key={ghost.title}
                      className={`studio-well p-4 border-l-4 ${ghost.color} border-dashed space-y-3`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-headline font-bold text-sm text-on-surface/80">{ghost.title}</span>
                        <span className="text-[9px] font-mono text-primary/80">{ghost.badge}</span>
                      </div>
                      <div className="space-y-2">
                        <div className="h-7 rounded bg-white/[0.04]" />
                        <div className="h-7 rounded bg-white/[0.03]" />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="studio-well p-5 text-center space-y-2">
                  <p className="text-sm font-medium text-on-surface">
                    Ready to organize your roster
                  </p>
                  <p className="text-xs font-mono text-on-surface-variant">
                    1. Add members · 2. Click Organize Teams · 3. Pin captains &amp; export PNG/CSV
                  </p>
                </div>
              </div>
            ) : (
              groups.map((group) => (
                <div
                  key={group.id}
                  className={`studio-panel p-5 border-l-4 ${group.color}`}
                >
                  <div className="flex justify-between items-center mb-5">
                    <h3
                      className="font-bold text-lg text-on-surface truncate pr-2 font-headline"
                      title={group.name}
                    >
                      {group.name}
                    </h3>
                    <span className="text-[10px] shrink-0 px-2.5 py-1 rounded-full bg-surface-container-highest text-primary font-bold border border-primary/20 tracking-wider">
                      {group.members.length} {group.members.length === 1 ? 'MEMBER' : 'MEMBERS'}
                    </span>
                  </div>
                  <ul className="space-y-3">
                    {group.members.map((member, mIdx) => {
                      const isPinned = group.pinnedMembers?.includes(member) ?? false;
                      return (
                        <li
                          key={`${member}-${mIdx}`}
                          className="flex items-center justify-between gap-2 group/item"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center font-bold text-xs ring-2 ${
                                isPinned
                                  ? 'bg-primary/20 text-primary ring-primary/60'
                                  : 'bg-surface-container-highest text-primary ring-primary/20'
                              }`}
                            >
                              {getInitials(member)}
                            </div>
                            <span className="text-sm font-medium text-on-surface truncate">
                              {member}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onTogglePinMember(group.id, member)}
                              aria-label={isPinned ? `Unpin ${member}` : `Pin ${member} to ${group.name}`}
                              title={
                                isPinned
                                  ? 'Pinned — stays in this group on re-shuffle'
                                  : 'Pin member in this group'
                              }
                              className={`p-1.5 rounded border transition-colors cursor-pointer ${
                                isPinned
                                  ? 'bg-primary/15 border-primary/40 text-primary'
                                  : 'bg-surface-container-lowest border-white/[0.08] text-on-surface-variant/70 hover:text-primary opacity-75 group-hover/item:opacity-100'
                              }`}
                            >
                              {isPinned ? (
                                <PinOff className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                            {groups.length > 1 && (
                              <select
                                aria-label={`Move ${member} to another group`}
                                value={group.id}
                                onChange={(e) => onMoveMember(group.id, mIdx, e.target.value)}
                                className="opacity-70 group-hover/item:opacity-100 focus:opacity-100 bg-surface-container-lowest border border-white/10 rounded px-2 py-1 text-[11px] text-on-surface-variant hover:text-primary cursor-pointer outline-none"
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

          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={() => void handleCopyLists()}
              disabled={groups.length === 0}
              aria-live="polite"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-outline-variant/30 text-xs font-bold uppercase tracking-wider hover:bg-surface-container hover:text-on-surface disabled:opacity-40 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-primary" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy Text'}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyMarkdown()}
              disabled={groups.length === 0}
              aria-live="polite"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-outline-variant/30 text-xs font-bold uppercase tracking-wider hover:bg-surface-container hover:text-on-surface disabled:opacity-40 transition-colors cursor-pointer"
            >
              {copiedMd ? <Check className="w-3.5 h-3.5 text-primary" aria-hidden="true" /> : <FileText className="w-3.5 h-3.5" aria-hidden="true" />}
              {copiedMd ? 'Copied MD' : 'Copy Markdown'}
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={groups.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-surface-container-highest text-primary text-xs font-mono font-bold uppercase tracking-wider hover:opacity-90 disabled:opacity-40 transition-all cursor-pointer border border-primary/20"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              CSV
            </button>
            <button
              type="button"
              onClick={handleExportPng}
              disabled={groups.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary text-on-primary text-xs font-mono font-bold uppercase tracking-wider hover:brightness-110 disabled:opacity-40 transition-all cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
              PNG Card
            </button>
          </div>
        </section>
      </div>
    </m.div>
  );
}
