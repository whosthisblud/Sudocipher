import type { Board, Difficulty, DifficultyReport, Technique } from '../types/sudoku';
import { ALL, BOXES, COLS, PEERS, ROWS, UNITS, bit, boxOf, colOf, firstDigit, popcount, rowOf } from './candidates';
import { countClues, isConsistent } from './validator';

const TECHNIQUE_RANK: Record<Technique, number> = {
  'naked-single': 0,
  'hidden-single': 1,
  'locked-candidates': 2,
  'naked-pair': 3,
  'hidden-pair': 4,
  search: 5,
};

const TECHNIQUE_WEIGHT: Record<Technique, number> = {
  'naked-single': 1,
  'hidden-single': 2,
  'locked-candidates': 6,
  'naked-pair': 8,
  'hidden-pair': 10,
  search: 40,
};

export const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'expert'];

export function difficultyRank(d: Difficulty): number {
  return DIFFICULTIES.indexOf(d);
}

export function techniqueToDifficulty(t: Technique): Difficulty {
  const rank = TECHNIQUE_RANK[t];
  if (rank === 0) return 'easy';
  if (rank === 1) return 'medium';
  if (rank <= 4) return 'hard';
  return 'expert';
}

interface Grid {
  v: number[];
  c: number[];
}

function place(g: Grid, i: number, d: number): void {
  g.v[i] = d;
  g.c[i] = 0;
  const b = ~bit(d);
  for (const p of PEERS[i]) g.c[p] &= b;
}

function nakedSingle(g: Grid): boolean {
  for (let i = 0; i < 81; i++) {
    if (!g.v[i] && popcount(g.c[i]) === 1) {
      place(g, i, firstDigit(g.c[i]));
      return true;
    }
  }
  return false;
}

function hiddenSingle(g: Grid): boolean {
  for (const unit of UNITS) {
    for (let d = 1; d <= 9; d++) {
      const b = bit(d);
      let where = -1;
      let n = 0;
      for (const i of unit) {
        if (g.v[i] === d) {
          n = -1;
          break;
        }
        if (g.c[i] & b) {
          n++;
          where = i;
        }
      }
      if (n === 1) {
        place(g, where, d);
        return true;
      }
    }
  }
  return false;
}

/** Pointing (box -> line) and claiming (line -> box) eliminations. */
function lockedCandidates(g: Grid): boolean {
  let changed = false;
  for (let bx = 0; bx < 9; bx++) {
    for (let d = 1; d <= 9; d++) {
      const b = bit(d);
      const cells = BOXES[bx].filter((i) => g.c[i] & b);
      if (cells.length < 2) continue;
      const r = rowOf(cells[0]);
      const c = colOf(cells[0]);
      const line = cells.every((i) => rowOf(i) === r)
        ? ROWS[r]
        : cells.every((i) => colOf(i) === c)
          ? COLS[c]
          : null;
      if (!line) continue;
      for (const i of line) {
        if (boxOf(i) !== bx && g.c[i] & b) {
          g.c[i] &= ~b;
          changed = true;
        }
      }
    }
  }
  if (changed) return true;

  for (const line of [...ROWS, ...COLS]) {
    for (let d = 1; d <= 9; d++) {
      const b = bit(d);
      const cells = line.filter((i) => g.c[i] & b);
      if (cells.length < 2) continue;
      const bx = boxOf(cells[0]);
      if (!cells.every((i) => boxOf(i) === bx)) continue;
      for (const i of BOXES[bx]) {
        if (!line.includes(i) && g.c[i] & b) {
          g.c[i] &= ~b;
          changed = true;
        }
      }
    }
  }
  return changed;
}

function nakedPair(g: Grid): boolean {
  let changed = false;
  for (const unit of UNITS) {
    const pairs = unit.filter((i) => !g.v[i] && popcount(g.c[i]) === 2);
    for (let a = 0; a < pairs.length; a++) {
      for (let b = a + 1; b < pairs.length; b++) {
        const mask = g.c[pairs[a]];
        if (g.c[pairs[b]] !== mask) continue;
        for (const i of unit) {
          if (i !== pairs[a] && i !== pairs[b] && g.c[i] & mask) {
            g.c[i] &= ~mask;
            changed = true;
          }
        }
      }
    }
  }
  return changed;
}

function hiddenPair(g: Grid): boolean {
  let changed = false;
  for (const unit of UNITS) {
    const places: number[][] = [];
    for (let d = 1; d <= 9; d++) places[d] = unit.filter((i) => g.c[i] & bit(d));
    for (let d1 = 1; d1 <= 9; d1++) {
      if (places[d1].length !== 2) continue;
      for (let d2 = d1 + 1; d2 <= 9; d2++) {
        if (places[d2].length !== 2) continue;
        const [x, y] = places[d1];
        if (places[d2][0] !== x || places[d2][1] !== y) continue;
        const keep = bit(d1) | bit(d2);
        for (const i of [x, y]) {
          if (g.c[i] & ~keep) {
            g.c[i] &= keep;
            changed = true;
          }
        }
      }
    }
  }
  return changed;
}

const TECHNIQUES: [Technique, (g: Grid) => boolean][] = [
  ['naked-single', nakedSingle],
  ['hidden-single', hiddenSingle],
  ['locked-candidates', lockedCandidates],
  ['naked-pair', nakedPair],
  ['hidden-pair', hiddenPair],
];

export interface LogicalResult {
  solved: boolean;
  board: Board;
  counts: Record<Technique, number>;
  hardest: Technique;
}

/**
 * Solve using human techniques only, always applying the easiest one that makes
 * progress. Stops when the grid is full or no technique applies.
 */
export function solveLogically(board: Board): LogicalResult {
  const g: Grid = { v: board.slice(), c: new Array(81).fill(0) };
  for (let i = 0; i < 81; i++) {
    if (g.v[i]) continue;
    let used = 0;
    for (const p of PEERS[i]) if (g.v[p]) used |= bit(g.v[p]);
    g.c[i] = ALL & ~used;
  }

  const counts: Record<Technique, number> = {
    'naked-single': 0,
    'hidden-single': 0,
    'locked-candidates': 0,
    'naked-pair': 0,
    'hidden-pair': 0,
    search: 0,
  };
  let hardest: Technique = 'naked-single';

  for (;;) {
    if (g.v.every((v) => v)) return { solved: true, board: g.v, counts, hardest };
    if (g.v.some((v, i) => !v && !g.c[i])) break;
    let progressed = false;
    for (const [name, apply] of TECHNIQUES) {
      if (apply(g)) {
        counts[name]++;
        if (TECHNIQUE_RANK[name] > TECHNIQUE_RANK[hardest]) hardest = name;
        progressed = true;
        break;
      }
    }
    if (!progressed) break;
  }
  counts.search = 1;
  return { solved: false, board: g.v, counts, hardest: 'search' };
}

/** Grade a puzzle by the hardest technique a human-style solver needs. */
export function classifyDifficulty(board: Board): DifficultyReport {
  const clues = countClues(board);
  if (!isConsistent(board)) {
    throw new Error('Cannot classify an inconsistent board');
  }
  const { counts, hardest } = solveLogically(board);
  let score = 0;
  for (const t of Object.keys(counts) as Technique[]) score += counts[t] * TECHNIQUE_WEIGHT[t];
  return {
    difficulty: techniqueToDifficulty(hardest),
    hardestTechnique: hardest,
    techniqueCounts: counts,
    clues,
    score,
  };
}
