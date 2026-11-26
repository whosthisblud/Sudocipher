import type { DifficultyReport, SolveResult, UniquenessResult } from '../types/sudoku';
import { STRATEGIES } from '../engine/solver';
import { formatCount, formatMs } from '../utils/format';
import { Panel } from './ui';

interface StatisticsProps {
  result: SolveResult | null;
  uniqueness: UniquenessResult | null;
  report: DifficultyReport | null;
  clues: number;
  filled: number;
}

const STATUS_LABEL: Record<SolveResult['status'], string> = {
  solved: 'Solved',
  unsolvable: 'No solution',
  invalid: 'Invalid board',
  limit: 'Search limit hit',
};

const UNIQUE_LABEL: Record<UniquenessResult['status'], string> = {
  unique: 'Unique solution',
  multiple: 'Multiple solutions',
  none: 'No solution',
  invalid: 'Has conflicts',
};

const TECHNIQUE_LABEL: Record<DifficultyReport['hardestTechnique'], string> = {
  'naked-single': 'Naked singles',
  'hidden-single': 'Hidden singles',
  'locked-candidates': 'Locked candidates',
  'naked-pair': 'Naked pairs',
  'hidden-pair': 'Hidden pairs',
  search: 'Trial and error',
};

function Stat({ label, value, testId }: { label: string; value: string; testId?: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
      <dt className="text-[0.68rem] uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}

export function Statistics({ result, uniqueness, report, clues, filled }: StatisticsProps) {
  const s = result?.stats;
  return (
    <Panel title="Statistics">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
        <Stat label="Clues" value={String(clues)} />
        <Stat label="Filled" value={`${filled} / 81`} />
        <Stat
          label="Solutions"
          value={uniqueness ? UNIQUE_LABEL[uniqueness.status] : '-'}
          testId="stat-uniqueness"
        />
        <Stat
          label="Difficulty"
          value={report ? report.difficulty[0].toUpperCase() + report.difficulty.slice(1) : '-'}
          testId="stat-difficulty"
        />
        <Stat label="Hardest step" value={report ? TECHNIQUE_LABEL[report.hardestTechnique] : '-'} />
        <Stat label="Score" value={report ? String(report.score) : '-'} />
      </dl>

      <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {result ? STRATEGIES.find((x) => x.id === result.strategy)?.label : 'No run yet'}
          </span>
          {result && (
            <span
              data-testid="solve-status"
              className={`text-xs font-semibold ${
                result.status === 'solved' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {STATUS_LABEL[result.status]}
            </span>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
          <Stat label="Time" value={s ? formatMs(s.timeMs) : '-'} testId="stat-time" />
          <Stat label="Nodes" value={s ? formatCount(s.nodes) : '-'} testId="stat-nodes" />
          <Stat label="Backtracks" value={s ? formatCount(s.backtracks) : '-'} testId="stat-backtracks" />
          <Stat label="Eliminations" value={s ? formatCount(s.eliminations) : '-'} />
          <Stat label="Dead ends" value={s ? formatCount(s.contradictions) : '-'} />
          <Stat label="Max depth" value={s ? String(s.maxDepth) : '-'} />
        </dl>
      </div>
    </Panel>
  );
}
