import * as SwitchPrimitive from '@radix-ui/react-switch';

interface SwitchProps {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export default function Switch({ id, label, description, checked, onChange }: SwitchProps) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-4">
        <label
          htmlFor={id}
          className="text-sm font-medium text-on-surface cursor-pointer select-none"
        >
          {label}
        </label>
        <SwitchPrimitive.Root
          id={id}
          checked={checked}
          onCheckedChange={onChange}
          className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-white/[0.1] bg-surface-container-highest transition-colors duration-200 ease-expo data-[state=checked]:bg-primary data-[state=checked]:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-container cursor-pointer"
        >
          <SwitchPrimitive.Thumb className="pointer-events-none block h-3.5 w-3.5 rounded-full bg-on-surface shadow-sm transition-transform duration-200 ease-expo translate-x-0.5 data-[state=checked]:translate-x-[18px] data-[state=checked]:bg-on-primary" />
        </SwitchPrimitive.Root>
      </div>
      {description && (
        <p className="text-xs text-on-surface-variant leading-relaxed">{description}</p>
      )}
    </div>
  );
}
