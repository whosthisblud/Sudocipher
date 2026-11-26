import type { Board, Conflict } from '../types/sudoku';
import { PEERS, UNITS } from './candidates';

export function isWellFormed(board: unknown): board is Board {
  return (
    Array.isArray(board) &&
    board.length === 81 &&
    board.every((v) => Number.isInteger(v) && v >= 0 && v <= 9)
  );
}

/** All cells whose value collides with a peer, with the peers they collide with. */
export function findConflicts(board: Board): Conflict[] {
  const conflicts: Conflict[] = [];
  for (let i = 0; i < 81; i++) {
    const v = board[i];
    if (!v) continue;
    const peers = PEERS[i].filter((p) => board[p] === v);
    if (peers.length) conflicts.push({ index: i, peers });
  }
  return conflicts;
}

export function conflictSet(board: Board): Set<number> {
  return new Set(findConflicts(board).map((c) => c.index));
}

/** True when no two filled cells in any unit share a digit. */
export function isConsistent(board: Board): boolean {
  for (const unit of UNITS) {
    let seen = 0;
    for (const i of unit) {
      const v = board[i];
      if (!v) continue;
      const b = 1 << v;
      if (seen & b) return false;
      seen |= b;
    }
  }
  return true;
}

export function isComplete(board: Board): boolean {
  return board.every((v) => v !== 0);
}

export function isSolved(board: Board): boolean {
  return isWellFormed(board) && isComplete(board) && isConsistent(board);
}

/** True when `solution` is a valid completed grid that agrees with every clue in `puzzle`. */
export function isSolutionOf(puzzle: Board, solution: Board): boolean {
  return isSolved(solution) && puzzle.every((v, i) => v === 0 || v === solution[i]);
}

export function countClues(board: Board): number {
  return board.reduce((n, v) => n + (v ? 1 : 0), 0);
}
