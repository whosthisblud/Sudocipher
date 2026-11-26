import { memo } from 'react';
import type { SolveStep } from '../types/sudoku';
import { bit } from '../engine/candidates';

export type CellTone = 'given' | 'user' | 'solver' | 'guess' | 'naked-single' | 'hidden-single';

export interface SudokuCellProps {
  index: number;
  value: number;
  tone: CellTone;
  candidates: number;
  showCandidates: boolean;
  selected: boolean;
  peer: boolean;
  sameDigit: boolean;
  conflict: boolean;
  active: SolveStep['kind'] | null;
  eliminated: number;
  focusable: boolean;
  onSelect: (index: number) => void;
}

const TONE_TEXT: Record<CellTone, string> = {
  given: 'text-slate-900 font-semibold dark:text-slate-100',
  user: 'text-indigo-600 dark:text-indigo-300',
  solver: 'text-emerald-600 dark:text-emerald-400',
  guess: 'text-sky-700 dark:text-sky-300',
  'naked-single': 'text-emerald-700 dark:text-emerald-300',
  'hidden-single': 'text-violet-700 dark:text-violet-300',
};

const ACTIVE_BG: Record<SolveStep['kind'], string> = {
  place: 'bg-sky-200 dark:bg-sky-800',
  remove: 'bg-rose-200 dark:bg-rose-900',
  eliminate: 'bg-amber-100 dark:bg-amber-900/60',
  contradiction: 'bg-rose-300 dark:bg-rose-800',
  restore: 'bg-rose-100 dark:bg-rose-950',
};

function background(p: SudokuCellProps): string {
  if (p.active) return ACTIVE_BG[p.active];
  if (p.conflict) return 'bg-rose-50 dark:bg-rose-950/70';
  if (p.selected) return 'bg-sky-200 dark:bg-sky-800/80';
  if (p.sameDigit) return 'bg-sky-100 dark:bg-sky-900/50';
  if (p.peer) return 'bg-slate-100 dark:bg-slate-800';
  return 'bg-white dark:bg-slate-900';
}

function SudokuCellImpl(props: SudokuCellProps) {
  const { index, value, tone, candidates, showCandidates, conflict, eliminated, focusable, onSelect } = props;
  const row = Math.floor(index / 9);
  const col = index % 9;

  const borders = [
    col % 3 === 2 && col !== 8 ? 'border-r-2 border-r-slate-700 dark:border-r-slate-400' : col !== 8 ? 'border-r border-r-slate-300 dark:border-r-slate-700' : '',
    row % 3 === 2 && row !== 8 ? 'border-b-2 border-b-slate-700 dark:border-b-slate-400' : row !== 8 ? 'border-b border-b-slate-300 dark:border-b-slate-700' : '',
  ].join(' ');

  const label = `Row ${row + 1}, column ${col + 1}, ${value ? `value ${value}` : 'empty'}${
    tone === 'given' && value ? ', given' : ''
  }${conflict ? ', conflict' : ''}`;

  return (
    <div
      role="gridcell"
      aria-label={label}
      aria-selected={props.selected}
      aria-readonly={tone === 'given'}
      data-index={index}
      data-value={value || ''}
      data-conflict={conflict || undefined}
      data-tone={value ? tone : undefined}
      tabIndex={focusable ? 0 : -1}
      onMouseDown={(e) => {
        e.preventDefault();
        onSelect(index);
        (e.currentTarget as HTMLElement).focus();
      }}
      className={`relative flex aspect-square select-none items-center justify-center outline-none transition-colors duration-100 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500 ${borders} ${background(props)}`}
    >
      {value ? (
        <span
          className={`font-mono text-[clamp(1.05rem,5.2vw,1.8rem)] leading-none ${
            conflict ? 'text-rose-600 dark:text-rose-400' : TONE_TEXT[tone]
          }`}
        >
          {value}
        </span>
      ) : showCandidates && candidates ? (
        <span className="grid h-full w-full grid-cols-3 grid-rows-3 p-[6%]" aria-hidden="true">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
            <span
              key={d}
              className={`flex items-center justify-center font-mono text-[clamp(0.42rem,1.55vw,0.68rem)] leading-none ${
                d === eliminated ? 'text-amber-600 line-through dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {candidates & bit(d) || d === eliminated ? d : ''}
            </span>
          ))}
        </span>
      ) : null}
    </div>
  );
}

export const SudokuCell = memo(SudokuCellImpl);
