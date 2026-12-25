/**
 * Singleton Web Audio synthesizer.
 * Reuses one shared AudioContext across the entire app lifetime so switching views
 * never leaks AudioContext instances or hits browser limits.
 */
let sharedCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new Ctor();
    noiseBuffer = null;
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function getClickNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const length = Math.floor(ctx.sampleRate * 0.02);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const env = Math.exp(-i / (length * 0.22));
    data[i] = (Math.random() * 2 - 1) * env;
  }
  noiseBuffer = buffer;
  return buffer;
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
  gain.gain.linearRampToValueAtTime(volume, startTime + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.01);
}

/**
 * Tactile mechanical detent / wooden peg click:
 * Combines a short band-passed transient burst with a warm woody resonant knock.
 */
export function playPegTick(pitchMultiplier = 1): void {
  try {
    const ctx = getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Crisp mechanical transient click (band-passed micro noise burst)
    const src = ctx.createBufferSource();
    src.buffer = getClickNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600 * pitchMultiplier, now);
    filter.Q.setValueAtTime(2.2, now);
    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.14, now);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
    src.connect(filter);
    filter.connect(clickGain);
    clickGain.connect(ctx.destination);
    src.start(now);

    // 2. Warm woody body resonance (rapid pitch drop)
    const osc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    osc.type = 'sine';
    const baseFreq = Math.max(260, Math.min(720, 420 * pitchMultiplier));
    osc.frequency.setValueAtTime(baseFreq * 1.45, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, now + 0.032);
    bodyGain.gain.setValueAtTime(0.09, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
    osc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  } catch {
    // audio unavailable
  }
}

export function playWinnerFanfareSound(): void {
  try {
    const ctx = getContext();
    if (!ctx) return;
    scheduleTone(ctx, 523.25, 0, 0.16, 'sine', 0.12);
    scheduleTone(ctx, 659.25, 0.1, 0.16, 'sine', 0.12);
    scheduleTone(ctx, 783.99, 0.2, 0.24, 'sine', 0.14);
    scheduleTone(ctx, 1046.5, 0.32, 0.48, 'triangle', 0.12);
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
