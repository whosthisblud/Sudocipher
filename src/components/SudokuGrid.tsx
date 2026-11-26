import { useCallback, useRef, type KeyboardEvent } from 'react';
import type { SolveStep } from '../types/sudoku';
import { boxOf, colOf, rowOf } from '../engine/candidates';
import { SudokuCell, type CellTone } from './SudokuCell';

export interface SudokuGridProps {
  values: number[];
  tones: CellTone[];
  candidates: number[] | null;
  conflicts: Set<number>;
  selected: number | null;
  onSelect: (index: number | null) => void;
  onInput?: (index: number, value: number) => void;
  activeStep?: SolveStep | null;
  readOnly?: boolean;
}

export function SudokuGrid({
  values,
  tones,
  candidates,
  conflicts,
  selected,
  onSelect,
  onInput,
  activeStep,
  readOnly,
}: SudokuGridProps) {
  const ref = useRef<HTMLDivElement>(null);

  const focusCell = useCallback((i: number) => {
    ref.current?.querySelector<HTMLElement>(`[data-index="${i}"]`)?.focus();
  }, []);

  const move = (dr: number, dc: number) => {
    const from = selected ?? 0;
    const r = (rowOf(from) + dr + 9) % 9;
    const c = (colOf(from) + dc + 9) % 9;
    const next = r * 9 + c;
    onSelect(next);
    focusCell(next);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault();
        return move(-1, 0);
      case 'ArrowDown':
        e.preventDefault();
        return move(1, 0);
      case 'ArrowLeft':
        e.preventDefault();
        return move(0, -1);
      case 'ArrowRight':
        e.preventDefault();
        return move(0, 1);
      case 'Escape':
        onSelect(null);
        (document.activeElement as HTMLElement | null)?.blur();
        return;
    }
    if (readOnly || selected === null || !onInput) return;
    if (/^[1-9]$/.test(e.key)) {
      e.preventDefault();
      onInput(selected, Number(e.key));
    } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
      e.preventDefault();
      onInput(selected, 0);
    }
  };

  const sel = selected;
  const selValue = sel !== null ? values[sel] : 0;
  const activeIndex = activeStep && 'index' in activeStep ? activeStep.index : -1;

  return (
    <div
      ref={ref}
      role="grid"
      aria-label="Sudoku board"
      aria-readonly={readOnly}
      onKeyDown={onKeyDown}
      className="grid w-full grid-cols-9 overflow-hidden rounded-lg border-2 border-slate-800 bg-white shadow-sm dark:border-slate-300 dark:bg-slate-900"
    >
      {Array.from({ length: 9 }, (_, r) => (
        <div role="row" key={r} className="contents">
          {Array.from({ length: 9 }, (_, c) => {
            const i = r * 9 + c;
            const isPeer =
              sel !== null && i !== sel && (rowOf(i) === rowOf(sel) || colOf(i) === colOf(sel) || boxOf(i) === boxOf(sel));
            return (
              <SudokuCell
                key={i}
                index={i}
                value={values[i]}
                tone={tones[i]}
                candidates={candidates ? candidates[i] : 0}
                showCandidates={candidates !== null}
                selected={sel === i}
                peer={isPeer}
                sameDigit={selValue !== 0 && i !== sel && values[i] === selValue}
                conflict={conflicts.has(i)}
                active={activeIndex === i && activeStep ? activeStep.kind : null}
                eliminated={activeIndex === i && activeStep?.kind === 'eliminate' ? activeStep.value : 0}
                focusable={sel === null ? i === 0 : sel === i}
                onSelect={onSelect}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
