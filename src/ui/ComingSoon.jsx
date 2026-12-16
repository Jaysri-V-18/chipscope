import React from 'react';

/**
 * Placeholder view for upcoming deep-dive tabs in the Details menu.
 */
export default function ComingSoon({ title, description, onBackHome }) {
  return (
    <section className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-si-border bg-si-surface p-8 text-center">
      <span className="inline-block rounded-full border border-si-accent si-tint-accent px-3 py-1 text-xs font-medium text-si-text">
        Coming soon
      </span>
      <h2 className="text-2xl font-bold text-si-text">{title}</h2>
      <p className="text-sm text-si-muted">{description}</p>
      <p className="text-xs text-si-muted">
        Simplified educational model. All values in ChipScope are illustrative.
      </p>
      {onBackHome && (
        <div className="pt-2">
          <button
            type="button"
            onClick={onBackHome}
            className="rounded-xl border border-si-border bg-si-bg px-4 py-2 text-sm font-medium text-si-text hover:border-si-accent"
          >
            Back to Home
          </button>
        </div>
      )}
    </section>
  );
}
