interface SwitchProps {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export default function Switch({ id, label, description, checked, onChange }: SwitchProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-4">
        <span id={id} className="text-sm font-medium text-on-surface">
          {label}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-labelledby={id}
          onClick={() => onChange(!checked)}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 ${
            checked ? 'bg-primary' : 'bg-surface-container-highest'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-on-primary transition-transform ${
              checked ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>
      {description && <p className="text-xs text-on-surface-variant/65">{description}</p>}
    </div>
  );
}
