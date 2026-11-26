import { solve, checkUniqueness } from '../engine/solver';
import { classifyDifficulty } from '../engine/difficulty';
import { generatePuzzle } from '../engine/generator';
import { createRng } from '../utils/random';
import type { WorkerRequest } from './protocol';

/** Executes a request synchronously. Shared by the worker and the main-thread fallback. */
export function handleRequest(req: WorkerRequest): unknown {
  switch (req.type) {
    case 'solve':
      return solve(req.board, req.strategy, req.options);
    case 'uniqueness':
      return checkUniqueness(req.board);
    case 'classify':
      return classifyDifficulty(req.board);
    case 'generate':
      return generatePuzzle(req.difficulty, {
        rng: req.seed === undefined ? Math.random : createRng(req.seed),
      });
  }
}
