import { describe, expect, it } from 'vitest';
import {
  computeTargetRotation,
  computeWheelSegments,
  getSegmentAtRotation,
} from '../wheelMath';
import { Contestant } from '../../types';

describe('wheelMath', () => {
  const contestants: Contestant[] = [
    { id: 'a', name: 'Alice', weight: 1 },
    { id: 'b', name: 'Bob', weight: 2 },
    { id: 'c', name: 'Charlie', weight: 1 },
    { id: 'd', name: 'Dana', weight: 4 },
  ];

  it('computes weighted segments summing to 360 degrees', () => {
    const segs = computeWheelSegments(contestants);
    expect(segs).toHaveLength(4);
    expect(segs[0].sweepAngle).toBeCloseTo(45);
    expect(segs[1].sweepAngle).toBeCloseTo(90);
    expect(segs[3].sweepAngle).toBeCloseTo(180);
    expect(segs[segs.length - 1].endAngle).toBeCloseTo(360);
  });

  it('lands accurately under the 12 oclock pointer across 100 consecutive spins', () => {
    const segs = computeWheelSegments(contestants);
    let rotation = 0;

    for (let spin = 0; spin < 100; spin++) {
      const targetSeg = segs[spin % segs.length];
      rotation = computeTargetRotation(rotation, targetSeg, 6, 0.35, (spin % 10) / 10);
      const landed = getSegmentAtRotation(rotation, segs);
      expect(landed?.id).toBe(targetSeg.id);
    }
  });

  it('handles a single contestant cleanly', () => {
    const segs = computeWheelSegments([{ id: 'solo', name: 'Only One', weight: 1 }]);
    expect(segs[0].sweepAngle).toBe(360);
    const rot = computeTargetRotation(0, segs[0], 6, 0.2, 0.5);
    expect(getSegmentAtRotation(rot, segs)?.id).toBe('solo');
  });
});
