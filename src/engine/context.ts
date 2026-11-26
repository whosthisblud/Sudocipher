import type { SolveOptions, SolveStats, SolveStep } from '../types/sudoku';

export const DEFAULT_MAX_STEPS = 250_000;
export const DEFAULT_NODE_LIMIT = 20_000_000;

/** Shared bookkeeping for every search algorithm: statistics, step log and node limit. */
export class SearchContext {
  readonly stats: SolveStats = {
    nodes: 0,
    backtracks: 0,
    eliminations: 0,
    contradictions: 0,
    maxDepth: 0,
    timeMs: 0,
  };
  readonly steps: SolveStep[] | null;
  truncated = false;
  aborted = false;
  private readonly maxSteps: number;
  private readonly nodeLimit: number;

  constructor(options: SolveOptions = {}) {
    this.steps = options.recordSteps ? [] : null;
    this.maxSteps = options.maxSteps ?? DEFAULT_MAX_STEPS;
    this.nodeLimit = options.nodeLimit ?? DEFAULT_NODE_LIMIT;
  }

  /** Whether the caller should build step objects at all. */
  get recording(): boolean {
    return this.steps !== null && !this.truncated;
  }

  push(step: SolveStep): void {
    if (!this.steps || this.truncated) return;
    if (this.steps.length >= this.maxSteps) {
      this.truncated = true;
      return;
    }
    this.steps.push(step);
  }

  /** Register a search node. Returns false once the node limit is exceeded. */
  enter(depth: number): boolean {
    this.stats.nodes++;
    if (depth > this.stats.maxDepth) this.stats.maxDepth = depth;
    if (this.stats.nodes > this.nodeLimit) this.aborted = true;
    return !this.aborted;
  }
}
