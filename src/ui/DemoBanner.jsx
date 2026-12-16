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
      className="rounded-2xl border border-si-accent si-tint-accent p-4 shadow-lg"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-si-accent bg-si-surface px-2.5 py-0.5 text-xs font-semibold text-si-accent">
              Demo Step {stepIndex + 1} of {totalSteps}
            </span>
            <h2 className="text-sm font-bold text-si-text">{title}</h2>
          </div>
          <p className="max-w-3xl text-sm leading-relaxed text-si-text">
            {caption}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="rounded-lg border border-si-success si-tint-success px-3 py-1.5 text-xs font-semibold text-si-text transition hover:opacity-90"
            >
              {actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onBack}
            disabled={stepIndex === 0}
            className="rounded-lg border border-si-border bg-si-bg px-3 py-1.5 text-xs font-medium text-si-text transition hover:border-si-accent disabled:cursor-not-allowed disabled:opacity-40"
          >
            Back
          </button>
          <button
            type="button"
            onClick={stepIndex === totalSteps - 1 ? onExit : onNext}
            className="rounded-lg border border-si-accent bg-si-accent px-3.5 py-1.5 text-xs font-semibold text-si-accent-contrast transition hover:opacity-90"
          >
            {stepIndex === totalSteps - 1 ? 'Finish' : 'Next'}
          </button>
          <button
            type="button"
            onClick={onExit}
            className="rounded-lg border border-si-border bg-si-surface px-3 py-1.5 text-xs text-si-muted transition hover:border-si-accent hover:text-si-text"
          >
            Exit
          </button>
        </div>
      </div>
    </aside>
  );
}
