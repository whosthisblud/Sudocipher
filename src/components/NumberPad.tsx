interface NumberPadProps {
  disabled: boolean;
  counts: number[];
  onInput: (value: number) => void;
}

/** On-screen digit entry for touch devices. Shows how many of each digit remain. */
export function NumberPad({ disabled, counts, onInput }: NumberPadProps) {
  return (
    <div className="grid grid-cols-10 gap-1.5" aria-label="Number pad">
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
        const left = 9 - counts[d];
        return (
          <button
            key={d}
            type="button"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInput(d)}
            aria-label={`Enter ${d}`}
            className="flex flex-col items-center rounded-md border border-slate-300 bg-white py-1.5 font-mono text-lg font-semibold text-slate-800 transition hover:border-sky-400 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            {d}
            <span className={`text-[0.6rem] font-normal ${left < 0 ? 'text-rose-500' : 'text-slate-400'}`}>{left}</span>
          </button>
        );
      })}
      <button
        type="button"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onInput(0)}
        aria-label="Erase cell"
        className="rounded-md border border-slate-300 bg-white text-sm text-slate-600 transition hover:border-rose-400 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        Erase
      </button>
    </div>
  );
}
