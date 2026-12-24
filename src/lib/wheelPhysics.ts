import { WheelSegment, getSegmentAtRotation } from './wheelMath';

export interface WheelPhysicsState {
  /** Cumulative wheel rotation in degrees (clockwise). */
  angle: number;
  /** Angular velocity in degrees per second. */
  velocity: number;
  /** Flapper deflection angle in degrees (negative = kicked left, positive = kicked right). */
  flapperAngle: number;
  /** Flapper angular velocity in degrees per second. */
  flapperVelocity: number;
  /** Last segment ID detected under the 12 o'clock needle. */
  lastSegmentId: string | null;
}

export interface StepResult {
  state: WheelPhysicsState;
  crossedPeg: boolean;
  settled: boolean;
  activeSegment: WheelSegment | undefined;
}

const FRICTION_RATE = 0.92;
const COULOMB_DRAG = 18;
const STOP_THRESHOLD = 4.5;
const FLAPPER_STIFFNESS = 420;
const FLAPPER_DAMPING = 20;

export function createInitialPhysics(
  angle = 0,
  segments: readonly WheelSegment[] = []
): WheelPhysicsState {
  return {
    angle,
    velocity: 0,
    flapperAngle: 0,
    flapperVelocity: 0,
    lastSegmentId: getSegmentAtRotation(angle, segments)?.id ?? null,
  };
}

export function stepWheelPhysics(
  prev: WheelPhysicsState,
  dtRaw: number,
  segments: readonly WheelSegment[],
  isSpinning: boolean
): StepResult {
  const dt = Math.min(0.05, Math.max(0.001, dtRaw));
  let { angle, velocity, flapperAngle, flapperVelocity, lastSegmentId } = prev;

  let settled = false;
  if (isSpinning) {
    angle += velocity * dt;
    const expFactor = Math.exp(-FRICTION_RATE * dt);
    velocity *= expFactor;

    if (Math.abs(velocity) > 0) {
      const sign = Math.sign(velocity);
      const nextMag = Math.max(0, Math.abs(velocity) - COULOMB_DRAG * dt);
      velocity = sign * nextMag;
    }

    if (Math.abs(velocity) < STOP_THRESHOLD) {
      velocity = 0;
      settled = true;
    }
  }

  const activeSegment = getSegmentAtRotation(angle, segments);
  let crossedPeg = false;

  if (activeSegment && activeSegment.id !== lastSegmentId) {
    if (lastSegmentId !== null && segments.length > 1) {
      crossedPeg = true;
      const kickDir = velocity >= 0 ? -1 : 1;
      const kickStrength = Math.min(34, 14 + Math.abs(velocity) * 0.045);
      flapperAngle = kickDir * kickStrength;
      flapperVelocity = kickDir * 90;
    }
    lastSegmentId = activeSegment.id;
  }

  // Sub-step damped harmonic spring at <= 1/60s so laggy frames stay unconditionally stable
  const subSteps = Math.max(1, Math.ceil(dt / (1 / 60)));
  const subDt = dt / subSteps;
  for (let s = 0; s < subSteps; s++) {
    const springAccel = -FLAPPER_STIFFNESS * flapperAngle - FLAPPER_DAMPING * flapperVelocity;
    flapperVelocity += springAccel * subDt;
    flapperAngle += flapperVelocity * subDt;
  }
  if (Math.abs(flapperAngle) < 0.05 && Math.abs(flapperVelocity) < 0.5) {
    flapperAngle = 0;
    flapperVelocity = 0;
  }

  return {
    state: {
      angle,
      velocity,
      flapperAngle,
      flapperVelocity,
      lastSegmentId,
    },
    crossedPeg,
    settled,
    activeSegment,
  };
}

export function computePointerAngleDeg(
  clientX: number,
  clientY: number,
  centerX: number,
  centerY: number
): number {
  return (Math.atan2(clientY - centerY, clientX - centerX) * 180) / Math.PI;
}

export function shortestAngleDelta(fromDeg: number, toDeg: number): number {
  let diff = ((toDeg - fromDeg + 540) % 360) - 180;
  if (diff < -180) diff += 360;
  return diff;
}
