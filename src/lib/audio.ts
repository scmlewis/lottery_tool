/**
 * Singleton Web Audio synthesizer.
 * Reuses one shared AudioContext across the entire app lifetime so switching views
 * never leaks AudioContext instances or hits browser limits.
 */
let sharedCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new Ctor();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function scheduleTone(
  ctx: AudioContext,
  frequency: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.12
): void {
  const startTime = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, startTime);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.01);
}

export function playPegTick(pitchMultiplier = 1): void {
  try {
    const ctx = getContext();
    if (!ctx) return;
    const freq = Math.max(180, Math.min(900, 340 * pitchMultiplier));
    scheduleTone(ctx, freq, 0, 0.045, 'triangle', 0.075);
  } catch {
    // audio unavailable
  }
}

export function playWinnerFanfareSound(): void {
  try {
    const ctx = getContext();
    if (!ctx) return;
    scheduleTone(ctx, 523.25, 0, 0.16, 'sine', 0.12);
    scheduleTone(ctx, 659.25, 0.11, 0.16, 'sine', 0.12);
    scheduleTone(ctx, 783.99, 0.22, 0.24, 'sine', 0.14);
    scheduleTone(ctx, 1046.5, 0.35, 0.45, 'triangle', 0.12);
  } catch {
    // audio unavailable
  }
}

export function playRevealChime(): void {
  try {
    const ctx = getContext();
    if (!ctx) return;
    scheduleTone(ctx, 440, 0, 0.1, 'triangle', 0.09);
    scheduleTone(ctx, 880, 0.08, 0.22, 'triangle', 0.08);
  } catch {
    // audio unavailable
  }
}

export function playShuffleChime(): void {
  try {
    const ctx = getContext();
    if (!ctx) return;
    scheduleTone(ctx, 392, 0, 0.09, 'sine', 0.08);
    scheduleTone(ctx, 587.33, 0.07, 0.16, 'sine', 0.09);
  } catch {
    // audio unavailable
  }
}
