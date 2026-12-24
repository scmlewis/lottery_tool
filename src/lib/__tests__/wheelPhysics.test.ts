import { describe, expect, it } from 'vitest';
import {
  computePointerAngleDeg,
  createInitialPhysics,
  shortestAngleDelta,
  stepWheelPhysics,
} from '../wheelPhysics';
import { computeWheelSegments } from '../wheelMath';

describe('wheelPhysics', () => {
  const segments = computeWheelSegments([
    { id: '1', name: 'A', weight: 1 },
    { id: '2', name: 'B', weight: 1 },
    { id: '3', name: 'C', weight: 1 },
    { id: '4', name: 'D', weight: 1 },
  ]);

  it('decelerates smoothly to a full stop and fires peg crossings', () => {
    let state = { ...createInitialPhysics(0, segments), velocity: 900 };
    let pegCrossings = 0;
    let settled = false;

    for (let frame = 0; frame < 600; frame++) {
      const res = stepWheelPhysics(state, 1 / 60, segments, true);
      state = res.state;
      if (res.crossedPeg) pegCrossings++;
      if (res.settled) {
        settled = true;
        break;
      }
    }

    expect(settled).toBe(true);
    expect(state.velocity).toBe(0);
    expect(pegCrossings).toBeGreaterThan(5);
  });

  it('deflects flapper on peg cross and springs back toward 0', () => {
    let state = { ...createInitialPhysics(88, segments), velocity: 500 };
    const crossStep = stepWheelPhysics(state, 1 / 60, segments, true);
    expect(crossStep.crossedPeg).toBe(true);
    expect(Math.abs(crossStep.state.flapperAngle)).toBeGreaterThan(10);

    state = crossStep.state;
    // Simulate resting frames so spring settles
    for (let i = 0; i < 120; i++) {
      state = stepWheelPhysics(state, 1 / 60, segments, false).state;
    }
    expect(Math.abs(state.flapperAngle)).toBeLessThan(0.5);
  });

  it('computes shortest angular delta across -180/+180 wraparound', () => {
    expect(shortestAngleDelta(175, -175)).toBeCloseTo(10);
    expect(shortestAngleDelta(-175, 175)).toBeCloseTo(-10);
    expect(computePointerAngleDeg(100, 50, 50, 50)).toBeCloseTo(0);
    expect(computePointerAngleDeg(50, 100, 50, 50)).toBeCloseTo(90);
  });
});
