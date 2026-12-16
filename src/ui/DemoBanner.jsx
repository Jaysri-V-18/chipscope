import React from 'react';

/**
 * Non-overlapping guided 3-minute walkthrough caption bar.
 * Placed in normal document flow above main content so it never obscures charts or controls.
 */
export default function DemoBanner({
  stepIndex,
  totalSteps,
  title,
  caption,
  actionLabel,
  onAction,
  onBack,
  onNext,
  onExit,
}) {
  return (
    <aside
      aria-label="Guided demo walkthrough"
      className="rounded-2xl border border-sky-400/50 bg-sky-950/40 p-4 shadow-lg"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-sky-400/40 bg-sky-500/20 px-2.5 py-0.5 text-xs font-semibold text-sky-200">
              Demo Step {stepIndex + 1} of {totalSteps}
            </span>
            <h2 className="text-sm font-bold text-white">{title}</h2>
          </div>
          <p className="max-w-3xl text-sm leading-relaxed text-slate-200">
            {caption}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="rounded-lg border border-emerald-400/60 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/30"
            >
              {actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onBack}
            disabled={stepIndex === 0}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Back
          </button>
          <button
            type="button"
            onClick={stepIndex === totalSteps - 1 ? onExit : onNext}
            className="rounded-lg border border-sky-400 bg-sky-500/25 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-500/35"
          >
            {stepIndex === totalSteps - 1 ? 'Finish' : 'Next'}
          </button>
          <button
            type="button"
            onClick={onExit}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 transition hover:border-slate-500 hover:text-white"
          >
            Exit
          </button>
        </div>
      </div>
    </aside>
  );
}
