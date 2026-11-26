import type { Board, Difficulty, DifficultyReport } from '../types/sudoku';
import { candidateMask, digitsOf, popcount } from './candidates';
import { classifyDifficulty, difficultyRank } from './difficulty';
import { countSolutions } from './solver';
import { type Rng, shuffle } from '../utils/random';

/** Build a random completed grid with randomized MRV backtracking. */
export function generateSolvedGrid(rng: Rng = Math.random): Board {
  const g: Board = new Array(81).fill(0);
  const fill = (): boolean => {
    let best = -1;
    let bestMask = 0;
    let bestCount = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const m = candidateMask(g, i);
      const n = popcount(m);
      if (n < bestCount) {
        best = i;
        bestMask = m;
        bestCount = n;
        if (n <= 1) break;
      }
    }
    if (best === -1) return true;
    for (const d of shuffle(digitsOf(bestMask), rng)) {
      g[best] = d;
      if (fill()) return true;
    }
    g[best] = 0;
    return false;
  };
  fill();
  return g;
}

/** Minimum clues kept per difficulty, so easy puzzles stay approachable. */
const CLUE_FLOOR: Record<Difficulty, number> = {
  easy: 36,
  medium: 30,
  hard: 25,
  expert: 17,
};

export interface GeneratedPuzzle {
  puzzle: Board;
  solution: Board;
  report: DifficultyReport;
}

export interface GenerateOptions {
  rng?: Rng;
  /** How many full grids to try before returning the closest match. */
  maxAttempts?: number;
  /** Remove clues in 180-degree rotationally symmetric pairs. */
  symmetric?: boolean;
}

/**
 * Generate a puzzle with a unique solution at the requested difficulty.
 *
 * Starts from a random solved grid and removes clues one cell (or symmetric
 * pair) at a time. A removal is kept only if the puzzle still has exactly one
 * solution, does not grade harder than the target and stays above the clue
 * floor for that difficulty. If a full pass ends
 * below the target, a new grid is tried; the closest result is returned.
 */
export function generatePuzzle(target: Difficulty, options: GenerateOptions = {}): GeneratedPuzzle {
  const rng = options.rng ?? Math.random;
  const maxAttempts = options.maxAttempts ?? 40;
  const symmetric = options.symmetric ?? true;
  const targetRank = difficultyRank(target);

  let best: GeneratedPuzzle | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const solution = generateSolvedGrid(rng);
    const puzzle = solution.slice();
    const order = shuffle(
      Array.from({ length: symmetric ? 41 : 81 }, (_, i) => i),
      rng,
    );

    let clues = 81;
    for (const i of order) {
      const j = 80 - i;
      const cells = symmetric && i !== j ? [i, j] : [i];
      if (clues - cells.length < CLUE_FLOOR[target]) continue;
      const saved = cells.map((k) => puzzle[k]);
      for (const k of cells) puzzle[k] = 0;

      const keep =
        countSolutions(puzzle, 2) === 1 &&
        difficultyRank(classifyDifficulty(puzzle).difficulty) <= targetRank;
      if (keep) clues -= cells.length;
      else cells.forEach((k, n) => (puzzle[k] = saved[n]));
    }

    const report = classifyDifficulty(puzzle);
    const candidate: GeneratedPuzzle = { puzzle, solution, report };
    if (report.difficulty === target) return candidate;
    if (!best || difficultyRank(report.difficulty) > difficultyRank(best.report.difficulty)) {
      best = candidate;
    }
  }
  return best!;
}
