import React, { useEffect, useMemo, useState } from 'react';
import {
  Chart as ChartJS,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Scatter } from 'react-chartjs-2';
import presets from '../../data/presets.json';
import coefficients from '../../data/coefficients.json';
import { explore } from '../model/explore.js';

ChartJS.register(LinearScale, PointElement, LineElement, Tooltip, Legend);

function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  if (seconds < 0.001) return `${(seconds * 1e6).toFixed(1)} µs`;
  if (seconds < 1) return `${(seconds * 1000).toFixed(2)} ms`;
  return `${seconds.toFixed(3)} s`;
}

/**
 * Basic Design Space Explorer UI (polished home screen comes later).
 */
export default function Explorer({ demoPreset = null }) {
  const exploreCfg = coefficients.explore;
  const { defaultConstraints, constraintRanges } = exploreCfg;

  const [workloadId, setWorkloadId] = useState(presets.workloads[0].id);
  const [maxWatts, setMaxWatts] = useState(defaultConstraints.maxWatts);
  const [maxMm2, setMaxMm2] = useState(defaultConstraints.maxMm2);
  const [objective, setObjective] = useState('time');
  const [selectedDesignId, setSelectedDesignId] = useState(null);

  useEffect(() => {
    if (!demoPreset) return;
    if (demoPreset.workloadId) setWorkloadId(demoPreset.workloadId);
    if (demoPreset.maxWatts != null) setMaxWatts(demoPreset.maxWatts);
    if (demoPreset.maxMm2 != null) setMaxMm2(demoPreset.maxMm2);
    if (demoPreset.objective) setObjective(demoPreset.objective);
    setSelectedDesignId(null);
  }, [demoPreset?.key]);

  const workload = useMemo(
    () => presets.workloads.find((w) => w.id === workloadId) ?? presets.workloads[0],
    [workloadId]
  );

  const result = useMemo(
    () =>
      explore(
        workload,
        { maxWatts, maxMm2 },
        objective,
        coefficients.defaultOptions
      ),
    [workload, maxWatts, maxMm2, objective]
  );

  const inspectedDesign = useMemo(() => {
    if (selectedDesignId) {
      const match = result.feasible.find((d) => d.id === selectedDesignId);
      if (match) return match;
    }
    return result.winner ?? null;
  }, [selectedDesignId, result.feasible, result.winner]);

  const paretoChartData = useMemo(() => {
    // Sample up to 250 feasible points for background scatter so the chart stays crisp
    const step = Math.max(1, Math.floor(result.feasible.length / 250));
    const otherFeasible = result.feasible
      .filter((_, idx) => idx % step === 0)
      .map((d) => ({ x: d.timeSeconds * 1000, y: d.totalWatts, design: d }));

    const paretoPts = result.paretoFront.map((d) => ({
      x: d.timeSeconds * 1000,
      y: d.totalWatts,
      design: d,
    }));

    const datasets = [
      {
        label: 'Feasible designs (sample)',
        data: otherFeasible,
        showLine: false,
        backgroundColor: 'rgba(148, 163, 184, 0.35)',
        borderColor: 'rgba(148, 163, 184, 0.5)',
        pointRadius: 3,
      },
      {
        label: 'Best trade-offs (Pareto front)',
        data: paretoPts,
        showLine: true,
        backgroundColor: '#38bdf8',
        borderColor: '#38bdf8',
        borderWidth: 2,
        pointRadius: 6,
        pointHoverRadius: 8,
      },
    ];

    if (result.winner) {
      datasets.push({
        label: 'Winning chip',
        data: [
          {
            x: result.winner.timeSeconds * 1000,
            y: result.winner.totalWatts,
            design: result.winner,
          },
        ],
        showLine: false,
        backgroundColor: '#34d399',
        borderColor: '#34d399',
        pointRadius: 9,
        pointHoverRadius: 11,
      });
    }

    return { datasets };
  }, [result]);

  const paretoChartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      onClick(_event, elements, chart) {
        if (!elements || elements.length === 0) return;
        const { datasetIndex, index } = elements[0];
        const point = chart.data.datasets[datasetIndex]?.data?.[index];
        if (point?.design?.id) {
          setSelectedDesignId(point.design.id);
        }
      },
      plugins: {
        legend: {
          labels: { color: '#e2e8f0', boxWidth: 10, font: { size: 11 } },
        },
        tooltip: {
          callbacks: {
            label(ctx) {
              const d = ctx.raw?.design;
              if (!d) return ctx.dataset.label;
              return `${d.chip.cores}c @ ${d.chip.clockGHz} GHz, ${d.chip.bandwidthGBs} GB/s — ${d.totalWatts.toFixed(
                0
              )} W, ${formatDuration(d.timeSeconds)}`;
            },
          },
        },
      },
      scales: {
        x: {
          type: 'linear',
          min: 0,
          title: {
            display: true,
            text: 'Estimated time (ms) — lower is faster',
            color: '#cbd5e1',
            font: { size: 11 },
          },
          ticks: { color: '#94a3b8' },
          grid: { color: 'rgba(148, 163, 184, 0.12)' },
        },
        y: {
          type: 'linear',
          min: 0,
          title: {
            display: true,
            text: 'Estimated power (W) — lower is cooler',
            color: '#cbd5e1',
            font: { size: 11 },
          },
          ticks: { color: '#94a3b8' },
          grid: { color: 'rgba(148, 163, 184, 0.12)' },
        },
      },
    }),
    []
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 px-4 py-3 text-xs text-amber-100">
        <strong>Simplified Educational Search:</strong> Searches{' '}
        {(
          exploreCfg.grid.cores.length *
          exploreCfg.grid.clockGHz.length *
          exploreCfg.grid.bandwidthGBs.length *
          exploreCfg.grid.cacheKB.length
        ).toLocaleString()}{' '}
        illustrative virtual chips using <code className="text-amber-200">evaluate()</code>,{' '}
        <code className="text-amber-200">powerEstimate()</code>,{' '}
        <code className="text-amber-200">areaEstimate()</code>, and{' '}
        <code className="text-amber-200">packageCost()</code>. All outputs are simplified estimates.
      </div>

      {/* Controls */}
      <section className="grid grid-cols-1 gap-4 rounded-xl border border-slate-800 bg-slate-900/70 p-5 md:grid-cols-4">
        <div className="space-y-1.5">
          <label
            htmlFor="explore-workload"
            className="block text-xs font-medium text-slate-200"
          >
            Task to optimize for{' '}
            <span className="text-[11px] font-normal text-slate-400">(workload)</span>
          </label>
          <select
            id="explore-workload"
            value={workloadId}
            onChange={(e) => {
              setWorkloadId(e.target.value);
              setSelectedDesignId(null);
            }}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
          >
            {presets.workloads.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <label
              htmlFor="explore-max-watts"
              className="text-xs font-medium text-slate-200"
            >
              Power limit <span className="text-[11px] text-slate-400">(maxWatts)</span>
            </label>
            <span className="font-mono text-xs text-sky-300">{maxWatts} W</span>
          </div>
          <input
            id="explore-max-watts"
            type="range"
            min={constraintRanges.maxWatts.min}
            max={constraintRanges.maxWatts.max}
            step={constraintRanges.maxWatts.step}
            value={maxWatts}
            onChange={(e) => {
              setMaxWatts(Number(e.target.value));
              setSelectedDesignId(null);
            }}
            className="w-full accent-sky-400"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <label
              htmlFor="explore-max-mm2"
              className="text-xs font-medium text-slate-200"
            >
              Chip size limit <span className="text-[11px] text-slate-400">(maxMm2)</span>
            </label>
            <span className="font-mono text-xs text-sky-300">{maxMm2} mm²</span>
          </div>
          <input
            id="explore-max-mm2"
            type="range"
            min={constraintRanges.maxMm2.min}
            max={constraintRanges.maxMm2.max}
            step={constraintRanges.maxMm2.step}
            value={maxMm2}
            onChange={(e) => {
              setMaxMm2(Number(e.target.value));
              setSelectedDesignId(null);
            }}
            className="w-full accent-sky-400"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="explore-objective"
            className="block text-xs font-medium text-slate-200"
          >
            Best means lowest...{' '}
            <span className="text-[11px] font-normal text-slate-400">(objective)</span>
          </label>
          <select
            id="explore-objective"
            value={objective}
            onChange={(e) => {
              setObjective(e.target.value);
              setSelectedDesignId(null);
            }}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
          >
            <option value="time">Fastest finish (time)</option>
            <option value="energy">Least battery/electricity used (energy)</option>
            <option value="cost">Cheapest chip to build (cost)</option>
          </select>
        </div>
      </section>

      {/* Winner Summary */}
      <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-white">
            Winning Virtual Chip{' '}
            <span className="text-xs font-normal text-slate-400">
              ({result.feasible.length} feasible / {result.rejected.length} rejected)
            </span>
          </h2>
          <span className="rounded-full border border-sky-500/40 bg-sky-500/10 px-2.5 py-0.5 text-xs font-medium text-sky-200">
            Simplified Estimate
          </span>
        </div>

        {result.winner ? (
          <div className="space-y-3">
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="text-lg font-bold text-white">
                  {result.winner.chip.cores} cores · {result.winner.chip.clockGHz.toFixed(1)} GHz ·{' '}
                  {result.winner.chip.bandwidthGBs} GB/s · {result.winner.chip.cacheKB / 1024} MB cache
                </div>
                <span className="font-mono text-xs text-emerald-300">
                  {result.baselineSpeedup.toFixed(2)} times faster than a typical laptop chip
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-200">{result.explanation}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs">
                <div className="text-slate-400">Time (simplified estimate)</div>
                <div className="mt-1 font-mono text-base font-semibold text-white">
                  {formatDuration(result.winner.timeSeconds)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs">
                <div className="text-slate-400">Power (simplified estimate)</div>
                <div className="mt-1 font-mono text-base font-semibold text-white">
                  {result.winner.totalWatts.toFixed(1)} W
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs">
                <div className="text-slate-400">Chip area (simplified estimate)</div>
                <div className="mt-1 font-mono text-base font-semibold text-white">
                  {result.winner.totalMm2.toFixed(1)} mm²
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs">
                <div className="text-slate-400">Cost (illustrative estimate)</div>
                <div className="mt-1 font-mono text-base font-semibold text-white">
                  {Number.isFinite(result.winner.costUsd)
                    ? `$${result.winner.costUsd.toFixed(0)}`
                    : 'Not viable'}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-rose-300">{result.explanation}</p>
        )}

        {/* Robustness & Counterfactual lines */}
        <div className="space-y-2 border-t border-slate-800 pt-3 text-xs">
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-slate-200">
            <span className="font-semibold text-sky-300">Assumption check (robustness): </span>
            {result.robustness.summary}
          </div>
          {result.counterfactual && (
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-slate-200">
              <span className="font-semibold text-amber-300">What-if (counterfactual): </span>
              {result.counterfactual.summary}
            </div>
          )}
        </div>
      </section>

      {/* Pareto Chart + Selected Point Details */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Speed vs. Power Trade-off{' '}
                <span className="text-xs font-normal text-slate-400">
                  (Pareto front — click any dot to inspect)
                </span>
              </h3>
            </div>
            <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
              Simplified estimate
            </span>
          </div>
          <div className="h-72 w-full rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <Scatter data={paretoChartData} options={paretoChartOptions} />
          </div>
        </section>

        <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-5">
          <h3 className="text-sm font-semibold text-white">
            Inspected Design Details{' '}
            <span className="text-xs font-normal text-slate-400">
              (Simplified estimate)
            </span>
          </h3>
          {inspectedDesign ? (
            <dl className="space-y-1.5 text-xs">
              <div className="flex justify-between border-b border-slate-800/70 py-1">
                <dt className="text-slate-400">Worker units (cores)</dt>
                <dd className="font-mono text-slate-100">{inspectedDesign.chip.cores}</dd>
              </div>
              <div className="flex justify-between border-b border-slate-800/70 py-1">
                <dt className="text-slate-400">Clock speed</dt>
                <dd className="font-mono text-slate-100">
                  {inspectedDesign.chip.clockGHz.toFixed(1)} GHz
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-800/70 py-1">
                <dt className="text-slate-400">Memory bandwidth</dt>
                <dd className="font-mono text-slate-100">
                  {inspectedDesign.chip.bandwidthGBs} GB/s
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-800/70 py-1">
                <dt className="text-slate-400">On-chip cache</dt>
                <dd className="font-mono text-slate-100">
                  {inspectedDesign.chip.cacheKB} KB
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-800/70 py-1">
                <dt className="text-slate-400">Estimated time</dt>
                <dd className="font-mono text-slate-100">
                  {formatDuration(inspectedDesign.timeSeconds)}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-800/70 py-1">
                <dt className="text-slate-400">Estimated power</dt>
                <dd className="font-mono text-slate-100">
                  {inspectedDesign.totalWatts.toFixed(1)} W
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-800/70 py-1">
                <dt className="text-slate-400">Estimated energy</dt>
                <dd className="font-mono text-slate-100">
                  {inspectedDesign.energyJoules.toFixed(2)} J
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-800/70 py-1">
                <dt className="text-slate-400">Estimated area</dt>
                <dd className="font-mono text-slate-100">
                  {inspectedDesign.totalMm2.toFixed(1)} mm²
                </dd>
              </div>
              <div className="flex justify-between py-1">
                <dt className="text-slate-400">Estimated package cost</dt>
                <dd className="font-mono text-slate-100">
                  {Number.isFinite(inspectedDesign.costUsd)
                    ? `$${inspectedDesign.costUsd.toFixed(0)}`
                    : 'Not viable'}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-xs text-slate-400">
              No feasible design to inspect under current limits.
            </p>
          )}
        </section>
      </div>

      {/* Rejected List with Reasons */}
      <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">
            Sample Rejected Designs &amp; Why{' '}
            <span className="text-xs font-normal text-slate-400">
              (Showing top 10 by {objective} out of {result.rejected.length} rejected)
            </span>
          </h3>
          <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
            Simplified estimate
          </span>
        </div>

        {result.rejected.length === 0 ? (
          <p className="text-xs text-slate-400">
            All designs in the grid fit inside the current limits.
          </p>
        ) : (
          <ul className="space-y-1.5 text-xs">
            {result.rejected.slice(0, 10).map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/60 px-3 py-2"
              >
                <span className="font-mono text-slate-200">
                  {item.chip.cores}c · {item.chip.clockGHz.toFixed(1)} GHz ·{' '}
                  {item.chip.bandwidthGBs} GB/s · {item.chip.cacheKB / 1024} MB
                </span>
                <span className="text-rose-300">
                  Rejected: {item.reasons.join('; ')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
