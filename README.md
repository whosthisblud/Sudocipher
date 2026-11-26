# Sudoku Solver

A modern, browser-based Sudoku solving and visualization application built with React and TypeScript. Designed to explore algorithmic problem-solving, constraint satisfaction, and search optimization through an interactive interface.

## Overview

Sudoku Solver is a client-side application that allows users to solve Sudoku puzzles, visualize the solving process, validate puzzle configurations, and experiment with different solving strategies.

The project focuses on implementing the underlying algorithms from scratch rather than relying on external solving libraries or APIs.

## Features

### Puzzle Interface

- Interactive 9×9 Sudoku grid
- Manual number entry and editing (keyboard and on-screen number pad)
- Cell selection and highlighting
- Row, column, and 3×3 subgrid highlighting
- Conflict and invalid-entry detection
- Puzzle reset and clear functionality
- Import and export of 81-character puzzle strings
- Board state persisted across reloads

### Solving Engine

- Backtracking algorithm
- Constraint propagation
- Minimum Remaining Values (MRV) heuristic
- Forward checking
- Candidate elimination
- Solution validation
- Searches run in a Web Worker, so long runs never block the UI and can be cancelled

### Visualization

- Step-by-step solving mode
- Real-time cell updates
- Backtracking visualization
- Candidate elimination tracking
- Solving time measurement
- Backtracking attempt counter

### Advanced Features

- Sudoku puzzle generation
- Difficulty classification
- Multiple solution detection
- Unsolvable puzzle detection
- Unique solution verification

## Tech Stack

| Technology   | Purpose                                     |
| ------------ | ------------------------------------------- |
| React        | UI development                              |
| TypeScript   | Application logic and type safety           |
| Vite         | Development environment and build tooling   |
| Tailwind CSS | Styling and responsive design               |
| Vitest       | Unit testing                                |
| Playwright   | Browser-level testing                       |

## Algorithms

The application explores multiple algorithmic approaches to Sudoku solving.

| Algorithm              | Description                                                |
| ---------------------- | ---------------------------------------------------------- |
| Backtracking           | Recursively explores possible solutions                    |
| MRV Heuristic          | Selects the cell with the fewest valid candidates          |
| Constraint Propagation | Reduces the search space through logical deductions        |
| Forward Checking       | Detects contradictions before deeper recursion             |
| Dancing Links (DLX)    | Advanced exact-cover implementation (Knuth's Algorithm X)  |

### Strategies in the app

| Strategy               | How it searches                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------ |
| Backtracking           | Fills cells in reading order, tries digits 1-9, undoes on failure                                |
| Backtracking + MRV     | Branches on the empty cell with the fewest legal digits                                          |
| MRV + Forward Checking | Rejects a digit immediately if any empty peer is left with no legal digit                        |
| Constraint Propagation | Naked and hidden singles to a fixed point after every assignment, MRV branching on stalls        |
| Dancing Links          | Exact cover over 324 constraint columns and 729 candidate rows, smallest column first            |

Candidate sets are stored as 9-bit masks, so legality checks and candidate counts are constant-time bit operations.

### Difficulty classification

Puzzles are graded by the hardest human technique a logical solver needs, always applying the easiest technique that makes progress:

| Difficulty | Hardest technique required                         |
| ---------- | -------------------------------------------------- |
| Easy       | Naked singles                                      |
| Medium     | Hidden singles                                     |
| Hard       | Locked candidates, naked pairs, hidden pairs       |
| Expert     | None of the above suffice, trial and error needed  |

### Puzzle generation

1. Build a random completed grid with randomized MRV backtracking.
2. Remove clues in 180-degree symmetric pairs, in random order.
3. Keep a removal only if the puzzle still has exactly one solution (checked with DLX, stopping at two solutions) and does not grade harder than the target.
4. Repeat with fresh grids until the target difficulty is reached, falling back to the closest match.

## Architecture

The project follows a modular client-side architecture. The engine has no React dependency and is fully unit tested on its own.

```
src/
├── components/
│   ├── SudokuGrid.tsx        # grid, keyboard navigation, highlighting
│   ├── SudokuCell.tsx        # single cell, candidates, visual states
│   ├── Controls.tsx          # solver, puzzle and import/export panels
│   ├── Statistics.tsx        # run statistics and puzzle analysis
│   ├── Visualizer.tsx        # step playback controls
│   ├── NumberPad.tsx         # on-screen digit entry
│   └── ui.tsx                # shared button and panel primitives
│
├── engine/
│   ├── solver.ts             # strategy dispatch, solution counting, uniqueness
│   ├── validator.ts          # conflicts, consistency, completeness
│   ├── generator.ts          # solved grid and puzzle generation
│   ├── difficulty.ts         # human-technique solver and grading
│   ├── candidates.ts         # units, peers, bitmask helpers
│   ├── context.ts            # stats, step log, node limit
│   └── algorithms/
│       ├── backtracking.ts           # naive, MRV, forward checking
│       ├── constraintPropagation.ts
│       └── dancingLinks.ts
│
├── hooks/
│   ├── useSolverWorker.ts    # promise API over the worker, cancellation
│   ├── usePlayback.ts        # animation loop for recorded searches
│   └── usePersistentBoard.ts
├── workers/                  # Web Worker entry and message protocol
├── types/
├── utils/                    # parsing, formatting, PRNG, playback, samples
├── tests/                    # Vitest unit tests
├── App.tsx
└── main.tsx
e2e/                          # Playwright browser tests
```

## Getting Started

### Prerequisites

- Node.js (LTS recommended)
- npm

### Installation

Clone the repository:

```bash
git clone https://github.com/whosthisblud/sudocipher.git
cd sudocipher
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local URL provided by Vite.

Build for production:

```bash
npm run build
npm run preview
```

### Controls

| Input                 | Action                 |
| --------------------- | ---------------------- |
| Click / tap           | Select a cell          |
| Arrow keys            | Move the selection     |
| 1-9                   | Enter a digit          |
| Backspace, Delete, 0  | Erase                  |
| Esc                   | Deselect               |

## Testing

Run unit tests:

```bash
npm run test
```

Run browser tests (builds the app and serves the production bundle):

```bash
npx playwright test
```

## Design Philosophy

- **Local-first:** All puzzle processing happens inside the browser.
- **No external APIs:** The application does not depend on third-party solving services.
- **Algorithm-focused:** Core solving algorithms are implemented from scratch.
- **Modular architecture:** UI components and solving logic remain independent.
- **Performance-conscious:** Search optimizations help reduce unnecessary computation.

## Roadmap

- [x] Interactive Sudoku grid
- [x] Input validation
- [x] Backtracking solver
- [x] MRV heuristic
- [x] Constraint propagation
- [x] Step-by-step visualization
- [x] Performance statistics
- [x] Sudoku generator
- [x] Difficulty classification
- [x] Multiple-solution detection
- [x] Dancing Links implementation
- [x] Unit and browser testing
- [x] Responsive UI and accessibility improvements

## Project Goals

This project aims to strengthen understanding of:

- Data structures and algorithms
- Recursion and backtracking
- Constraint satisfaction problems
- Search-space optimization
- TypeScript architecture
- Frontend engineering
- Algorithm visualization

## License

This project is licensed under the MIT License.
