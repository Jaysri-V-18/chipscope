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
  const isMemoryUpgrade = (id) => id === 'bandwidth' || id === 'cache';

  return (
    <section
      aria-label="Upgrade advisor simplified estimates"
      className="space-y-4 rounded-xl border border-si-border bg-si-surface p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-si-text">
            What Helps Most?{' '}
            <span className="text-xs font-normal text-si-muted">
              (Upgrade advisor)
            </span>
          </h2>
          <p className="text-xs text-si-muted">
            Tests one 2x hardware change at a time using{' '}
            <code className="text-si-text">evaluate()</code>.
          </p>
        </div>
        <span className="rounded-full border border-si-accent si-tint-accent px-2.5 py-0.5 text-xs font-medium text-si-text">
          Simplified Estimate
        </span>
      </div>

      {/* Headline + one plain-English sentence on why */}
      <div className="rounded-xl border-2 border-si-winner bg-si-bg p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-si-winner">
            <span
              className={`inline-block h-2.5 w-2.5 rounded-full ${
                isMemoryUpgrade(bestUpgrade.id) ? 'bg-si-memory' : 'bg-si-calculating'
              }`}
            />
            Best upgrade (Simplified Estimate)
          </span>
          <span className="font-mono text-xs font-semibold text-si-winner">
            {bestUpgrade.speedup.toFixed(2)}x faster
          </span>
        </div>
        <div className="mt-1 text-lg font-bold text-si-text">
          Best upgrade: {bestUpgrade.label}{' '}
          <span className="text-xs font-normal text-si-muted">
            ({bestUpgrade.jargon})
          </span>
        </div>
        <p className="mt-1.5 text-xs text-si-muted">{bestUpgrade.reason}</p>
      </div>

      {/* Ranked list */}
      <ol className="space-y-2">
        {upgrades.map((item, idx) => {
          const memorySide = isMemoryUpgrade(item.id);
          return (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-si-border bg-si-bg px-3.5 py-2.5 text-sm"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-si-surface-muted text-xs font-semibold text-si-text">
                  {idx + 1}
                </span>
                <div>
                  <span className="flex flex-wrap items-center gap-1.5 font-medium text-si-text">
                    <span
                      className={`inline-block h-2 w-2 rounded-full ${
                        memorySide ? 'bg-si-memory' : 'bg-si-calculating'
                      }`}
                    />
                    {item.label}:{' '}
                    <span className="font-semibold text-si-accent">
                      {item.speedup.toFixed(1)}x faster
                    </span>
                  </span>
                  <div className="text-[11px] text-si-muted">
                    {item.jargon} · exact ratio {item.speedup.toFixed(2)}x · simplified estimate
                  </div>
                </div>
              </div>
              <span
                className={`rounded border px-2 py-0.5 font-mono text-xs text-si-text ${
                  memorySide
                    ? 'border-si-memory si-tint-memory'
                    : 'border-si-calculating si-tint-calculating'
                }`}
              >
                {item.speedup.toFixed(2)}x
              </span>
            </li>
          );
        })}
      </ol>

      <p className="text-xs text-si-muted">
        Note: Doubling cache assumes an illustrative {cacheReductionPct}% reduction in
        memory traffic (from <code className="text-si-text">coefficients.json</code>).
      </p>
    </section>
  );
}
