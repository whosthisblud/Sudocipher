import { describe, expect, it } from 'vitest';
import { generatePuzzle, generateSolvedGrid } from '../engine/generator';
import { classifyDifficulty, solveLogically } from '../engine/difficulty';
import { countSolutions } from '../engine/solver';
import { isSolutionOf, isSolved } from '../engine/validator';
import { createRng } from '../utils/random';
import { CLASSIC_SOLUTION, sample } from './fixtures';
import type { Difficulty } from '../types/sudoku';

describe('generateSolvedGrid', () => {
  it('produces valid, varied grids', () => {
    const rng = createRng(1);
    const a = generateSolvedGrid(rng);
    const b = generateSolvedGrid(rng);
    expect(isSolved(a)).toBe(true);
    expect(isSolved(b)).toBe(true);
    expect(a).not.toEqual(b);
  });

  it('is deterministic for a seed', () => {
    expect(generateSolvedGrid(createRng(42))).toEqual(generateSolvedGrid(createRng(42)));
  });
});

describe('classifyDifficulty', () => {
  it('rates a singles puzzle as easy', () => {
    const r = classifyDifficulty(sample('classic'));
    expect(r.difficulty).toBe('easy');
    expect(r.hardestTechnique).toBe('naked-single');
    expect(r.clues).toBe(32);
  });

  it('rates the Inkala puzzle as expert', () => {
    expect(classifyDifficulty(sample('inkala')).difficulty).toBe('expert');
  });

  it('logical solver reaches the true solution when it finishes', () => {
    const out = solveLogically(sample('classic'));
    expect(out.solved).toBe(true);
    expect(out.board).toEqual(CLASSIC_SOLUTION);
  });

  it('rejects inconsistent boards', () => {
    const b = sample('classic');
    b[0] = 3;
    expect(() => classifyDifficulty(b)).toThrow();
  });
});

describe.each<Difficulty>(['easy', 'medium', 'hard', 'expert'])('generatePuzzle(%s)', (difficulty) => {
  it('creates a uniquely solvable puzzle at the requested difficulty', () => {
    const g = generatePuzzle(difficulty, { rng: createRng(difficulty.length * 977) });
    expect(countSolutions(g.puzzle, 2)).toBe(1);
    expect(isSolutionOf(g.puzzle, g.solution)).toBe(true);
    expect(g.report.difficulty).toBe(difficulty);
    expect(classifyDifficulty(g.puzzle)).toEqual(g.report);
  });
});

describe('generatePuzzle options', () => {
  it('keeps clues rotationally symmetric by default', () => {
    const g = generatePuzzle('medium', { rng: createRng(7) });
    for (let i = 0; i < 81; i++) expect(Boolean(g.puzzle[i])).toBe(Boolean(g.puzzle[80 - i]));
  });

  it('respects the clue floor for easy puzzles', () => {
    const g = generatePuzzle('easy', { rng: createRng(3) });
    expect(g.report.clues).toBeGreaterThanOrEqual(36);
  });
});
