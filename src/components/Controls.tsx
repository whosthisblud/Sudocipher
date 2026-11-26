import { useState } from 'react';
import type { Difficulty, Strategy } from '../types/sudoku';
import { STRATEGIES } from '../engine/solver';
import { DIFFICULTIES } from '../engine/difficulty';
import { SAMPLE_PUZZLES } from '../utils/puzzles';
import { Button, Panel, selectClass } from './ui';

export interface ControlsProps {
  strategy: Strategy;
  onStrategy: (s: Strategy) => void;
  busy: string | null;
  locked: boolean;
  showCandidates: boolean;
  onToggleCandidates: () => void;
  onSolve: () => void;
  onVisualize: () => void;
  onCancel: () => void;
  onValidate: () => void;
  onRate: () => void;
  onHint: () => void;
  onGenerate: (d: Difficulty) => void;
  onSample: (id: string) => void;
  onReset: () => void;
  onClear: () => void;
  onLock: () => void;
  onImport: (text: string) => boolean;
  exportText: string;
}

export function Controls(p: ControlsProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [importText, setImportText] = useState('');
  const [copied, setCopied] = useState(false);
  const disabled = p.busy !== null || p.locked;
  const strategyInfo = STRATEGIES.find((s) => s.id === p.strategy)!;

  return (
    <div className="flex flex-col gap-4">
      <Panel title="Solver">
        <label htmlFor="strategy" className="sr-only">
          Algorithm
        </label>
        <select
          id="strategy"
          className={selectClass}
          value={p.strategy}
          disabled={disabled}
          onChange={(e) => p.onStrategy(e.target.value as Strategy)}
        >
          {STRATEGIES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <p className="mt-2 min-h-[2.5rem] text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {strategyInfo.description}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button variant="primary" onClick={p.onSolve} disabled={disabled}>
            Solve
          </Button>
          <Button onClick={p.onVisualize} disabled={disabled}>
            Visualize
          </Button>
          <Button onClick={p.onHint} disabled={disabled}>
            Hint
          </Button>
          {p.busy ? (
            <Button variant="danger" onClick={p.onCancel}>
              Cancel
            </Button>
          ) : (
            <Button onClick={p.onValidate} disabled={disabled}>
              Validate
            </Button>
          )}
        </div>
      </Panel>

      <Panel title="Puzzle">
        <div className="flex gap-2">
          <label htmlFor="difficulty" className="sr-only">
            Difficulty
          </label>
          <select
            id="difficulty"
            className={selectClass}
            value={difficulty}
            disabled={disabled}
            onChange={(e) => setDifficulty(e.target.value as Difficulty)}
          >
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {d[0].toUpperCase() + d.slice(1)}
              </option>
            ))}
          </select>
          <Button variant="primary" className="shrink-0" onClick={() => p.onGenerate(difficulty)} disabled={disabled}>
            Generate
          </Button>
        </div>
        <label htmlFor="sample" className="sr-only">
          Load sample puzzle
        </label>
        <select
          id="sample"
          className={`${selectClass} mt-2`}
          value=""
          disabled={disabled}
          onChange={(e) => e.target.value && p.onSample(e.target.value)}
        >
          <option value="">Load a sample puzzle...</option>
          {SAMPLE_PUZZLES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Button onClick={p.onRate} disabled={disabled}>
            Rate difficulty
          </Button>
          <Button onClick={p.onLock} disabled={disabled} title="Treat every filled cell as a given">
            Lock givens
          </Button>
          <Button onClick={p.onReset} disabled={disabled} title="Remove everything except the givens">
            Reset
          </Button>
          <Button variant="danger" onClick={p.onClear} disabled={disabled}>
            Clear
          </Button>
        </div>
        <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-slate-300 accent-sky-600"
            checked={p.showCandidates}
            onChange={p.onToggleCandidates}
          />
          Show candidates
        </label>
      </Panel>

      <Panel title="Import / Export">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (p.onImport(importText)) setImportText('');
          }}
        >
          <label htmlFor="import" className="sr-only">
            Puzzle string
          </label>
          <input
            id="import"
            className={`${selectClass} font-mono text-xs`}
            placeholder="81 chars, 0 or . for blanks"
            value={importText}
            disabled={disabled}
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => setImportText(e.target.value)}
          />
          <Button type="submit" className="shrink-0" disabled={disabled || !importText.trim()}>
            Load
          </Button>
        </form>
        <div className="mt-2 flex items-center gap-2">
          <code
            className="min-w-0 flex-1 truncate rounded bg-slate-100 px-2 py-1.5 font-mono text-[0.7rem] text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            data-testid="export"
          >
            {p.exportText}
          </code>
          <Button
            variant="ghost"
            className="shrink-0"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(p.exportText);
                setCopied(true);
                setTimeout(() => setCopied(false), 1200);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
      </Panel>
    </div>
  );
}
