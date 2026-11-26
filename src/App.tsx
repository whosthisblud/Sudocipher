import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Board, Difficulty, DifficultyReport, SolveResult, SolveStep, Strategy, UniquenessResult } from './types/sudoku';
import { SudokuGrid } from './components/SudokuGrid';
import type { CellTone } from './components/SudokuCell';
import { Controls } from './components/Controls';
import { Statistics } from './components/Statistics';
import { Visualizer } from './components/Visualizer';
import { NumberPad } from './components/NumberPad';
import { computeCandidates, popcount } from './engine/candidates';
import { conflictSet, countClues, isSolved } from './engine/validator';
import { STRATEGIES } from './engine/solver';
import { useSolverWorker } from './hooks/useSolverWorker';
import { usePlayback } from './hooks/usePlayback';
import { usePersistentBoard, type StoredBoard } from './hooks/usePersistentBoard';
import { formatCount, formatMs, parseBoard, serializeBoard } from './utils/format';
import { SAMPLE_PUZZLES } from './utils/puzzles';

type Tone = 'info' | 'success' | 'error';
interface Message {
  tone: Tone;
  text: string;
}

interface Session {
  board: Board;
  result: SolveResult;
}

const EMPTY_STEPS: SolveStep[] = [];
const EMPTY_BOARD: Board = new Array(81).fill(0);

const fromPuzzle = (puzzle: Board): StoredBoard => ({
  values: puzzle.slice(),
  givens: puzzle.map((v) => v !== 0),
  solverFilled: new Array(81).fill(false),
});

const MESSAGE_STYLE: Record<Tone, string> = {
  info: 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  error: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200',
};

export default function App() {
  const [board, setBoard] = usePersistentBoard(() => fromPuzzle(parseBoard(SAMPLE_PUZZLES[0].puzzle)!));
  const [selected, setSelected] = useState<number | null>(null);
  const [strategy, setStrategy] = useState<Strategy>('constraint-propagation');
  const [showCandidates, setShowCandidates] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [result, setResult] = useState<SolveResult | null>(null);
  const [uniqueness, setUniqueness] = useState<UniquenessResult | null>(null);
  const [report, setReport] = useState<DifficultyReport | null>(null);
  const [session, setSession] = useState<Session | null>(null);

  const worker = useSolverWorker();
  const playback = usePlayback(session?.board ?? EMPTY_BOARD, session?.result.steps ?? EMPTY_STEPS);

  const { values, givens, solverFilled } = board;
  const conflicts = useMemo(() => conflictSet(values), [values]);
  const clues = useMemo(() => givens.filter(Boolean).length, [givens]);
  const filled = useMemo(() => countClues(values), [values]);
  const digitCounts = useMemo(() => {
    const counts = new Array(10).fill(0);
    for (const v of values) counts[v]++;
    return counts;
  }, [values]);

  const updateBoard = useCallback(
    (next: StoredBoard) => {
      setBoard(next);
      setUniqueness(null);
      setReport(null);
    },
    [setBoard],
  );

  const run = useCallback(
    async <T,>(label: string, task: () => Promise<T>): Promise<T | null> => {
      setBusy(label);
      setMessage({ tone: 'info', text: `${label}...` });
      try {
        return await task();
      } catch (err) {
        const text = err instanceof Error ? err.message : String(err);
        setMessage(text === 'cancelled' ? { tone: 'info', text: 'Cancelled.' } : { tone: 'error', text });
        return null;
      } finally {
        setBusy(null);
      }
    },
    [],
  );

  // Completion check for manual play.
  useEffect(() => {
    if (!session && isSolved(values) && solverFilled.every((s) => !s)) {
      setMessage({ tone: 'success', text: 'Puzzle complete. Every row, column and box checks out.' });
    }
  }, [values, solverFilled, session]);

  const input = useCallback(
    (index: number, value: number) => {
      if (session || givens[index]) return;
      if (values[index] === value) return;
      const nextValues = values.slice();
      nextValues[index] = value;
      const nextSolver = solverFilled.slice();
      nextSolver[index] = false;
      updateBoard({ values: nextValues, givens, solverFilled: nextSolver });
      setMessage(null);
    },
    [session, givens, values, solverFilled, updateBoard],
  );

  const strategyLabel = (s: Strategy) => STRATEGIES.find((x) => x.id === s)!.label;

  const describeFailure = (r: SolveResult): Message => {
    switch (r.status) {
      case 'invalid':
        return { tone: 'error', text: 'The board has conflicting digits. Fix the highlighted cells first.' };
      case 'unsolvable':
        return { tone: 'error', text: `No solution exists. Searched ${formatCount(r.stats.nodes)} nodes in ${formatMs(r.stats.timeMs)}.` };
      case 'limit':
        return {
          tone: 'error',
          text: `Stopped after ${formatCount(r.stats.nodes)} nodes. Try a stronger strategy such as constraint propagation or DLX.`,
        };
      default:
        return { tone: 'success', text: 'Solved.' };
    }
  };

  const solveNow = async () => {
    if (conflicts.size) return setMessage(describeFailure({ status: 'invalid' } as SolveResult));
    const r = await run('Solving', () => worker.run({ type: 'solve', board: values, strategy }));
    if (!r) return;
    setResult(r);
    if (r.status !== 'solved' || !r.solution) return setMessage(describeFailure(r));
    setBoard({
      values: r.solution,
      givens,
      solverFilled: values.map((v) => v === 0),
    });
    setMessage({
      tone: 'success',
      text: `Solved with ${strategyLabel(strategy)} in ${formatMs(r.stats.timeMs)}: ${formatCount(r.stats.nodes)} nodes, ${formatCount(r.stats.backtracks)} backtracks.`,
    });
  };

  const visualize = async () => {
    if (conflicts.size) return setMessage(describeFailure({ status: 'invalid' } as SolveResult));
    const snapshot = values.slice();
    const r = await run('Recording search', () =>
      worker.run({ type: 'solve', board: snapshot, strategy, options: { recordSteps: true } }),
    );
    if (!r) return;
    setResult(r);
    if (!r.steps?.length) return setMessage(describeFailure(r));
    if (r.tracksCandidates) setShowCandidates(true);
    setSelected(null);
    setSession({ board: snapshot, result: r });
    setMessage(
      r.status === 'solved'
        ? { tone: 'info', text: `Recorded ${formatCount(r.steps.length)} steps.` }
        : describeFailure(r),
    );
  };

  const applySession = () => {
    if (!session?.result.solution) return;
    setBoard({
      values: session.result.solution,
      givens,
      solverFilled: session.board.map((v) => v === 0),
    });
    setSession(null);
    setMessage({ tone: 'success', text: 'Solution applied.' });
  };

  const validate = async () => {
    if (conflicts.size) {
      setUniqueness({ status: 'invalid', count: 0 });
      return setMessage({ tone: 'error', text: `${conflicts.size} cells conflict with a peer.` });
    }
    const u = await run('Checking solutions', () => worker.run({ type: 'uniqueness', board: values }));
    if (!u) return;
    setUniqueness(u);
    const text = {
      unique: 'Valid. The board has exactly one solution.',
      multiple: 'Valid so far, but the puzzle has more than one solution.',
      none: 'No conflicts yet, but the board cannot be completed.',
      invalid: 'The board has conflicts.',
    }[u.status];
    setMessage({ tone: u.status === 'unique' ? 'success' : 'error', text });
  };

  const rate = async () => {
    if (conflicts.size) return setMessage({ tone: 'error', text: 'Resolve conflicts before rating.' });
    const puzzle = values.map((v, i) => (givens[i] ? v : 0));
    const base = puzzle.some(Boolean) ? puzzle : values;
    const out = await run('Rating', async () => {
      const u = await worker.run({ type: 'uniqueness', board: base });
      if (u.status !== 'unique') return { u, rep: null };
      return { u, rep: await worker.run({ type: 'classify', board: base }) };
    });
    if (!out) return;
    setUniqueness(out.u);
    if (!out.rep) {
      return setMessage({ tone: 'error', text: 'Difficulty is only defined for puzzles with a unique solution.' });
    }
    setReport(out.rep);
    setMessage({
      tone: 'info',
      text: `Rated ${out.rep.difficulty}: needs ${out.rep.hardestTechnique.replace('-', ' ')}, score ${out.rep.score}.`,
    });
  };

  const hint = async () => {
    if (conflicts.size) return setMessage({ tone: 'error', text: 'Resolve conflicts before asking for a hint.' });
    const empties = values.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
    if (!empties.length) return setMessage({ tone: 'info', text: 'The board is already full.' });
    const r = await run('Finding hint', () => worker.run({ type: 'solve', board: values, strategy: 'dlx' }));
    if (!r) return;
    if (!r.solution) return setMessage(describeFailure(r));
    const cands = computeCandidates(values);
    const target =
      selected !== null && values[selected] === 0
        ? selected
        : empties.reduce((best, i) => (popcount(cands[i]) < popcount(cands[best]) ? i : best), empties[0]);
    const nextValues = values.slice();
    nextValues[target] = r.solution[target];
    const nextSolver = solverFilled.slice();
    nextSolver[target] = true;
    updateBoard({ values: nextValues, givens, solverFilled: nextSolver });
    setSelected(target);
    setMessage({ tone: 'info', text: `Hint: R${Math.floor(target / 9) + 1}C${(target % 9) + 1} is ${r.solution[target]}.` });
  };

  const generate = async (difficulty: Difficulty) => {
    const g = await run(`Generating ${difficulty} puzzle`, () => worker.run({ type: 'generate', difficulty }));
    if (!g) return;
    updateBoard(fromPuzzle(g.puzzle));
    setReport(g.report);
    setUniqueness({ status: 'unique', count: 1 });
    setResult(null);
    setSelected(null);
    const note = g.report.difficulty !== difficulty ? ` (closest match to ${difficulty})` : '';
    setMessage({ tone: 'success', text: `Generated a ${g.report.difficulty} puzzle with ${g.report.clues} clues${note}.` });
  };

  const loadBoard = (b: Board, label: string) => {
    updateBoard(fromPuzzle(b));
    setResult(null);
    setSelected(null);
    setMessage({ tone: 'info', text: `Loaded ${label}.` });
  };

  const sample = (id: string) => {
    const s = SAMPLE_PUZZLES.find((x) => x.id === id);
    if (s) loadBoard(parseBoard(s.puzzle)!, `"${s.name}". ${s.note}`);
  };

  const importText = (text: string) => {
    const b = parseBoard(text);
    if (!b) {
      setMessage({ tone: 'error', text: 'Expected 81 cells using digits 1-9 and 0 or . for blanks.' });
      return false;
    }
    loadBoard(b, 'imported puzzle');
    return true;
  };

  const reset = () => {
    updateBoard({
      values: values.map((v, i) => (givens[i] ? v : 0)),
      givens,
      solverFilled: new Array(81).fill(false),
    });
    setResult(null);
    setMessage({ tone: 'info', text: 'Board reset to its givens.' });
  };

  const clear = () => {
    updateBoard({ values: new Array(81).fill(0), givens: new Array(81).fill(false), solverFilled: new Array(81).fill(false) });
    setResult(null);
    setSelected(null);
    setMessage({ tone: 'info', text: 'Board cleared. Enter a puzzle or generate one.' });
  };

  const lock = () => {
    updateBoard({ values, givens: values.map((v) => v !== 0), solverFilled: new Array(81).fill(false) });
    setMessage({ tone: 'info', text: `Locked ${filled} cells as givens.` });
  };

  const cancel = () => worker.cancel();

  // Grid content depends on whether a recorded run is being played back.
  const frame = session ? playback.frame : null;
  const gridValues = frame ? frame.values : values;
  const tones: CellTone[] = useMemo(() => {
    if (session && frame) {
      return frame.values.map((v, i) =>
        session.board[i] ? 'given' : v && frame.origins[i] !== 'none' ? frame.origins[i] : 'guess',
      ) as CellTone[];
    }
    return values.map((_, i) => (givens[i] ? 'given' : solverFilled[i] ? 'solver' : 'user'));
  }, [session, frame, values, givens, solverFilled]);

  const candidates = useMemo(() => {
    if (!showCandidates) return null;
    if (session && frame) {
      return session.result.tracksCandidates
        ? frame.candidates.map((m, i) => (frame.values[i] ? 0 : m))
        : computeCandidates(frame.values);
    }
    return computeCandidates(values);
  }, [showCandidates, session, frame, values]);

  const noConflicts = useMemo(() => new Set<number>(), []);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-6xl items-baseline justify-between gap-4 px-4 py-4">
          <div>
            <h1 className="text-lg font-bold tracking-tight sm:text-xl">Sudoku Solver</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Backtracking, MRV, forward checking, constraint propagation and dancing links, all running in your browser.
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[minmax(0,540px)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          <SudokuGrid
            values={gridValues}
            tones={tones}
            candidates={candidates}
            conflicts={session ? noConflicts : conflicts}
            selected={session ? null : selected}
            onSelect={session ? () => undefined : setSelected}
            onInput={input}
            activeStep={session ? playback.step : null}
            readOnly={session !== null || busy !== null}
          />
          {!session && (
            <NumberPad
              disabled={selected === null || busy !== null || givens[selected]}
              counts={digitCounts}
              onInput={(v) => selected !== null && input(selected, v)}
            />
          )}
          <div
            role="status"
            aria-live="polite"
            data-testid="message"
            className={`min-h-[2.75rem] rounded-lg border px-3 py-2.5 text-sm ${MESSAGE_STYLE[message?.tone ?? 'info']}`}
          >
            {message?.text ?? 'Select a cell and type a digit, or load a puzzle from the panel.'}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          {session ? (
            <Visualizer
              playback={playback}
              strategyLabel={strategyLabel(session.result.strategy)}
              truncated={!!session.result.stepsTruncated}
              solved={session.result.status === 'solved'}
              onApply={applySession}
              onExit={() => {
                setSession(null);
                setMessage(null);
              }}
            />
          ) : (
            <Controls
              strategy={strategy}
              onStrategy={setStrategy}
              busy={busy}
              locked={false}
              showCandidates={showCandidates}
              onToggleCandidates={() => setShowCandidates((s) => !s)}
              onSolve={solveNow}
              onVisualize={visualize}
              onCancel={cancel}
              onValidate={validate}
              onRate={rate}
              onHint={hint}
              onGenerate={generate}
              onSample={sample}
              onReset={reset}
              onClear={clear}
              onLock={lock}
              onImport={importText}
              exportText={serializeBoard(values)}
            />
          )}
          <Statistics result={result} uniqueness={uniqueness} report={report} clues={clues} filled={filled} />
        </div>
      </main>

      <footer className="mx-auto max-w-6xl px-4 pb-8 text-xs text-slate-500 dark:text-slate-400">
        Arrow keys move, 1-9 enter, Backspace or 0 erases, Esc deselects.
      </footer>
    </div>
  );
}
