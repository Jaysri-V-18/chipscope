import React, { useEffect, useMemo, useState } from 'react';
import presets from '../../data/presets.json';
import coefficients from '../../data/coefficients.json';
import { explore } from '../model/explore.js';
import {
  describeDesignPlainEnglish,
  formatEstimatedCostBadge,
  getPlainWorkloadName,
} from './designText.js';
import AssumptionsPanel from './AssumptionsPanel.jsx';

/**
 * Default 10-second Home screen for non-technical judges.
 * Keeps technical jargon off the main view while strictly calling explore().
 */
export default function HomeScreen({ onOpenDetails, onStartDemo, demoPreset }) {
  const exploreCfg = coefficients.explore;
  const { defaultConstraints, constraintRanges } = exploreCfg;

  const [workloadId, setWorkloadId] = useState(presets.workloads[0].id);
  const [maxWatts, setMaxWatts] = useState(defaultConstraints.maxWatts);
  const [maxMm2, setMaxMm2] = useState(defaultConstraints.maxMm2);

  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [objective, setObjective] = useState('time');
  const [options, setOptions] = useState(() => ({
    ...coefficients.defaultOptions,
  }));
  const [showAssumptions, setShowAssumptions] = useState(false);

  useEffect(() => {
    if (!demoPreset) return;
    if (demoPreset.workloadId) setWorkloadId(demoPreset.workloadId);
    if (demoPreset.maxWatts != null) setMaxWatts(demoPreset.maxWatts);
    if (demoPreset.maxMm2 != null) setMaxMm2(demoPreset.maxMm2);
    if (demoPreset.objective) setObjective(demoPreset.objective);
  }, [demoPreset?.key]);

  const workload = useMemo(
    () => presets.workloads.find((w) => w.id === workloadId) ?? presets.workloads[0],
    [workloadId]
  );

  const result = useMemo(
    () => explore(workload, { maxWatts, maxMm2 }, objective, options),
    [workload, maxWatts, maxMm2, objective, options]
  );

  const { winner, baselineSpeedup, explanation } = result;
  const plainHeadline = describeDesignPlainEnglish(winner, exploreCfg.grid);

  const calcPct = winner ? Math.round(winner.computeShare * 100) : 0;
  const memPct = winner ? 100 - calcPct : 0;
  const computeBusyPct = winner ? Math.round(winner.computeBusy * 100) : 0;
  const memoryBusyPct = winner ? Math.round(winner.memoryBusy * 100) : 0;
  const isMemoryBound = winner?.bound === 'memory';
  const isIdealOverlap = options.overlapMode === 'ideal';

  return (
    <div className="space-y-6">
      {/* 1. Top: Three inputs only + More options toggle */}
      <section
        aria-label="Design inputs"
        className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg"
      >
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="home-workload"
              className="block text-sm font-semibold text-slate-100"
            >
              Workload
            </label>
            <select
              id="home-workload"
              value={workloadId}
              onChange={(e) => setWorkloadId(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white focus:border-sky-400 focus:outline-none"
            >
              {presets.workloads.map((w) => (
                <option key={w.id} value={w.id}>
                  {getPlainWorkloadName(w)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="home-power-limit"
                className="text-sm font-semibold text-slate-100"
              >
                Power limit
              </label>
              <span className="font-mono text-base font-semibold text-sky-300">
                {maxWatts} W
              </span>
            </div>
            <input
              id="home-power-limit"
              type="range"
              min={constraintRanges.maxWatts.min}
              max={constraintRanges.maxWatts.max}
              step={constraintRanges.maxWatts.step}
              value={maxWatts}
              onChange={(e) => setMaxWatts(Number(e.target.value))}
              className="mt-2 w-full accent-sky-400"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="home-size-limit"
                className="text-sm font-semibold text-slate-100"
              >
                Chip size limit
              </label>
              <span className="font-mono text-base font-semibold text-sky-300">
                {maxMm2} mm²
              </span>
            </div>
            <input
              id="home-size-limit"
              type="range"
              min={constraintRanges.maxMm2.min}
              max={constraintRanges.maxMm2.max}
              step={constraintRanges.maxMm2.step}
              value={maxMm2}
              onChange={(e) => setMaxMm2(Number(e.target.value))}
              className="mt-2 w-full accent-sky-400"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setShowMoreOptions((v) => !v)}
              className="text-xs font-medium text-sky-300 hover:text-sky-200 hover:underline"
            >
              {showMoreOptions ? 'Hide more options' : 'More options'}
            </button>
            {onStartDemo && (
              <button
                type="button"
                onClick={onStartDemo}
                className="rounded-lg border border-sky-400/60 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-100 transition hover:bg-sky-500/25"
              >
                Start demo
              </button>
            )}
          </div>
          <span className="text-xs text-slate-400">
            Currently optimizing for:{' '}
            <span className="text-slate-200">
              {objective === 'time'
                ? 'Fastest finish'
                : objective === 'energy'
                ? 'Lowest energy'
                : 'Lowest estimated cost'}
            </span>
          </span>
        </div>

        {showMoreOptions && (
          <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <label
                htmlFor="home-objective"
                className="block text-xs font-medium text-slate-300"
              >
                Goal (objective)
              </label>
              <select
                id="home-objective"
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
              >
                <option value="time">Fastest finish (time)</option>
                <option value="energy">Least energy used (energy)</option>
                <option value="cost">Lowest chip cost (cost)</option>
              </select>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <label htmlFor="home-eta">Real-world efficiency (eta)</label>
                <span className="font-mono text-sky-300">
                  {Math.round(options.eta * 100)}%
                </span>
              </div>
              <input
                id="home-eta"
                type="range"
                min={coefficients.ranges.eta.min}
                max={coefficients.ranges.eta.max}
                step={coefficients.ranges.eta.step}
                value={options.eta}
                onChange={(e) =>
                  setOptions((prev) => ({ ...prev, eta: Number(e.target.value) }))
                }
                className="w-full accent-sky-400"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="home-overlap"
                className="block text-xs font-medium text-slate-300"
              >
                Math &amp; memory overlap
              </label>
              <select
                id="home-overlap"
                value={options.overlapMode}
                onChange={(e) =>
                  setOptions((prev) => ({ ...prev, overlapMode: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
              >
                <option value="ideal">Overlap together (ideal)</option>
                <option value="none">Wait in turn (none)</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={options.useAmdahl}
                onChange={(e) =>
                  setOptions((prev) => ({ ...prev, useAmdahl: e.target.checked }))
                }
                className="h-4 w-4 accent-sky-400"
              />
              <span>Account for serial steps (Amdahl)</span>
            </label>
          </div>
        )}
      </section>

      {/* 2 & 3 & 4: Large Winner Card + Where the time goes bar & analogy */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Winner Card */}
        <section
          key={`${workloadId}-${winner?.id ?? 'none'}`}
          aria-label="Best virtual chip design"
          className="animate-winner-swap flex flex-col justify-between rounded-2xl border border-emerald-500/35 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 p-6 shadow-xl lg:col-span-7"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
                {getPlainWorkloadName(workload)}
              </span>
              <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-[11px] text-slate-300">
                Simplified estimate
              </span>
            </div>

            <h2 className="text-2xl font-bold leading-snug text-white sm:text-3xl">
              Best design: {plainHeadline}
            </h2>

            {winner && baselineSpeedup != null ? (
              <p className="text-lg font-semibold text-emerald-300">
                {baselineSpeedup.toFixed(1)} times faster than a typical laptop chip
              </p>
            ) : (
              <p className="text-base font-semibold text-rose-300">
                Try increasing the power or chip size sliders above.
              </p>
            )}

            <div className="space-y-1 pt-1">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Why
              </div>
              <p className="text-base leading-relaxed text-slate-200">
                {explanation}
              </p>
            </div>
          </div>

          {winner && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full border border-slate-700 bg-slate-950/80 px-3 py-1 font-mono text-xs text-slate-200">
                  {winner.totalWatts.toFixed(0)} W est.
                </span>
                <span className="rounded-full border border-slate-700 bg-slate-950/80 px-3 py-1 font-mono text-xs text-slate-200">
                  {winner.totalMm2.toFixed(0)} mm² est.
                </span>
                <span className="rounded-full border border-slate-700 bg-slate-950/80 px-3 py-1 font-mono text-xs text-slate-200">
                  {formatEstimatedCostBadge(winner.costUsd)}
                </span>
              </div>

              {onOpenDetails && (
                <button
                  type="button"
                  onClick={() => onOpenDetails('pareto')}
                  className="text-xs font-medium text-sky-300 hover:text-sky-200 hover:underline"
                >
                  See all trade-offs &amp; rejected designs →
                </button>
              )}
            </div>
          )}
        </section>

        {/* How busy each part is (ideal) OR Where the time goes (none) + One-line analogy */}
        <section
          aria-label={isIdealOverlap ? 'How busy each part is' : 'Where the time goes'}
          className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-lg lg:col-span-5"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-semibold text-white">
                {isIdealOverlap ? 'How busy each part is' : 'Where the time goes'}
              </h3>
              <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                Simplified estimate
              </span>
            </div>

            {winner ? (
              isIdealOverlap ? (
                <div className="space-y-3.5">
                  <div className="flex justify-end">
                    <span className="text-xs text-slate-400">
                      {isMemoryBound ? 'memory-bound' : 'compute-bound'}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-sm font-semibold text-slate-100">
                      <span>Calculating units busy {computeBusyPct}%</span>
                    </div>
                    <div className="h-4 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        style={{ width: `${computeBusyPct}%` }}
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-sm font-semibold text-slate-100">
                      <span>Memory busy {memoryBusyPct}%</span>
                    </div>
                    <div className="h-4 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        style={{ width: `${memoryBusyPct}%` }}
                        className="h-full rounded-full bg-purple-500 transition-all duration-300"
                      />
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-300">
                    {isMemoryBound
                      ? `Memory is the bottleneck: the calculating units wait for data about ${Math.max(
                          0,
                          100 - computeBusyPct
                        )}% of the time.`
                      : `Calculation is the bottleneck: memory waits for the calculating units about ${Math.max(
                          0,
                          100 - memoryBusyPct
                        )}% of the time.`}
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-base font-semibold text-slate-100">
                      Calculating {calcPct}% | Waiting for memory {memPct}%
                    </span>
                    <span className="text-xs text-slate-400">
                      {isMemoryBound ? 'memory-bound' : 'compute-bound'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    if compute and memory do not overlap
                  </p>

                  <div className="flex h-6 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      style={{ width: `${calcPct}%` }}
                      className="bg-emerald-500 transition-all duration-300"
                      title={`Calculating: ${calcPct}%`}
                    />
                    <div
                      style={{ width: `${memPct}%` }}
                      className="bg-purple-500 transition-all duration-300"
                      title={`Waiting for memory: ${memPct}%`}
                    />
                  </div>

                  <div className="flex justify-between text-xs text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" />
                      Calculating ({calcPct}%)
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block h-2.5 w-2.5 rounded-full bg-purple-500" />
                      Waiting for memory ({memPct}%)
                    </span>
                  </div>
                </>
              )
            ) : (
              <p className="text-sm text-slate-400">
                Adjust limits to see the time breakdown.
              </p>
            )}
          </div>

          <p className="mt-6 rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-sm leading-relaxed text-slate-200">
            A chef (the cores) can only cook as fast as the delivery truck (memory)
            brings ingredients.
          </p>
        </section>
      </div>

      {/* 5. Try another workload row of buttons */}
      <section
        aria-label="Try another workload"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 px-5 py-4"
      >
        <span className="text-sm font-semibold text-slate-200">
          Try another workload:
        </span>
        <div className="flex flex-wrap gap-2">
          {presets.workloads.map((w) => {
            const active = w.id === workloadId;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => setWorkloadId(w.id)}
                className={`rounded-xl border px-4 py-2 text-sm font-medium transition ${
                  active
                    ? 'border-sky-400 bg-sky-500/20 text-white shadow-sm'
                    : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500 hover:text-white'
                }`}
              >
                {getPlainWorkloadName(w)}
              </button>
            );
          })}
        </div>
      </section>

      {/* 6. Visible disclaimer + Show assumptions link */}
      <footer className="space-y-3 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <span>Simplified educational model. Values are illustrative.</span>
          <button
            type="button"
            onClick={() => setShowAssumptions((v) => !v)}
            className="font-medium text-sky-300 underline underline-offset-2 hover:text-sky-200"
          >
            {showAssumptions ? 'Hide assumptions' : 'Show assumptions'}
          </button>
        </div>

        {showAssumptions && <AssumptionsPanel />}
      </footer>
    </div>
  );
}
