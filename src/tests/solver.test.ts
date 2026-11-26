import { describe, expect, it } from 'vitest';
import { STRATEGIES, checkUniqueness, countSolutions, findSolutions, solve } from '../engine/solver';
import { isSolutionOf } from '../engine/validator';
import { emptyBoard } from '../utils/format';
import { Playback } from '../utils/playback';
import type { Strategy } from '../types/sudoku';
import { CLASSIC_SOLUTION, sample } from './fixtures';

const ALL_STRATEGIES = STRATEGIES.map((s) => s.id);
const SMART: Strategy[] = ['mrv', 'forward-checking', 'constraint-propagation', 'dlx'];

describe.each(ALL_STRATEGIES)('%s', (strategy) => {
  it('solves the classic puzzle', () => {
    const r = solve(sample('classic'), strategy);
    expect(r.status).toBe('solved');
    expect(r.solution).toEqual(CLASSIC_SOLUTION);
    expect(r.stats.timeMs).toBeGreaterThanOrEqual(0);
  });

  it('solves the Inkala puzzle', () => {
    const b = sample('inkala');
    const r = solve(b, strategy);
    expect(r.status).toBe('solved');
    expect(isSolutionOf(b, r.solution!)).toBe(true);
    expect(r.stats.nodes).toBeGreaterThan(0);
  });

  it('reports invalid boards', () => {
    const b = emptyBoard();
    b[0] = 1;
    b[1] = 1;
    expect(solve(b, strategy).status).toBe('invalid');
  });

  it('reports unsolvable boards', () => {
    expect(solve(sample('unsolvable'), strategy).status).toBe('unsolvable');
  });

  it('solves an empty board', () => {
    const r = solve(emptyBoard(), strategy);
    expect(r.status).toBe('solved');
  });

  it('leaves the input untouched', () => {
    const b = sample('classic');
    const copy = b.slice();
    solve(b, strategy, { recordSteps: true });
    expect(b).toEqual(copy);
  });

  it('records steps that replay to the solution', () => {
    const b = sample('inkala');
    const r = solve(b, strategy, { recordSteps: true });
    expect(r.steps!.length).toBeGreaterThan(0);
    expect(r.stepsTruncated).toBe(false);
    const pb = new Playback(b, r.steps!);
    expect(pb.frameAt(pb.length).values).toEqual(r.solution);
  });
});

describe.each(SMART)('%s on the 17-clue puzzle', (strategy) => {
  it('solves it', () => {
    const b = sample('minimal');
    const r = solve(b, strategy);
    expect(r.status).toBe('solved');
    expect(isSolutionOf(b, r.solution!)).toBe(true);
  });
});

describe('search efficiency', () => {
  it('MRV and propagation explore far fewer nodes than plain backtracking', () => {
    const b = sample('inkala');
    const naive = solve(b, 'backtracking').stats.nodes;
    const mrv = solve(b, 'mrv').stats.nodes;
    const fc = solve(b, 'forward-checking').stats.nodes;
    const cp = solve(b, 'constraint-propagation').stats.nodes;
    expect(mrv).toBeLessThan(naive);
    expect(fc).toBeLessThanOrEqual(mrv);
    expect(cp).toBeLessThan(fc);
  });

  it('constraint propagation solves singles-only puzzles without guessing', () => {
    const r = solve(sample('classic'), 'constraint-propagation');
    expect(r.stats.nodes).toBe(0);
    expect(r.stats.eliminations).toBeGreaterThan(0);
  });

  it('stops at the node limit', () => {
    const r = solve(sample('anti-brute-force'), 'backtracking', { nodeLimit: 10_000 });
    expect(r.status).toBe('limit');
    expect(r.solution).toBeNull();
  });

  it('caps the step log', () => {
    const r = solve(sample('inkala'), 'backtracking', { recordSteps: true, maxSteps: 100 });
    expect(r.status).toBe('solved');
    expect(r.steps).toHaveLength(100);
    expect(r.stepsTruncated).toBe(true);
  });
});

describe('solution counting', () => {
  it('confirms unique puzzles', () => {
    expect(checkUniqueness(sample('classic'))).toEqual({ status: 'unique', count: 1 });
    expect(checkUniqueness(sample('inkala')).status).toBe('unique');
  });

  it('detects multiple solutions', () => {
    const u = checkUniqueness(sample('multiple'));
    expect(u.status).toBe('multiple');
    const sols = findSolutions(sample('multiple'), 5);
    expect(sols.length).toBeGreaterThan(1);
    for (const s of sols) expect(isSolutionOf(sample('multiple'), s)).toBe(true);
    expect(new Set(sols.map((s) => s.join(''))).size).toBe(sols.length);
  });

  it('detects unsolvable and invalid boards', () => {
    expect(checkUniqueness(sample('unsolvable')).status).toBe('none');
    const bad = emptyBoard();
    bad[0] = bad[80] = 3;
    bad[8] = 3;
    expect(checkUniqueness(bad).status).toBe('invalid');
  });

  it('counts up to the limit', () => {
    expect(countSolutions(emptyBoard(), 7)).toBe(7);
  });

  it('detects a deadly rectangle as two solutions', () => {
    const b = CLASSIC_SOLUTION.slice();
    // Clearing a 2x2 rectangle of swappable digits yields two solutions.
    const r1 = 0;
    const r2 = 9;
    for (let c1 = 0; c1 < 9; c1++) {
      for (let c2 = c1 + 1; c2 < 9; c2++) {
        if (Math.floor(c1 / 3) === Math.floor(c2 / 3)) continue;
        if (b[r1 + c1] === b[r2 + c2] && b[r1 + c2] === b[r2 + c1]) {
          const t = b.slice();
          t[r1 + c1] = t[r1 + c2] = t[r2 + c1] = t[r2 + c2] = 0;
          expect(countSolutions(t, 3)).toBe(2);
          return;
        }
      }
    }
    throw new Error('fixture has no swappable rectangle in rows 1-2');
  });
});
