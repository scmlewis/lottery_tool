import { useState } from 'react';
import { BookmarkSimple, Plus, Trash, Users } from '@phosphor-icons/react';
import { SavedRoster } from '../../types';

interface RosterBarProps {
  rosters: SavedRoster[];
  currentMembers: string[];
  onLoadRoster: (members: string[], rosterName: string) => void;
  onSaveRoster: (name: string, members: string[]) => void;
  onDeleteRoster: (id: string) => void;
  disabled?: boolean;
}

export default function RosterBar({
  rosters,
  currentMembers,
  onLoadRoster,
  onSaveRoster,
  onDeleteRoster,
  disabled = false,
}: RosterBarProps) {
  const [saving, setSaving] = useState(false);
  const [rosterName, setRosterName] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rosterName.trim() || currentMembers.length === 0) return;
    onSaveRoster(rosterName.trim(), currentMembers);
    setRosterName('');
    setSaving(false);
  };

  return (
    <div className="studio-panel p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-on-surface flex items-center gap-1.5">
          <BookmarkSimple size={15} weight="regular" className="text-primary" aria-hidden="true" />
          Saved rosters
          <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
            ({rosters.length})
          </span>
        </span>
        <button
          type="button"
          disabled={disabled || currentMembers.length === 0}
          onClick={() => setSaving((prev) => !prev)}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:brightness-110 disabled:opacity-40 cursor-pointer transition-colors"
        >
          <Plus size={14} weight="bold" aria-hidden="true" />
          {saving ? 'Cancel' : 'Save current'}
        </button>
      </div>

      {saving && (
        <form onSubmit={handleSave} className="flex gap-2">
          <input
            type="text"
            value={rosterName}
            onChange={(e) => setRosterName(e.target.value)}
            placeholder="Roster name (e.g. Class 3B)"
            aria-label="Roster name"
            className="input-field flex-1 px-3 py-1.5 text-xs"
          />
          <button
            type="submit"
            disabled={!rosterName.trim()}
            className="btn-primary px-3 py-1.5 text-xs"
          >
            Save
          </button>
        </form>
      )}

      {rosters.length === 0 ? (
        <p className="text-xs text-on-surface-variant leading-relaxed">
          Save a list here to reuse it across Wheel and Group modes.
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {rosters.map((roster) => (
            <div
              key={roster.id}
              className="inline-flex items-center gap-1 rounded-lg bg-surface-container-lowest border border-white/[0.08] pl-2.5 pr-1 py-1 text-xs"
            >
              <button
                type="button"
                disabled={disabled}
                onClick={() => onLoadRoster(roster.members, roster.name)}
                className="inline-flex items-center gap-1.5 text-on-surface hover:text-primary font-medium disabled:opacity-40 cursor-pointer transition-colors"
                title={`Load ${roster.name} (${roster.members.length} members)`}
              >
                <Users size={13} weight="regular" className="text-on-surface-variant" aria-hidden="true" />
                <span>{roster.name}</span>
                <span className="text-[10px] text-on-surface-variant font-mono tabular-nums">
                  {roster.members.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onDeleteRoster(roster.id)}
                aria-label={`Delete roster ${roster.name}`}
                className="p-1 rounded text-on-surface-variant/65 hover:text-error cursor-pointer transition-colors"
              >
                <Trash size={12} weight="regular" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
