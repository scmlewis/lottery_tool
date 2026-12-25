import * as SliderPrimitive from '@radix-ui/react-slider';
import { cn } from '../../lib/cn';

interface SliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onValueChange: (value: number) => void;
  ariaLabel?: string;
  id?: string;
  className?: string;
}

export default function Slider({
  value,
  min,
  max,
  step = 1,
  onValueChange,
  ariaLabel,
  id,
  className,
}: SliderProps) {
  return (
    <SliderPrimitive.Root
      id={id}
      value={[Math.max(min, Math.min(max, value))]}
      min={min}
      max={max}
      step={step}
      onValueChange={([next]) => {
        if (typeof next === 'number') onValueChange(next);
      }}
      className={cn(
        'relative flex w-full touch-none select-none items-center py-1.5 cursor-pointer',
        className
      )}
    >
      <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-surface-container-lowest border border-white/[0.06]">
        <SliderPrimitive.Range className="absolute h-full bg-primary" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        aria-label={ariaLabel}
        className="block h-4 w-4 rounded-full bg-on-surface border-2 border-primary shadow-sm transition-transform duration-150 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-container"
      />
    </SliderPrimitive.Root>
  );
}
