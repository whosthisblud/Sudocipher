import type { Board, PlacementReason } from '../../types/sudoku';
import { ALL, CELL_UNITS, PEERS, digitsOf, firstDigit, popcount } from '../candidates';
import type { SearchContext } from '../context';

interface State {
  values: number[];
  cands: number[];
}

type Reason = PlacementReason | 'given';

const copy = (s: State): State => ({ values: s.values.slice(), cands: s.cands.slice() });

/**
 * Constraint propagation with search.
 *
 * Every assignment eliminates the digit from all peers. Each elimination runs
 * two rules until a fixed point:
 *   1. naked single:  a cell reduced to one candidate is assigned that digit.
 *   2. hidden single: a digit with only one possible place in a unit goes there.
 * When propagation stalls, branch on the cell with the fewest candidates (MRV)
 * and recurse on a copy of the state. A cell or unit running out of options is
 * a contradiction and causes an immediate backtrack.
 */
export function solveConstraintPropagation(input: Board, ctx: SearchContext): Board | null {
  let depth = 0;

  const assign = (s: State, i: number, d: number, reason: Reason): boolean => {
    if (s.values[i] === d) return true;
    if (s.values[i] !== 0 || !(s.cands[i] & (1 << (d - 1)))) {
      ctx.stats.contradictions++;
      if (ctx.recording) ctx.push({ kind: 'contradiction', index: i, depth });
      return false;
    }
    s.values[i] = d;
    if (reason !== 'given' && ctx.recording) {
      ctx.push({ kind: 'place', index: i, value: d, depth, reason });
    }
    for (const o of digitsOf(s.cands[i] & ~(1 << (d - 1)))) {
      if (!eliminate(s, i, o)) return false;
    }
    for (const p of PEERS[i]) {
      if (!eliminate(s, p, d)) return false;
    }
    return true;
  };

  const eliminate = (s: State, i: number, d: number): boolean => {
    const b = 1 << (d - 1);
    if (!(s.cands[i] & b)) return true;
    s.cands[i] &= ~b;
    ctx.stats.eliminations++;
    if (ctx.recording && s.values[i] === 0) ctx.push({ kind: 'eliminate', index: i, value: d, depth });

    const remaining = s.cands[i];
    if (remaining === 0) {
      ctx.stats.contradictions++;
      if (ctx.recording) ctx.push({ kind: 'contradiction', index: i, depth });
      return false;
    }
    if (s.values[i] === 0 && popcount(remaining) === 1) {
      if (!assign(s, i, firstDigit(remaining), 'naked-single')) return false;
    }

    for (const unit of CELL_UNITS[i]) {
      let place = -1;
      let count = 0;
      for (const j of unit) {
        if (s.cands[j] & b) {
          count++;
          place = j;
          if (count > 1) break;
        }
      }
      if (count === 0) {
        ctx.stats.contradictions++;
        if (ctx.recording) ctx.push({ kind: 'contradiction', index: i, depth });
        return false;
      }
      if (count === 1 && s.values[place] === 0) {
        if (!assign(s, place, d, 'hidden-single')) return false;
      }
    }
    return true;
  };

  const root: State = { values: new Array(81).fill(0), cands: new Array(81).fill(ALL) };
  for (let i = 0; i < 81; i++) {
    if (input[i] && !assign(root, i, input[i], 'given')) return null;
  }

  const search = (s: State, level: number): State | null => {
    let best = -1;
    let bestCount = 10;
    for (let i = 0; i < 81; i++) {
      if (s.values[i]) continue;
      const n = popcount(s.cands[i]);
      if (n < bestCount) {
        best = i;
        bestCount = n;
        if (n === 2) break;
      }
    }
    if (best === -1) return s;

    for (const d of digitsOf(s.cands[best])) {
      if (!ctx.enter(level + 1)) return null;
      depth = level + 1;
      const next = copy(s);
      if (assign(next, best, d, 'guess')) {
        const solved = search(next, level + 1);
        if (solved) return solved;
      }
      if (ctx.aborted) return null;
      ctx.stats.backtracks++;
      depth = level;
      if (ctx.recording) {
        ctx.push({ kind: 'restore', values: s.values.slice(), candidates: s.cands.slice(), depth: level });
      }
    }
    return null;
  };

  const solved = search(root, 0);
  return solved ? solved.values : null;
}
