import { describe, expect, it } from 'vitest';
import {
  ALL,
  BOXES,
  PEERS,
  UNITS,
  bit,
  candidateMask,
  computeCandidates,
  digitsOf,
  firstDigit,
  popcount,
} from '../engine/candidates';
import { sample } from './fixtures';

describe('candidates', () => {
  it('builds 27 units of 9 cells and 20 peers per cell', () => {
    expect(UNITS).toHaveLength(27);
    for (const u of UNITS) expect(new Set(u).size).toBe(9);
    for (const p of PEERS) expect(p).toHaveLength(20);
    expect(BOXES[4]).toEqual([30, 31, 32, 39, 40, 41, 48, 49, 50]);
  });

  it('handles bit helpers', () => {
    expect(popcount(ALL)).toBe(9);
    expect(digitsOf(bit(1) | bit(5) | bit(9))).toEqual([1, 5, 9]);
    expect(firstDigit(bit(7) | bit(8))).toBe(7);
  });

  it('computes candidate masks from peers', () => {
    const b = sample('classic');
    // R1C1 is empty; row 1 has 3,2,6, column 1 has 9,7,8, box 1 has 9,3,1
    expect(digitsOf(candidateMask(b, 0))).toEqual([4, 5]);
    const all = computeCandidates(b);
    expect(all[2]).toBe(0);
    expect(all.every((m, i) => (b[i] ? m === 0 : m !== 0))).toBe(true);
  });
});
