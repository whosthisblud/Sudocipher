import type { Board, PlacementReason, SolveStep } from '../types/sudoku';
import { ALL, bit } from '../engine/candidates';

export type CellOrigin = 'none' | PlacementReason;

export interface Frame {
  values: number[];
  /** Candidate masks. Only meaningful when the strategy tracks candidates. */
  candidates: number[];
  origins: CellOrigin[];
}

const CHECKPOINT_EVERY = 512;

function cloneFrame(f: Frame): Frame {
  return { values: f.values.slice(), candidates: f.candidates.slice(), origins: f.origins.slice() };
}

export function applyStep(frame: Frame, step: SolveStep): void {
  switch (step.kind) {
    case 'place':
      frame.values[step.index] = step.value;
      frame.origins[step.index] = step.reason;
      break;
    case 'remove':
      frame.values[step.index] = 0;
      frame.origins[step.index] = 'none';
      break;
    case 'eliminate':
      frame.candidates[step.index] &= ~bit(step.value);
      break;
    case 'restore':
      for (let i = 0; i < 81; i++) {
        if (frame.values[i] !== step.values[i]) {
          frame.values[i] = step.values[i];
          if (!step.values[i]) frame.origins[i] = 'none';
        }
        frame.candidates[i] = step.candidates[i];
      }
      break;
    case 'contradiction':
      break;
  }
}

/**
 * Reconstructs the board at any step of a recorded solve. Keeps a snapshot
 * every few hundred steps so seeking backwards only replays a short tail.
 */
export class Playback {
  private readonly checkpoints: Frame[] = [];
  private cursor: Frame;
  private cursorIndex = 0;

  constructor(
    board: Board,
    private readonly steps: SolveStep[],
  ) {
    const initial: Frame = {
      values: board.slice(),
      candidates: board.map((v) => (v ? bit(v) : ALL)),
      origins: board.map(() => 'none'),
    };
    this.checkpoints.push(cloneFrame(initial));
    this.cursor = initial;
  }

  get length(): number {
    return this.steps.length;
  }

  stepAt(position: number): SolveStep | null {
    return position > 0 ? this.steps[position - 1] : null;
  }

  /** Board state after the first `position` steps have been applied. */
  frameAt(position: number): Frame {
    const target = Math.max(0, Math.min(position, this.steps.length));
    if (target < this.cursorIndex) {
      const k = Math.floor(target / CHECKPOINT_EVERY);
      this.cursor = cloneFrame(this.checkpoints[k]);
      this.cursorIndex = k * CHECKPOINT_EVERY;
    }
    while (this.cursorIndex < target) {
      applyStep(this.cursor, this.steps[this.cursorIndex]);
      this.cursorIndex++;
      if (
        this.cursorIndex % CHECKPOINT_EVERY === 0 &&
        this.checkpoints.length === this.cursorIndex / CHECKPOINT_EVERY
      ) {
        this.checkpoints.push(cloneFrame(this.cursor));
      }
    }
    return cloneFrame(this.cursor);
  }
}
