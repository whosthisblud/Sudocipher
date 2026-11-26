import type { SolveStep } from '../types/sudoku';
import type { PlaybackControls } from '../hooks/usePlayback';
import { cellName, formatCount } from '../utils/format';
import { Button, Panel } from './ui';

interface VisualizerProps {
  playback: PlaybackControls;
  strategyLabel: string;
  truncated: boolean;
  solved: boolean;
  onApply: () => void;
  onExit: () => void;
}

export function describeStep(step: SolveStep | null): string {
  if (!step) return 'Initial board';
  switch (step.kind) {
    case 'place':
      if (step.reason === 'guess') return `Try ${step.value} at ${cellName(step.index)}`;
      if (step.reason === 'naked-single') return `Naked single: ${step.value} at ${cellName(step.index)}`;
      return `Hidden single: ${step.value} at ${cellName(step.index)}`;
    case 'remove':
      return `Backtrack: undo ${step.value} at ${cellName(step.index)}`;
    case 'eliminate':
      return `Eliminate ${step.value} from ${cellName(step.index)}`;
    case 'contradiction':
      return `Dead end at ${cellName(step.index)}`;
    case 'restore':
      return `Backtrack to depth ${step.depth}`;
  }
}

const SPEED_MAX = 5000;
const toSlider = (speed: number) => Math.round((Math.log10(speed) / Math.log10(SPEED_MAX)) * 100);
const fromSlider = (v: number) => Math.max(1, Math.round(10 ** ((v / 100) * Math.log10(SPEED_MAX))));

const LEGEND: [string, string][] = [
  ['bg-sky-200 dark:bg-sky-800', 'Placement'],
  ['bg-rose-200 dark:bg-rose-900', 'Backtrack'],
  ['bg-amber-100 dark:bg-amber-900/60', 'Elimination'],
  ['bg-rose-300 dark:bg-rose-800', 'Dead end'],
];

export function Visualizer({ playback: pb, strategyLabel, truncated, solved, onApply, onExit }: VisualizerProps) {
  const depth = pb.step?.depth ?? 0;
  const done = pb.position >= pb.length;

  return (
    <Panel
      title="Visualizer"
      actions={
        <span className="text-xs text-slate-500 dark:text-slate-400">{strategyLabel}</span>
      }
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate font-mono text-sm text-slate-800 dark:text-slate-100" aria-live="polite" data-testid="step-description">
          {describeStep(pb.step)}
        </p>
        <span className="shrink-0 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400" data-testid="step-counter">
          {formatCount(pb.position)} / {formatCount(pb.length)}
        </span>
      </div>

      <label htmlFor="seek" className="sr-only">
        Step position
      </label>
      <input
        id="seek"
        type="range"
        min={0}
        max={pb.length}
        value={pb.position}
        onChange={(e) => pb.seek(Number(e.target.value))}
        className="mt-3 w-full accent-sky-600"
      />

      <div className="mt-1 flex items-center gap-2" aria-hidden="true">
        <span className="text-[0.68rem] uppercase tracking-wide text-slate-500">Depth</span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div className="h-full bg-sky-500 transition-[width] duration-75" style={{ width: `${(depth / 81) * 100}%` }} />
        </div>
        <span className="w-6 text-right font-mono text-xs tabular-nums text-slate-500">{depth}</span>
      </div>

      <div className="mt-3 grid grid-cols-5 gap-1.5">
        <Button onClick={pb.toStart} aria-label="Go to start" title="Start">
          |&lt;
        </Button>
        <Button onClick={pb.back} aria-label="Step back" title="Step back">
          &lt;
        </Button>
        <Button variant="primary" onClick={pb.toggle} aria-label={pb.playing ? 'Pause' : 'Play'}>
          {pb.playing ? 'Pause' : 'Play'}
        </Button>
        <Button onClick={pb.forward} aria-label="Step forward" title="Step forward">
          &gt;
        </Button>
        <Button onClick={pb.toEnd} aria-label="Go to end" title="End">
          &gt;|
        </Button>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <label htmlFor="speed" className="text-xs text-slate-600 dark:text-slate-300">
          Speed
        </label>
        <input
          id="speed"
          type="range"
          min={0}
          max={100}
          value={toSlider(pb.speed)}
          onChange={(e) => pb.setSpeed(fromSlider(Number(e.target.value)))}
          className="flex-1 accent-sky-600"
        />
        <span className="w-20 text-right font-mono text-xs tabular-nums text-slate-500">{formatCount(pb.speed)} /s</span>
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[0.7rem] text-slate-500 dark:text-slate-400">
        {LEGEND.map(([cls, label]) => (
          <li key={label} className="flex items-center gap-1.5">
            <span className={`h-3 w-3 rounded-sm ${cls}`} />
            {label}
          </li>
        ))}
      </ul>

      {truncated && (
        <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          The step log was capped. Playback shows the start of the search; the final solution is still available.
        </p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="primary" onClick={onApply} disabled={!solved}>
          {done ? 'Keep solution' : 'Skip to solution'}
        </Button>
        <Button onClick={onExit}>Exit</Button>
      </div>
    </Panel>
  );
}
