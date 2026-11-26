import { describe, expect, it } from 'vitest';
import { Playback } from '../utils/playback';
import { solve } from '../engine/solver';
import { sample } from './fixtures';

describe('Playback', () => {
  const board = sample('inkala');
  const result = solve(board, 'constraint-propagation', { recordSteps: true });
  const steps = result.steps!;

  it('starts at the input board', () => {
    const pb = new Playback(board, steps);
    expect(pb.frameAt(0).values).toEqual(board);
    expect(pb.stepAt(0)).toBeNull();
  });

  it('seeking backwards matches a fresh forward replay', () => {
    const pb = new Playback(board, steps);
    pb.frameAt(steps.length);
    for (const p of [steps.length - 1, 1500, 513, 1, 0, 2048]) {
      if (p > steps.length) continue;
      const fresh = new Playback(board, steps).frameAt(p);
      expect(pb.frameAt(p)).toEqual(fresh);
    }
  });

  it('tracks candidate eliminations', () => {
    const pb = new Playback(board, steps);
    const first = steps.findIndex((s) => s.kind === 'eliminate');
    const s = steps[first];
    if (s.kind !== 'eliminate') throw new Error('expected eliminate');
    expect(pb.frameAt(first).candidates[s.index] & (1 << (s.value - 1))).not.toBe(0);
    expect(pb.frameAt(first + 1).candidates[s.index] & (1 << (s.value - 1))).toBe(0);
  });

  it('clamps out-of-range positions', () => {
    const pb = new Playback(board, steps);
    expect(pb.frameAt(-5).values).toEqual(board);
    expect(pb.frameAt(steps.length + 10).values).toEqual(result.solution);
  });
});
