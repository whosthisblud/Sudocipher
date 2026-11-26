import type {
  Board,
  SolveOptions,
  SolveResult,
  Strategy,
  UniquenessResult,
} from '../types/sudoku';
import { SearchContext } from './context';
import { isConsistent, isSolutionOf, isWellFormed } from './validator';
import { solveBacktracking } from './algorithms/backtracking';
import { solveConstraintPropagation } from './algorithms/constraintPropagation';
import { solveDancingLinks } from './algorithms/dancingLinks';

export const STRATEGIES: { id: Strategy; label: string; description: string }[] = [
  {
    id: 'backtracking',
    label: 'Backtracking',
    description: 'Fills cells in reading order, trying digits 1-9 and undoing on failure.',
  },
  {
    id: 'mrv',
    label: 'Backtracking + MRV',
    description: 'Always branches on the empty cell with the fewest legal digits.',
  },
  {
    id: 'forward-checking',
    label: 'MRV + Forward Checking',
    description: 'Rejects a digit as soon as it leaves any peer with no legal digit.',
  },
  {
    id: 'constraint-propagation',
    label: 'Constraint Propagation',
    description: 'Eliminates candidates with naked and hidden singles, then searches with MRV.',
  },
  {
    id: 'dlx',
    label: 'Dancing Links (DLX)',
    description: 'Knuth\'s Algorithm X on the 324-column exact cover matrix.',
  },
];

const now = (): number =>
  typeof performance !== 'undefined' ? performance.now() : Date.now();

export function solve(board: Board, strategy: Strategy, options: SolveOptions = {}): SolveResult {
  const ctx = new SearchContext(options);
  const tracksCandidates = strategy === 'constraint-propagation';

  const finish = (status: SolveResult['status'], solution: Board | null, start: number): SolveResult => {
    ctx.stats.timeMs = now() - start;
    const result: SolveResult = { status, solution, stats: { ...ctx.stats }, strategy, tracksCandidates };
    if (ctx.steps) {
      result.steps = ctx.steps;
      result.stepsTruncated = ctx.truncated;
    }
    return result;
  };

  const start = now();
  if (!isWellFormed(board) || !isConsistent(board)) return finish('invalid', null, start);

  let solution: Board | null;
  switch (strategy) {
    case 'backtracking':
      solution = solveBacktracking(board, 'naive', ctx);
      break;
    case 'mrv':
      solution = solveBacktracking(board, 'mrv', ctx);
      break;
    case 'forward-checking':
      solution = solveBacktracking(board, 'forward-checking', ctx);
      break;
    case 'constraint-propagation':
      solution = solveConstraintPropagation(board, ctx);
      break;
    case 'dlx':
      solution = solveDancingLinks(board, ctx, 1).solutions[0] ?? null;
      break;
  }

  if (ctx.aborted) return finish('limit', null, start);
  if (!solution || !isSolutionOf(board, solution)) return finish('unsolvable', null, start);
  return finish('solved', solution, start);
}

/** Count solutions up to `limit` (2 is enough to prove or disprove uniqueness). */
export function countSolutions(board: Board, limit = 2): number {
  if (!isWellFormed(board) || !isConsistent(board)) return 0;
  return solveDancingLinks(board, new SearchContext({ nodeLimit: Infinity }), limit).count;
}

/** All solutions up to `limit`. */
export function findSolutions(board: Board, limit = 2): Board[] {
  if (!isWellFormed(board) || !isConsistent(board)) return [];
  return solveDancingLinks(board, new SearchContext({ nodeLimit: Infinity }), limit).solutions;
}

export function checkUniqueness(board: Board): UniquenessResult {
  if (!isWellFormed(board) || !isConsistent(board)) return { status: 'invalid', count: 0 };
  const count = countSolutions(board, 2);
  return { status: count === 0 ? 'none' : count === 1 ? 'unique' : 'multiple', count };
}
