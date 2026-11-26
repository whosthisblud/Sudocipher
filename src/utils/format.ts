import type { Board } from '../types/sudoku';

/** Parse an 81-character puzzle string. Digits 1-9 are clues; 0, '.', '_' or '-' are blanks. Whitespace and grid separators are ignored. */
export function parseBoard(text: string): Board | null {
  const chars = text.replace(/[\s|+]/g, '').split('');
  const cells = chars.filter((ch) => /[0-9._-]/.test(ch));
  if (cells.length !== 81 || cells.length !== chars.length) return null;
  return cells.map((ch) => (/[1-9]/.test(ch) ? Number(ch) : 0));
}

export function serializeBoard(board: Board, blank = '.'): string {
  return board.map((v) => (v ? String(v) : blank)).join('');
}

export function emptyBoard(): Board {
  return new Array(81).fill(0);
}

export function formatMs(ms: number): string {
  if (ms < 1) return `${(ms * 1000).toFixed(0)} µs`;
  if (ms < 1000) return `${ms.toFixed(ms < 10 ? 2 : 1)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function formatCount(n: number): string {
  return n.toLocaleString('en-US');
}

export const cellName = (i: number): string => `R${Math.floor(i / 9) + 1}C${(i % 9) + 1}`;
