import { useState } from 'react';
import { Bookmark, Plus, Trash2, Users } from 'lucide-react';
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
    <div className="bg-surface-container-low rounded-lg p-4 border border-white/5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-widest text-primary flex items-center gap-1.5">
          <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
          Saved Rosters ({rosters.length})
        </span>
        <button
          type="button"
          disabled={disabled || currentMembers.length === 0}
          onClick={() => setSaving((prev) => !prev)}
          className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-primary hover:brightness-110 disabled:opacity-40 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          {saving ? 'Cancel' : 'Save Current'}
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
            className="flex-1 bg-surface-container-lowest border border-outline-variant/20 rounded-md px-3 py-1.5 text-xs text-on-surface outline-none focus:border-primary/50"
          />
          <button
            type="submit"
            disabled={!rosterName.trim()}
            className="px-3 py-1.5 rounded-md bg-primary text-on-primary text-xs font-bold uppercase tracking-wider disabled:opacity-40 cursor-pointer"
          >
            Save
          </button>
        </form>
      )}

      {rosters.length === 0 ? (
        <p className="text-xs text-on-surface-variant/60">
          Save a list here to reuse it across both Wheel and Group modes.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {rosters.map((roster) => (
            <div
              key={roster.id}
              className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-highest/80 border border-white/5 pl-3 pr-1.5 py-1 text-xs"
            >
              <button
                type="button"
                disabled={disabled}
                onClick={() => onLoadRoster(roster.members, roster.name)}
                className="inline-flex items-center gap-1.5 text-on-surface hover:text-primary font-medium disabled:opacity-40 cursor-pointer"
                title={`Load ${roster.name} (${roster.members.length} members)`}
              >
                <Users className="w-3 h-3 text-primary/80" aria-hidden="true" />
                <span>{roster.name}</span>
                <span className="text-[10px] text-on-surface-variant font-mono">({roster.members.length})</span>
              </button>
              <button
                type="button"
                onClick={() => onDeleteRoster(roster.id)}
                aria-label={`Delete roster ${roster.name}`}
                className="p-1 rounded-full text-on-surface-variant/60 hover:text-error cursor-pointer"
              >
                <Trash2 className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
