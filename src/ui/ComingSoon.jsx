import React from 'react';

/**
 * Placeholder view for upcoming deep-dive tabs in the Details menu.
 */
export default function ComingSoon({ title, description, onBackHome }) {
  return (
    <section className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center">
      <span className="inline-block rounded-full border border-sky-500/40 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-200">
        Coming soon
      </span>
      <h2 className="text-2xl font-bold text-white">{title}</h2>
      <p className="text-sm text-slate-300">{description}</p>
      <p className="text-xs text-slate-400">
        Simplified educational model. All values in ChipScope are illustrative.
      </p>
      {onBackHome && (
        <div className="pt-2">
          <button
            type="button"
            onClick={onBackHome}
            className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-sm font-medium text-slate-200 hover:border-sky-400 hover:text-white"
          >
            Back to Home
          </button>
        </div>
      )}
    </section>
  );
}
