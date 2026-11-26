import type { Board } from '../../types/sudoku';
import { boxOf, colOf, rowOf } from '../candidates';
import type { SearchContext } from '../context';

/**
 * Knuth's Algorithm X with Dancing Links, applied to Sudoku as exact cover.
 *
 * 324 constraint columns:
 *   0-80    cell (r, c) is filled
 *   81-161  row r contains digit d
 *   162-242 column c contains digit d
 *   243-323 box b contains digit d
 * 729 candidate rows, one per (cell, digit). Each row covers exactly 4 columns.
 */

const COLUMNS = 324;
const ROOT = 0;

export interface DlxResult {
  count: number;
  solutions: Board[];
}

export class DancingLinks {
  private L: Int32Array;
  private R: Int32Array;
  private U: Int32Array;
  private D: Int32Array;
  private col: Int32Array;
  private rowOfNode: Int32Array;
  private size: Int32Array;
  /** First node of each candidate row (cell * 9 + digit - 1). */
  private rowHead: Int32Array;

  constructor() {
    const headers = COLUMNS + 1;
    const total = headers + 729 * 4;
    this.L = new Int32Array(total);
    this.R = new Int32Array(total);
    this.U = new Int32Array(total);
    this.D = new Int32Array(total);
    this.col = new Int32Array(total);
    this.rowOfNode = new Int32Array(total).fill(-1);
    this.size = new Int32Array(headers);
    this.rowHead = new Int32Array(729);

    for (let h = 0; h < headers; h++) {
      this.L[h] = h - 1;
      this.R[h] = h + 1;
      this.U[h] = h;
      this.D[h] = h;
      this.col[h] = h;
    }
    this.L[ROOT] = COLUMNS;
    this.R[COLUMNS] = ROOT;

    let n = headers;
    for (let cell = 0; cell < 81; cell++) {
      const r = rowOf(cell);
      const c = colOf(cell);
      const b = boxOf(cell);
      for (let d = 0; d < 9; d++) {
        const id = cell * 9 + d;
        const cols = [1 + cell, 1 + 81 + r * 9 + d, 1 + 162 + c * 9 + d, 1 + 243 + b * 9 + d];
        const first = n;
        this.rowHead[id] = first;
        for (let k = 0; k < 4; k++) {
          const h = cols[k];
          this.col[n] = h;
          this.rowOfNode[n] = id;
          this.U[n] = this.U[h];
          this.D[n] = h;
          this.D[this.U[h]] = n;
          this.U[h] = n;
          this.size[h]++;
          this.L[n] = k === 0 ? n + 3 : n - 1;
          this.R[n] = k === 3 ? first : n + 1;
          n++;
        }
      }
    }
  }

  private cover(c: number): void {
    const { L, R, U, D, col, size } = this;
    R[L[c]] = R[c];
    L[R[c]] = L[c];
    for (let i = D[c]; i !== c; i = D[i]) {
      for (let j = R[i]; j !== i; j = R[j]) {
        D[U[j]] = D[j];
        U[D[j]] = U[j];
        size[col[j]]--;
      }
    }
  }

  private uncover(c: number): void {
    const { L, R, U, D, col, size } = this;
    for (let i = U[c]; i !== c; i = U[i]) {
      for (let j = L[i]; j !== i; j = L[j]) {
        size[col[j]]++;
        D[U[j]] = j;
        U[D[j]] = j;
      }
    }
    R[L[c]] = c;
    L[R[c]] = c;
  }

  /** Select a whole candidate row: cover all of its columns. */
  private selectRow(node: number): void {
    this.cover(this.col[node]);
    for (let j = this.R[node]; j !== node; j = this.R[j]) this.cover(this.col[j]);
  }

  private deselectRow(node: number): void {
    for (let j = this.L[node]; j !== node; j = this.L[j]) this.uncover(this.col[j]);
    this.uncover(this.col[node]);
  }

  /**
   * Search for up to `limit` solutions. The board must be consistent: givens
   * are applied by covering their rows before the search starts.
   */
  solve(board: Board, ctx: SearchContext, limit = 1): DlxResult {
    const chosen: number[] = [];
    const solutions: Board[] = [];
    const given: number[] = [];

    for (let i = 0; i < 81; i++) {
      if (!board[i]) continue;
      const node = this.rowHead[i * 9 + board[i] - 1];
      // A given whose columns are already covered means the board is inconsistent.
      if (this.isCovered(node)) {
        for (let k = given.length - 1; k >= 0; k--) this.deselectRow(given[k]);
        return { count: 0, solutions };
      }
      this.selectRow(node);
      given.push(node);
    }

    let count = 0;
    const search = (depth: number): boolean => {
      const { R, D, size } = this;
      if (R[ROOT] === ROOT) {
        count++;
        const out = board.slice();
        for (const node of chosen) {
          const id = this.rowOfNode[node];
          out[Math.floor(id / 9)] = (id % 9) + 1;
        }
        solutions.push(out);
        return count >= limit;
      }

      // Choose the column with the fewest remaining rows (the MRV analogue).
      let c = R[ROOT];
      let best = size[c];
      for (let j = R[c]; j !== ROOT; j = R[j]) {
        if (size[j] < best) {
          best = size[j];
          c = j;
          if (best <= 1) break;
        }
      }
      if (best === 0) {
        ctx.stats.contradictions++;
        return false;
      }

      this.cover(c);
      for (let r = D[c]; r !== c; r = D[r]) {
        if (!ctx.enter(depth + 1)) break;
        const id = this.rowOfNode[r];
        const cell = Math.floor(id / 9);
        const value = (id % 9) + 1;
        chosen.push(r);
        if (ctx.recording) ctx.push({ kind: 'place', index: cell, value, depth: depth + 1, reason: 'guess' });
        for (let j = this.R[r]; j !== r; j = this.R[j]) this.cover(this.col[j]);

        const done = search(depth + 1);

        for (let j = this.L[r]; j !== r; j = this.L[j]) this.uncover(this.col[j]);
        chosen.pop();
        if (done) {
          this.uncover(c);
          return true;
        }
        if (ctx.aborted) break;
        ctx.stats.backtracks++;
        if (ctx.recording) ctx.push({ kind: 'remove', index: cell, value, depth: depth + 1 });
      }
      this.uncover(c);
      return false;
    };

    search(0);
    for (let k = given.length - 1; k >= 0; k--) this.deselectRow(given[k]);
    return { count, solutions };
  }

  private isCovered(node: number): boolean {
    // A row is unavailable if any of its nodes has been unlinked from its column.
    let j = node;
    do {
      if (this.D[this.U[j]] !== j) return true;
      const h = this.col[j];
      if (this.R[this.L[h]] !== h) return true;
      j = this.R[j];
    } while (j !== node);
    return false;
  }
}

let shared: DancingLinks | null = null;

/** Reuses one matrix; every solve restores it to its initial state. */
export function solveDancingLinks(board: Board, ctx: SearchContext, limit = 1): DlxResult {
  shared ??= new DancingLinks();
  return shared.solve(board, ctx, limit);
}
