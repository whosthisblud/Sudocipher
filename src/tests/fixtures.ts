import { parseBoard } from '../utils/format';
import { SAMPLE_PUZZLES } from '../utils/puzzles';
import type { Board } from '../types/sudoku';

export const sample = (id: string): Board => parseBoard(SAMPLE_PUZZLES.find((s) => s.id === id)!.puzzle)!;

export const CLASSIC_SOLUTION = parseBoard(
  '483921657967345821251876493548132976729564138136798245372689514814253769695417382',
)!;
