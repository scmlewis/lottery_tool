import { Contestant } from '../types';
import { secureRandomFloat } from './random';

export interface WheelSegment {
  id: string;
  name: string;
  weight: number;
  index: number;
  startAngle: number;
  endAngle: number;
  midAngle: number;
  sweepAngle: number;
}

/**
 * Computes angular segments (in degrees clockwise from 12 o'clock) for each contestant,
 * respecting optional positive weights.
 */
export function computeWheelSegments(contestants: readonly Contestant[]): WheelSegment[] {
  if (contestants.length === 0) return [];
  const weights = contestants.map((c) => Math.max(1, Math.floor(c.weight ?? 1)));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  let cursor = 0;
  return contestants.map((c, index) => {
    const weight = weights[index];
    const sweepAngle = (weight / totalWeight) * 360;
    const startAngle = cursor;
    const endAngle = cursor + sweepAngle;
    const midAngle = startAngle + sweepAngle / 2;
    cursor = endAngle;
    return {
      id: c.id,
      name: c.name,
      weight,
      index,
      startAngle,
      endAngle,
      midAngle,
      sweepAngle,
    };
  });
}

/**
 * Computes the next cumulative clockwise rotation (in degrees) so that `segment`
 * lands cleanly under the top (12 o'clock) pointer regardless of previous spins.
 */
export function computeTargetRotation(
  currentRotation: number,
  segment: WheelSegment,
  extraTurns = 6,
  jitterRatio = 0.35,
  randomUnit: number = secureRandomFloat()
): number {
  const safeJitter = Math.max(0, Math.min(0.45, jitterRatio));
  const offsetFromMid = (randomUnit * 2 - 1) * segment.sweepAngle * safeJitter;
  const landingAngle = segment.midAngle + offsetFromMid;

  const currentMod = ((currentRotation % 360) + 360) % 360;
  const desiredMod = (((360 - landingAngle) % 360) + 360) % 360;
  const delta = (((desiredMod - currentMod) % 360) + 360) % 360;

  return currentRotation + extraTurns * 360 + delta;
}

/**
 * Returns the segment currently positioned under the 12 o'clock pointer
 * for a given clockwise wheel rotation in degrees.
 */
export function getSegmentAtRotation(
  rotation: number,
  segments: readonly WheelSegment[]
): WheelSegment | undefined {
  if (segments.length === 0) return undefined;
  const pointerAngle = (((360 - (rotation % 360)) % 360) + 360) % 360;
  for (const seg of segments) {
    if (pointerAngle >= seg.startAngle && pointerAngle < seg.endAngle) {
      return seg;
    }
  }
  return segments[segments.length - 1];
}
