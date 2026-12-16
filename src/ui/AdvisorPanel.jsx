import React, { useMemo } from 'react';
import { analyzeUpgrades } from '../model/bottleneck.js';
import coefficients from '../../data/coefficients.json';

/**
 * Displays ranked single-change upgrade recommendations produced via evaluate().
 */
export default function AdvisorPanel({ chip, workload, options }) {
  const analysis = useMemo(
    () => analyzeUpgrades(chip, workload, options),
    [chip, workload, options]
  );

  const { bestUpgrade, upgrades } = analysis;
  const cacheReductionPct = Math.round(
    (1 - coefficients.bottleneck.cacheDoublingBytesFactor) * 100
  );

  return (
    <section
      aria-label="Upgrade advisor simplified estimates"
      className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-white">
            What Helps Most?{' '}
            <span className="text-xs font-normal text-slate-400">
              (Upgrade advisor)
            </span>
          </h2>
          <p className="text-xs text-slate-400">
            Tests one 2x hardware change at a time using{' '}
            <code className="text-slate-300">evaluate()</code>.
          </p>
        </div>
        <span className="rounded-full border border-sky-500/40 bg-sky-500/10 px-2.5 py-0.5 text-xs font-medium text-sky-200">
          Simplified Estimate
        </span>
      </div>

      {/* Headline + one plain-English sentence on why */}
      <div className="rounded-xl border border-sky-500/30 bg-sky-950/20 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs uppercase tracking-wide text-sky-300">
            Best upgrade (Simplified Estimate)
          </span>
          <span className="font-mono text-xs text-sky-200">
            {bestUpgrade.speedup.toFixed(2)}x faster
          </span>
        </div>
        <div className="mt-1 text-lg font-bold text-white">
          Best upgrade: {bestUpgrade.label}{' '}
          <span className="text-xs font-normal text-slate-300">
            ({bestUpgrade.jargon})
          </span>
        </div>
        <p className="mt-1.5 text-xs text-slate-200">{bestUpgrade.reason}</p>
      </div>

      {/* Ranked list */}
      <ol className="space-y-2">
        {upgrades.map((item, idx) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-sm"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-800 text-xs font-semibold text-slate-300">
                {idx + 1}
              </span>
              <div>
                <span className="font-medium text-slate-100">
                  {item.label}:{' '}
                  <span className="text-sky-300">
                    {item.speedup.toFixed(1)}x faster
                  </span>
                </span>
                <div className="text-[11px] text-slate-400">
                  {item.jargon} · exact ratio {item.speedup.toFixed(2)}x · simplified estimate
                </div>
              </div>
            </div>
            <span className="rounded bg-slate-800/90 px-2 py-0.5 font-mono text-xs text-slate-200">
              {item.speedup.toFixed(2)}x
            </span>
          </li>
        ))}
      </ol>

      <p className="text-xs text-slate-400">
        Note: Doubling cache assumes an illustrative {cacheReductionPct}% reduction in
        memory traffic (from <code className="text-slate-300">coefficients.json</code>).
      </p>
    </section>
  );
}
