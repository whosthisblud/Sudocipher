import { describe, expect, it } from 'vitest';
import {
  conflictSet,
  countClues,
  findConflicts,
  isComplete,
  isConsistent,
  isSolutionOf,
  isSolved,
  isWellFormed,
} from '../engine/validator';
import { CLASSIC_SOLUTION, sample } from './fixtures';
import { emptyBoard, parseBoard, serializeBoard } from '../utils/format';

describe('validator', () => {
  it('accepts a solved grid', () => {
    expect(isSolved(CLASSIC_SOLUTION)).toBe(true);
    expect(isSolutionOf(sample('classic'), CLASSIC_SOLUTION)).toBe(true);
  });

  it('detects row, column and box conflicts', () => {
    const b = emptyBoard();
    b[0] = 5;
    b[8] = 5; // row
    b[72] = 5; // column
    b[10] = 5; // box
    expect(isConsistent(b)).toBe(false);
    expect(conflictSet(b)).toEqual(new Set([0, 8, 72, 10]));
    expect(findConflicts(b).find((c) => c.index === 0)?.peers.sort((x, y) => x - y)).toEqual([8, 10, 72]);
  });

  it('rejects malformed boards', () => {
    expect(isWellFormed([1, 2, 3])).toBe(false);
    expect(isWellFormed(new Array(81).fill(10))).toBe(false);
    expect(isWellFormed(emptyBoard())).toBe(true);
  });

  it('distinguishes complete from solved', () => {
    const broken = CLASSIC_SOLUTION.slice();
    [broken[0], broken[1]] = [broken[1], broken[0]];
    expect(isComplete(broken)).toBe(true);
    expect(isSolved(broken)).toBe(false);
    expect(isSolutionOf(sample('classic'), broken)).toBe(false);
  });

  it('counts clues', () => {
    expect(countClues(sample('classic'))).toBe(32);
    expect(countClues(emptyBoard())).toBe(0);
  });
});

describe('format', () => {
  it('round-trips puzzle strings', () => {
    const b = sample('classic');
    expect(parseBoard(serializeBoard(b))).toEqual(b);
    expect(parseBoard(serializeBoard(b, '0'))).toEqual(b);
  });

  it('ignores whitespace and grid separators', () => {
    const rows = serializeBoard(sample('classic')).match(/.{9}/g)!;
    expect(parseBoard(rows.join('\n'))).toEqual(sample('classic'));
    expect(parseBoard(rows.map((r) => `${r.slice(0, 3)} | ${r.slice(3, 6)} | ${r.slice(6)}`).join('\n'))).toEqual(
      sample('classic'),
    );
  });

  it('rejects bad input', () => {
    expect(parseBoard('123')).toBeNull();
    expect(parseBoard('x'.repeat(81))).toBeNull();
  });
});
