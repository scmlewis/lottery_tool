import { useState } from 'react';
import { PencilSimple } from '@phosphor-icons/react';

interface EventTitleBannerProps {
  value: string;
  onChange: (next: string) => void;
  fallbackLabel: string;
}

export default function EventTitleBanner({
  value,
  onChange,
  fallbackLabel,
}: EventTitleBannerProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const commit = () => {
    onChange(draft.trim().slice(0, 80));
    setEditing(false);
  };

  if (editing) {
    return (
      <input
        type="text"
        value={draft}
        autoFocus
        maxLength={80}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape') {
            setDraft(value);
            setEditing(false);
          }
        }}
        placeholder="e.g. 2026 Annual Gala Raffle"
        aria-label="Event title"
        className="editorial-input font-mono text-xs uppercase tracking-[0.18em] py-0.5 w-64 max-w-full"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setDraft(value);
        setEditing(true);
      }}
      title="Click to customize event title"
      className="group inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-on-surface-variant hover:text-secondary transition-colors cursor-pointer text-left"
    >
      <span>{value || fallbackLabel}</span>
      <PencilSimple
        size={12}
        className="opacity-45 group-hover:opacity-100 transition-opacity shrink-0"
        aria-hidden="true"
      />
    </button>
  );
}
