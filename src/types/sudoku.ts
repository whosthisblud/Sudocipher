/** A board is 81 cells in row-major order. 0 means empty, 1-9 are digits. */
export type Board = number[];

export type Strategy =
  | 'backtracking'
  | 'mrv'
  | 'forward-checking'
  | 'constraint-propagation'
  | 'dlx';

export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert';

export type PlacementReason = 'guess' | 'naked-single' | 'hidden-single';

export type SolveStep =
  | { kind: 'place'; index: number; value: number; depth: number; reason: PlacementReason }
  | { kind: 'remove'; index: number; value: number; depth: number }
  | { kind: 'eliminate'; index: number; value: number; depth: number }
  | { kind: 'contradiction'; index: number; depth: number }
  /** Full state restore after a failed branch in strategies that copy state. */
  | { kind: 'restore'; values: number[]; candidates: number[]; depth: number };

export interface SolveStats {
  /** Number of search nodes visited (cell assignments attempted). */
  nodes: number;
  /** Number of times an assignment was undone. */
  backtracks: number;
  /** Number of candidate eliminations performed by propagation. */
  eliminations: number;
  /** Number of dead ends detected before recursing (forward checking / propagation). */
  contradictions: number;
  /** Deepest recursion level reached. */
  maxDepth: number;
  /** Wall time in milliseconds. */
  timeMs: number;
}

export type SolveStatus = 'solved' | 'unsolvable' | 'invalid' | 'limit';

export interface SolveResult {
  status: SolveStatus;
  solution: Board | null;
  stats: SolveStats;
  strategy: Strategy;
  /** Recorded steps, only present when step recording was requested. */
  steps?: SolveStep[];
  /** True when the step log hit its cap and later steps were not recorded. */
  stepsTruncated?: boolean;
  /** Whether the strategy maintains its own candidate sets (used by the visualizer). */
  tracksCandidates: boolean;
}

export interface SolveOptions {
  recordSteps?: boolean;
  maxSteps?: number;
  /** Abort after this many search nodes. */
  nodeLimit?: number;
}

export interface Conflict {
  index: number;
  peers: number[];
}

export interface UniquenessResult {
  status: 'unique' | 'multiple' | 'none' | 'invalid';
  count: number;
}

export interface DifficultyReport {
  difficulty: Difficulty;
  /** Hardest technique required by the logical solver. */
  hardestTechnique: Technique;
  /** Number of times each technique was applied. */
  techniqueCounts: Record<Technique, number>;
  clues: number;
  /** Weighted score for finer grading inside a band. */
  score: number;
}

export type Technique =
  | 'naked-single'
  | 'hidden-single'
  | 'locked-candidates'
  | 'naked-pair'
  | 'hidden-pair'
  | 'search';
