export interface SamplePuzzle {
  id: string;
  name: string;
  note: string;
  puzzle: string;
}

export const SAMPLE_PUZZLES: SamplePuzzle[] = [
  {
    id: 'classic',
    name: 'Classic',
    note: 'Solvable with singles alone.',
    puzzle: '003020600900305001001806400008102900700000008006708200002609500800203009005010300',
  },
  {
    id: 'minimal',
    name: '17 clues',
    note: 'Minimal clue count. Plain backtracking struggles badly.',
    puzzle: '4.....8.5.3..........7......2.....6.....8.4......1.......6.3.7.5..2.....1.4......',
  },
  {
    id: 'inkala',
    name: 'Inkala 2012',
    note: 'Widely published as one of the hardest puzzles for humans.',
    puzzle: '800000000003600000070090200050007000000045700000100030001000068008500010090000400',
  },
  {
    id: 'anti-brute-force',
    name: 'Anti brute force',
    note: 'Built so that reading-order backtracking needs millions of steps.',
    puzzle: '..............3.85..1.2.......5.7.....4...1...9.......5......73..2.1........4...9',
  },
  {
    id: 'multiple',
    name: 'Multiple solutions',
    note: 'Too few constraints: more than one valid completion.',
    puzzle: '...........98....1.3...7.2...7.5.........4.8.......6.....6.....5...3...4...1.....',
  },
  {
    id: 'unsolvable',
    name: 'Unsolvable',
    note: 'No direct conflicts, but the top-right cell has no legal digit.',
    puzzle: '12345678....................................9....................................',
  },
];
