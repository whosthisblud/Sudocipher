import { useEffect, useState } from 'react';
import { isWellFormed } from '../engine/validator';
import { emptyBoard } from '../utils/format';

const KEY = 'sudoku-solver:board:v1';

export interface StoredBoard {
  values: number[];
  givens: boolean[];
  solverFilled: boolean[];
}

const blank = (): StoredBoard => ({
  values: emptyBoard(),
  givens: new Array(81).fill(false),
  solverFilled: new Array(81).fill(false),
});

function load(fallback: () => StoredBoard): StoredBoard {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fallback();
    const data = JSON.parse(raw) as StoredBoard;
    if (
      isWellFormed(data.values) &&
      Array.isArray(data.givens) &&
      data.givens.length === 81 &&
      Array.isArray(data.solverFilled) &&
      data.solverFilled.length === 81
    ) {
      return data;
    }
  } catch {
    /* storage unavailable or corrupt */
  }
  return fallback();
}

/** Board state that survives reloads. Storage failures fall back to in-memory state. */
export function usePersistentBoard(initial: () => StoredBoard = blank) {
  const [state, setState] = useState<StoredBoard>(() => load(initial));
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }, [state]);
  return [state, setState] as const;
}
