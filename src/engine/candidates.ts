import type { Board } from '../types/sudoku';

/** Bitmask with bits 0..8 set: digit d maps to bit (d - 1). */
export const ALL = 0x1ff;

export const rowOf = (i: number): number => Math.floor(i / 9);
export const colOf = (i: number): number => i % 9;
export const boxOf = (i: number): number => Math.floor(rowOf(i) / 3) * 3 + Math.floor(colOf(i) / 3);

export const bit = (digit: number): number => 1 << (digit - 1);

/** Unit index lists: 9 rows, 9 columns, 9 boxes. */
export const ROWS: number[][] = Array.from({ length: 9 }, (_, r) =>
  Array.from({ length: 9 }, (_, c) => r * 9 + c),
);
export const COLS: number[][] = Array.from({ length: 9 }, (_, c) =>
  Array.from({ length: 9 }, (_, r) => r * 9 + c),
);
export const BOXES: number[][] = Array.from({ length: 9 }, (_, b) => {
  const r0 = Math.floor(b / 3) * 3;
  const c0 = (b % 3) * 3;
  const cells: number[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) cells.push((r0 + r) * 9 + c0 + c);
  return cells;
});
export const UNITS: number[][] = [...ROWS, ...COLS, ...BOXES];

/** The three units each cell belongs to. */
export const CELL_UNITS: number[][][] = Array.from({ length: 81 }, (_, i) => [
  ROWS[rowOf(i)],
  COLS[colOf(i)],
  BOXES[boxOf(i)],
]);

/** The 20 peers of each cell (same row, column or box, excluding itself). */
export const PEERS: number[][] = Array.from({ length: 81 }, (_, i) => {
  const set = new Set<number>();
  for (const unit of CELL_UNITS[i]) for (const j of unit) if (j !== i) set.add(j);
  return [...set].sort((a, b) => a - b);
});

const POPCOUNT = new Uint8Array(512);
for (let m = 1; m < 512; m++) POPCOUNT[m] = POPCOUNT[m >> 1] + (m & 1);

export const popcount = (mask: number): number => POPCOUNT[mask & ALL];

/** Digits contained in a mask, ascending. */
export function digitsOf(mask: number): number[] {
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) if (mask & bit(d)) out.push(d);
  return out;
}

/** Lowest digit in a mask (mask must be non-zero). */
export function firstDigit(mask: number): number {
  return 32 - Math.clz32(mask & -mask);
}

/** Candidate mask for a single empty cell based on its filled peers. */
export function candidateMask(board: Board, index: number): number {
  if (board[index] !== 0) return 0;
  let used = 0;
  for (const p of PEERS[index]) if (board[p]) used |= bit(board[p]);
  return ALL & ~used;
}

/** Candidate masks for every cell. Filled cells get 0. */
export function computeCandidates(board: Board): number[] {
  return board.map((_, i) => candidateMask(board, i));
}
