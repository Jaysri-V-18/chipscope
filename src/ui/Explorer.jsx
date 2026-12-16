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
import { getChartThemeColors, useTheme } from './ThemeContext.jsx';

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
  const theme = useTheme();
  const chartColors = useMemo(() => getChartThemeColors(), [theme]);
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
        backgroundColor: `${chartColors.muted}55`,
        borderColor: `${chartColors.muted}88`,
        pointRadius: 3,
      },
      {
        label: 'Best trade-offs (Pareto front)',
        data: paretoPts,
        showLine: true,
        backgroundColor: chartColors.accent,
        borderColor: chartColors.accent,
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
        backgroundColor: chartColors.winner,
        borderColor: chartColors.winner,
        pointRadius: 9,
        pointHoverRadius: 11,
      });
    }

    return { datasets };
  }, [result, chartColors]);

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
          labels: { color: chartColors.text, boxWidth: 10, font: { size: 11 } },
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
            color: chartColors.muted,
            font: { size: 11 },
          },
          ticks: { color: chartColors.muted },
          grid: { color: chartColors.grid },
        },
        y: {
          type: 'linear',
          min: 0,
          title: {
            display: true,
            text: 'Estimated power (W) — lower is cooler',
            color: chartColors.muted,
            font: { size: 11 },
          },
          ticks: { color: chartColors.muted },
          grid: { color: chartColors.grid },
        },
      },
    }),
    [chartColors]
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-si-winner si-tint-winner px-4 py-3 text-xs text-si-text">
        <strong>Simplified Educational Search:</strong> Searches{' '}
        {(
          exploreCfg.grid.cores.length *
          exploreCfg.grid.clockGHz.length *
          exploreCfg.grid.bandwidthGBs.length *
          exploreCfg.grid.cacheKB.length
        ).toLocaleString()}{' '}
        illustrative virtual chips using <code className="font-semibold text-si-text">evaluate()</code>,{' '}
        <code className="font-semibold text-si-text">powerEstimate()</code>,{' '}
        <code className="font-semibold text-si-text">areaEstimate()</code>, and{' '}
        <code className="font-semibold text-si-text">packageCost()</code>. All outputs are simplified estimates.
      </div>

      {/* Controls */}
      <section className="grid grid-cols-1 gap-4 rounded-xl border border-si-border bg-si-surface p-5 md:grid-cols-4">
        <div className="space-y-1.5">
          <label
            htmlFor="explore-workload"
            className="block text-xs font-medium text-si-text"
          >
            Task to optimize for{' '}
            <span className="text-[11px] font-normal text-si-muted">(workload)</span>
          </label>
          <select
            id="explore-workload"
            value={workloadId}
            onChange={(e) => {
              setWorkloadId(e.target.value);
              setSelectedDesignId(null);
            }}
            className="w-full rounded-lg border border-si-border bg-si-bg px-3 py-2 text-xs text-si-text focus:border-si-accent"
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
              className="text-xs font-medium text-si-text"
            >
              Power limit <span className="text-[11px] text-si-muted">(maxWatts)</span>
            </label>
            <span className="font-mono text-xs text-si-accent">{maxWatts} W</span>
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
            className="w-full"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <label
              htmlFor="explore-max-mm2"
              className="text-xs font-medium text-si-text"
            >
              Chip size limit <span className="text-[11px] text-si-muted">(maxMm2)</span>
            </label>
            <span className="font-mono text-xs text-si-accent">{maxMm2} mm²</span>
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
            className="w-full"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="explore-objective"
            className="block text-xs font-medium text-si-text"
          >
            Best means lowest...{' '}
            <span className="text-[11px] font-normal text-si-muted">(objective)</span>
          </label>
          <select
            id="explore-objective"
            value={objective}
            onChange={(e) => {
              setObjective(e.target.value);
              setSelectedDesignId(null);
            }}
            className="w-full rounded-lg border border-si-border bg-si-bg px-3 py-2 text-xs text-si-text focus:border-si-accent"
          >
            <option value="time">Fastest finish (time)</option>
            <option value="energy">Least battery/electricity used (energy)</option>
            <option value="cost">Cheapest chip to build (cost)</option>
          </select>
        </div>
      </section>

      {/* Winner Summary */}
      <section className="space-y-3 rounded-xl border border-si-border bg-si-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-si-text">
            Winning Virtual Chip{' '}
            <span className="text-xs font-normal text-si-muted">
              ({result.feasible.length} feasible / {result.rejected.length} rejected)
            </span>
          </h2>
          <span className="rounded-full border border-si-accent si-tint-accent px-2.5 py-0.5 text-xs font-medium text-si-text">
            Simplified Estimate
          </span>
        </div>

        {result.winner ? (
          <div className="space-y-3">
            <div className="rounded-xl border-2 border-si-winner bg-si-bg p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="text-lg font-bold text-si-text">
                  {result.winner.chip.cores} cores · {result.winner.chip.clockGHz.toFixed(1)} GHz ·{' '}
                  {result.winner.chip.bandwidthGBs} GB/s · {result.winner.chip.cacheKB / 1024} MB cache
                </div>
                <span className="font-mono text-xs font-semibold text-si-winner">
                  {result.baselineSpeedup.toFixed(2)} times faster than a typical laptop chip
                </span>
              </div>
              <p className="mt-2 text-xs text-si-muted">{result.explanation}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-si-border bg-si-bg p-3 text-xs">
                <div className="text-si-muted">Time (simplified estimate)</div>
                <div className="mt-1 font-mono text-base font-semibold text-si-text">
                  {formatDuration(result.winner.timeSeconds)}
                </div>
              </div>
              <div className="rounded-lg border border-si-border bg-si-bg p-3 text-xs">
                <div className="text-si-muted">Power (simplified estimate)</div>
                <div className="mt-1 font-mono text-base font-semibold text-si-text">
                  {result.winner.totalWatts.toFixed(1)} W
                </div>
              </div>
              <div className="rounded-lg border border-si-border bg-si-bg p-3 text-xs">
                <div className="text-si-muted">Chip area (simplified estimate)</div>
                <div className="mt-1 font-mono text-base font-semibold text-si-text">
                  {result.winner.totalMm2.toFixed(1)} mm²
                </div>
              </div>
              <div className="rounded-lg border border-si-border bg-si-bg p-3 text-xs">
                <div className="text-si-muted">Cost (illustrative estimate)</div>
                <div className="mt-1 font-mono text-base font-semibold text-si-text">
                  {Number.isFinite(result.winner.costUsd)
                    ? `$${result.winner.costUsd.toFixed(0)}`
                    : 'Not viable'}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-si-danger">{result.explanation}</p>
        )}

        {/* Robustness & Counterfactual lines */}
        <div className="space-y-2 border-t border-si-border pt-3 text-xs">
          <div className="rounded-lg border border-si-border bg-si-bg px-3.5 py-2.5 text-si-text">
            <span className="font-semibold text-si-accent">Assumption check (robustness): </span>
            {result.robustness.summary}
          </div>
          {result.counterfactual && (
            <div className="rounded-lg border border-si-border bg-si-bg px-3.5 py-2.5 text-si-text">
              <span className="font-semibold text-si-winner">What-if (counterfactual): </span>
              {result.counterfactual.summary}
            </div>
          )}
        </div>
      </section>

      {/* Pareto Chart + Selected Point Details */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="space-y-3 rounded-xl border border-si-border bg-si-surface p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-si-text">
                Speed vs. Power Trade-off{' '}
                <span className="text-xs font-normal text-si-muted">
                  (Pareto front — click any dot to inspect)
                </span>
              </h3>
            </div>
            <span className="rounded bg-si-surface-muted px-2 py-0.5 text-[10px] text-si-muted">
              Simplified estimate
            </span>
          </div>
          <div className="h-72 w-full rounded-lg border border-si-border bg-si-bg p-3">
            <Scatter key={theme} data={paretoChartData} options={paretoChartOptions} />
          </div>
        </section>

        <section className="space-y-3 rounded-xl border border-si-border bg-si-surface p-5 lg:col-span-5">
          <h3 className="text-sm font-semibold text-si-text">
            Inspected Design Details{' '}
            <span className="text-xs font-normal text-si-muted">
              (Simplified estimate)
            </span>
          </h3>
          {inspectedDesign ? (
            <dl className="space-y-1.5 text-xs">
              <div className="flex justify-between border-b border-si-border py-1">
                <dt className="text-si-muted">Worker units (cores)</dt>
                <dd className="font-mono text-si-text">{inspectedDesign.chip.cores}</dd>
              </div>
              <div className="flex justify-between border-b border-si-border py-1">
                <dt className="text-si-muted">Clock speed</dt>
                <dd className="font-mono text-si-text">
                  {inspectedDesign.chip.clockGHz.toFixed(1)} GHz
                </dd>
              </div>
              <div className="flex justify-between border-b border-si-border py-1">
                <dt className="text-si-muted">Memory bandwidth</dt>
                <dd className="font-mono text-si-text">
                  {inspectedDesign.chip.bandwidthGBs} GB/s
                </dd>
              </div>
              <div className="flex justify-between border-b border-si-border py-1">
                <dt className="text-si-muted">On-chip cache</dt>
                <dd className="font-mono text-si-text">
                  {inspectedDesign.chip.cacheKB} KB
                </dd>
              </div>
              <div className="flex justify-between border-b border-si-border py-1">
                <dt className="text-si-muted">Estimated time</dt>
                <dd className="font-mono text-si-text">
                  {formatDuration(inspectedDesign.timeSeconds)}
                </dd>
              </div>
              <div className="flex justify-between border-b border-si-border py-1">
                <dt className="text-si-muted">Estimated power</dt>
                <dd className="font-mono text-si-text">
                  {inspectedDesign.totalWatts.toFixed(1)} W
                </dd>
              </div>
              <div className="flex justify-between border-b border-si-border py-1">
                <dt className="text-si-muted">Estimated energy</dt>
                <dd className="font-mono text-si-text">
                  {inspectedDesign.energyJoules.toFixed(2)} J
                </dd>
              </div>
              <div className="flex justify-between border-b border-si-border py-1">
                <dt className="text-si-muted">Estimated area</dt>
                <dd className="font-mono text-si-text">
                  {inspectedDesign.totalMm2.toFixed(1)} mm²
                </dd>
              </div>
              <div className="flex justify-between py-1">
                <dt className="text-si-muted">Estimated package cost</dt>
                <dd className="font-mono text-si-text">
                  {Number.isFinite(inspectedDesign.costUsd)
                    ? `$${inspectedDesign.costUsd.toFixed(0)}`
                    : 'Not viable'}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-xs text-si-muted">
              No feasible design to inspect under current limits.
            </p>
          )}
        </section>
      </div>

      {/* Rejected List with Reasons */}
      <section className="space-y-3 rounded-xl border border-si-border bg-si-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-si-text">
            Sample Rejected Designs &amp; Why{' '}
            <span className="text-xs font-normal text-si-muted">
              (Showing top 10 by {objective} out of {result.rejected.length} rejected)
            </span>
          </h3>
          <span className="rounded bg-si-surface-muted px-2 py-0.5 text-[10px] text-si-muted">
            Simplified estimate
          </span>
        </div>

        {result.rejected.length === 0 ? (
          <p className="text-xs text-si-muted">
            All designs in the grid fit inside the current limits.
          </p>
        ) : (
          <ul className="space-y-1.5 text-xs">
            {result.rejected.slice(0, 10).map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-si-border bg-si-bg px-3 py-2"
              >
                <span className="font-mono text-si-text">
                  {item.chip.cores}c · {item.chip.clockGHz.toFixed(1)} GHz ·{' '}
                  {item.chip.bandwidthGBs} GB/s · {item.chip.cacheKB / 1024} MB
                </span>
                <span className="rounded border border-si-danger si-tint-danger px-2 py-0.5 text-si-text">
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
