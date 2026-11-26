import type { Board } from '../../types/sudoku';
import { ALL, PEERS, boxOf, colOf, firstDigit, popcount, rowOf } from '../candidates';
import type { SearchContext } from '../context';

export type BacktrackingVariant = 'naive' | 'mrv' | 'forward-checking';

const R = Array.from({ length: 81 }, (_, i) => rowOf(i));
const C = Array.from({ length: 81 }, (_, i) => colOf(i));
const B = Array.from({ length: 81 }, (_, i) => boxOf(i));

/**
 * Depth-first backtracking search over digit assignments.
 *
 * - naive: fill cells in reading order, try digits 1-9.
 * - mrv: always branch on the empty cell with the fewest legal digits.
 * - forward-checking: mrv, plus reject an assignment immediately if it leaves
 *   any empty peer without a legal digit.
 *
 * Expects a consistent board. Returns the solved board or null.
 */
export function solveBacktracking(
  input: Board,
  variant: BacktrackingVariant,
  ctx: SearchContext,
): Board | null {
  const g = input.slice();
  const rows = new Int32Array(9);
  const cols = new Int32Array(9);
  const boxes = new Int32Array(9);
  const empties: number[] = [];

  for (let i = 0; i < 81; i++) {
    const v = g[i];
    if (v) {
      const b = 1 << (v - 1);
      rows[R[i]] |= b;
      cols[C[i]] |= b;
      boxes[B[i]] |= b;
    } else {
      empties.push(i);
    }
  }

  const legal = (i: number): number => ALL & ~(rows[R[i]] | cols[C[i]] | boxes[B[i]]);

  const set = (i: number, v: number): void => {
    const b = 1 << (v - 1);
    g[i] = v;
    rows[R[i]] |= b;
    cols[C[i]] |= b;
    boxes[B[i]] |= b;
  };

  const unset = (i: number, v: number): void => {
    const b = ~(1 << (v - 1));
    g[i] = 0;
    rows[R[i]] &= b;
    cols[C[i]] &= b;
    boxes[B[i]] &= b;
  };

  /** Returns the index of an empty peer left with no legal digit, or -1. */
  const deadPeer = (i: number): number => {
    for (const p of PEERS[i]) if (g[p] === 0 && legal(p) === 0) return p;
    return -1;
  };

  /** Pick the next cell to branch on. Returns -1 when the grid is full. */
  const pick = (k: number): number => {
    if (variant === 'naive') return k < empties.length ? empties[k] : -1;
    let best = -1;
    let bestCount = 10;
    for (const i of empties) {
      if (g[i]) continue;
      const n = popcount(legal(i));
      if (n < bestCount) {
        best = i;
        bestCount = n;
        if (n <= 1) break;
      }
    }
    return best;
  };

  const search = (k: number, depth: number): boolean => {
    const i = pick(k);
    if (i === -1) return true;

    let mask = legal(i);
    if (mask === 0 && variant !== 'naive') ctx.stats.contradictions++;

    while (mask) {
      const v = firstDigit(mask);
      mask &= mask - 1;

      if (!ctx.enter(depth + 1)) return false;
      set(i, v);
      if (ctx.recording) ctx.push({ kind: 'place', index: i, value: v, depth: depth + 1, reason: 'guess' });

      if (variant === 'forward-checking') {
        const dead = deadPeer(i);
        if (dead !== -1) {
          ctx.stats.contradictions++;
          if (ctx.recording) ctx.push({ kind: 'contradiction', index: dead, depth: depth + 1 });
          unset(i, v);
          ctx.stats.backtracks++;
          if (ctx.recording) ctx.push({ kind: 'remove', index: i, value: v, depth: depth + 1 });
          continue;
        }
      }

      if (search(k + 1, depth + 1)) return true;
      if (ctx.aborted) return false;

      unset(i, v);
      ctx.stats.backtracks++;
      if (ctx.recording) ctx.push({ kind: 'remove', index: i, value: v, depth: depth + 1 });
    }
    return false;
  };

  return search(0, 0) ? g : null;
}
