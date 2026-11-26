import type {
  Board,
  Difficulty,
  DifficultyReport,
  SolveOptions,
  SolveResult,
  Strategy,
  UniquenessResult,
} from '../types/sudoku';
import type { GeneratedPuzzle } from '../engine/generator';

export type WorkerRequest =
  | { type: 'solve'; board: Board; strategy: Strategy; options?: SolveOptions }
  | { type: 'uniqueness'; board: Board }
  | { type: 'classify'; board: Board }
  | { type: 'generate'; difficulty: Difficulty; seed?: number };

export interface WorkerResponseMap {
  solve: SolveResult;
  uniqueness: UniquenessResult;
  classify: DifficultyReport;
  generate: GeneratedPuzzle;
}

export type Envelope<T> = { id: number } & T;

export type WorkerReply =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; error: string };
