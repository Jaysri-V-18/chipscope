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
import coefficients from '../../data/coefficients.json';
import { dieYield, diesPerWafer } from '../model/yield.js';
import {
  compareMonolithicVsChiplet,
  sweepCostComparison,
} from '../model/chiplet.js';

ChartJS.register(LinearScale, PointElement, LineElement, Tooltip, Legend);

function CostSlider({ id, label, jargon, value, displayValue, range, onChange }) {
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-slate-200">
          {label}{' '}
          {jargon && (
            <span className="text-[11px] font-normal text-slate-400">({jargon})</span>
          )}
        </label>
        <span className="font-mono text-xs text-sky-300">{displayValue}</span>
      </div>
      <input
        id={id}
        type="range"
        min={range.min}
        max={range.max}
        step={range.step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-sky-400"
      />
    </div>
  );
}

function formatMoney(val) {
  if (!Number.isFinite(val)) return 'Not viable';
  return `$${val.toFixed(0)}`;
}

/**
 * Interactive Yield & Chiplet Cost Lab.
 */
export default function CostLab({ demoPreset = null }) {
  const cfg = coefficients.costAndYield;
  const { ranges, defaults, chartSweep, notModelled } = cfg;

  const [params, setParams] = useState(() => ({ ...defaults }));

  useEffect(() => {
    if (!demoPreset) return;
    const { key: _ignored, ...overrides } = demoPreset;
    setParams(() => ({ ...defaults, ...overrides }));
  }, [demoPreset?.key, defaults]);

  const updateParam = (key, value) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const dpwInfo = useMemo(
    () =>
      diesPerWafer(
        params.dieAreaMm2,
        params.waferDiameterMm,
        params.scribeMm,
        params.edgeExclusionMm
      ),
    [
      params.dieAreaMm2,
      params.waferDiameterMm,
      params.scribeMm,
      params.edgeExclusionMm,
    ]
  );

  const currentYield = useMemo(
    () =>
      dieYield(
        params.dieAreaMm2,
        params.defectDensityPerCm2,
        params.yieldModel,
        params.alpha
      ),
    [
      params.dieAreaMm2,
      params.defectDensityPerCm2,
      params.yieldModel,
      params.alpha,
    ]
  );

  const comparison = useMemo(() => compareMonolithicVsChiplet(params), [params]);

  const sweep = useMemo(() => sweepCostComparison(params), [params]);

  const yieldChartData = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= chartSweep.steps; i += 1) {
      const area =
        chartSweep.minAreaMm2 +
        ((chartSweep.maxAreaMm2 - chartSweep.minAreaMm2) * i) / chartSweep.steps;
      const y = dieYield(
        area,
        params.defectDensityPerCm2,
        params.yieldModel,
        params.alpha
      );
      pts.push({ x: area, y: y * 100 });
    }
    return {
      datasets: [
        {
          label: 'Die yield (%) — simplified estimate',
          data: pts,
          showLine: true,
          borderColor: '#38bdf8',
          backgroundColor: 'rgba(56, 189, 248, 0.2)',
          borderWidth: 2.5,
          pointRadius: 0,
          tension: 0.2,
        },
        {
          label: 'Selected die area',
          data: [{ x: params.dieAreaMm2, y: currentYield * 100 }],
          showLine: false,
          borderColor: '#34d399',
          backgroundColor: '#34d399',
          pointRadius: 6,
        },
      ],
    };
  }, [
    chartSweep,
    params.defectDensityPerCm2,
    params.yieldModel,
    params.alpha,
    params.dieAreaMm2,
    currentYield,
  ]);

  const costChartData = useMemo(() => {
    const monoPts = sweep.points
      .filter((p) => Number.isFinite(p.monolithicCost))
      .map((p) => ({ x: p.areaMm2, y: p.monolithicCost }));
    const chipPts = sweep.points
      .filter((p) => Number.isFinite(p.chipletCost))
      .map((p) => ({ x: p.areaMm2, y: p.chipletCost }));

    const datasets = [
      {
        label: 'Monolithic cost per good package',
        data: monoPts,
        showLine: true,
        borderColor: '#f59e0b',
        backgroundColor: 'rgba(245, 158, 11, 0.2)',
        borderWidth: 2.5,
        pointRadius: 0,
        tension: 0.2,
      },
      {
        label: `Chiplet (${params.chipletCount} compute dies) cost per good package`,
        data: chipPts,
        showLine: true,
        borderColor: '#a78bfa',
        backgroundColor: 'rgba(167, 139, 250, 0.2)',
        borderWidth: 2.5,
        pointRadius: 0,
        tension: 0.2,
      },
    ];

    if (sweep.crossover) {
      datasets.push({
        label: `Crossover (~${Math.round(sweep.crossover.areaMm2)} mm², ~$${Math.round(
          sweep.crossover.cost
        )})`,
        data: [{ x: sweep.crossover.areaMm2, y: sweep.crossover.cost }],
        showLine: false,
        borderColor: '#34d399',
        backgroundColor: '#34d399',
        pointRadius: 7,
      });
    }

    return { datasets };
  }, [sweep, params.chipletCount]);

  const yieldChartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: {
          labels: { color: '#e2e8f0', boxWidth: 10, font: { size: 11 } },
        },
      },
      scales: {
        x: {
          type: 'linear',
          min: chartSweep.minAreaMm2,
          max: chartSweep.maxAreaMm2,
          title: {
            display: true,
            text: 'Die area (mm²)',
            color: '#cbd5e1',
            font: { size: 11 },
          },
          ticks: { color: '#94a3b8' },
          grid: { color: 'rgba(148, 163, 184, 0.12)' },
        },
        y: {
          type: 'linear',
          min: 0,
          max: 100,
          title: {
            display: true,
            text: 'Working dies (%)',
            color: '#cbd5e1',
            font: { size: 11 },
          },
          ticks: { color: '#94a3b8' },
          grid: { color: 'rgba(148, 163, 184, 0.12)' },
        },
      },
    }),
    [chartSweep]
  );

  const costChartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: {
          labels: { color: '#e2e8f0', boxWidth: 10, font: { size: 11 } },
        },
      },
      scales: {
        x: {
          type: 'linear',
          title: {
            display: true,
            text: 'Total target silicon area (mm²)',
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
            text: 'Estimated cost per good package ($)',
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
        <strong>Simplified Educational Model:</strong> All cost, defect density, and
        packaging numbers are <strong>{cfg.label}</strong>.
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Controls */}
        <section
          aria-label="Yield and chiplet cost controls"
          className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-5"
        >
          <h2 className="text-base font-semibold text-white">
            Manufacturing &amp; Packaging Inputs{' '}
            <span className="text-xs font-normal text-slate-400">
              ({cfg.label})
            </span>
          </h2>

          <div className="space-y-1.5">
            <label
              htmlFor="yield-model-select"
              className="block text-xs font-medium text-slate-200"
            >
              Defect yield formula{' '}
              <span className="text-[11px] font-normal text-slate-400">
                (yield model)
              </span>
            </label>
            <select
              id="yield-model-select"
              value={params.yieldModel}
              onChange={(e) => updateParam('yieldModel', e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
            >
              <option value="poisson">Poisson — random uniform defects</option>
              <option value="murphy">Murphy — averaged defect spread</option>
              <option value="negativeBinomial">
                Negative binomial — clustered defects (alpha = {params.alpha})
              </option>
            </select>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <input
              type="checkbox"
              checked={params.kgdEnabled}
              onChange={(e) => updateParam('kgdEnabled', e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-sky-400"
            />
            <div className="text-xs">
              <div className="font-medium text-slate-200">
                Test each die before packaging
              </div>
              <div className="text-[11px] text-slate-400">
                Known-Good-Die (KGD): {params.kgdEnabled ? 'ON' : 'OFF'}
              </div>
            </div>
          </label>

          <div className="space-y-3 pt-1">
            <CostSlider
              id="cost-die-area"
              label="Total chip silicon area"
              jargon="dieAreaMm2"
              value={params.dieAreaMm2}
              displayValue={`${params.dieAreaMm2} mm²`}
              range={ranges.dieAreaMm2}
              onChange={(v) => updateParam('dieAreaMm2', v)}
            />
            <CostSlider
              id="cost-defect-density"
              label="Fatal defect rate"
              jargon="D, defects/cm²"
              value={params.defectDensityPerCm2}
              displayValue={`${params.defectDensityPerCm2.toFixed(2)} / cm²`}
              range={ranges.defectDensityPerCm2}
              onChange={(v) => updateParam('defectDensityPerCm2', v)}
            />
            <CostSlider
              id="cost-wafer-diameter"
              label="Silicon disc size"
              jargon="waferDiameterMm"
              value={params.waferDiameterMm}
              displayValue={`${params.waferDiameterMm} mm`}
              range={ranges.waferDiameterMm}
              onChange={(v) => updateParam('waferDiameterMm', v)}
            />
            <CostSlider
              id="cost-wafer-cost"
              label="Wafer manufacturing price"
              jargon="waferCost"
              value={params.waferCost}
              displayValue={`$${params.waferCost.toLocaleString()}`}
              range={ranges.waferCost}
              onChange={(v) => updateParam('waferCost', v)}
            />
            <CostSlider
              id="cost-chiplet-count"
              label="Compute pieces"
              jargon="chipletCount, 1–8"
              value={params.chipletCount}
              displayValue={`${params.chipletCount}`}
              range={ranges.chipletCount}
              onChange={(v) => updateParam('chipletCount', v)}
            />
            <CostSlider
              id="cost-d2d-overhead"
              label="Extra wiring area between pieces"
              jargon="d2dOverhead"
              value={params.d2dOverhead}
              displayValue={`${Math.round(params.d2dOverhead * 100)}%`}
              range={ranges.d2dOverhead}
              onChange={(v) => updateParam('d2dOverhead', v)}
            />
            <CostSlider
              id="cost-non-splittable"
              label="Shared I/O area (cannot split)"
              jargon="nonSplittableMm2"
              value={params.nonSplittableMm2}
              displayValue={`${params.nonSplittableMm2} mm²`}
              range={ranges.nonSplittableMm2}
              onChange={(v) => updateParam('nonSplittableMm2', v)}
            />
            <CostSlider
              id="cost-test-coverage"
              label="Wafer test catch rate"
              jargon="testCoverage c"
              value={params.testCoverage}
              displayValue={`${Math.round(params.testCoverage * 100)}%`}
              range={ranges.testCoverage}
              onChange={(v) => updateParam('testCoverage', v)}
            />
            <CostSlider
              id="cost-assembly-yield"
              label="Success rate attaching each piece"
              jargon="Yasm"
              value={params.assemblyYield}
              displayValue={`${(params.assemblyYield * 100).toFixed(1)}%`}
              range={ranges.assemblyYield}
              onChange={(v) => updateParam('assemblyYield', v)}
            />
            <CostSlider
              id="cost-packaging"
              label="Packaging cost per piece"
              jargon={`packagingBase $${params.packagingBase} + $/die`}
              value={params.packagingPerChiplet}
              displayValue={`$${params.packagingPerChiplet} / die`}
              range={ranges.packagingPerChiplet}
              onChange={(v) => updateParam('packagingPerChiplet', v)}
            />
          </div>
        </section>

        {/* Results & Charts */}
        <div className="space-y-6 lg:col-span-7">
          {/* Dynamic Verdict + Summary Numbers */}
          <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-white">
                Monolithic vs. Chiplets
              </h2>
              <span className="rounded-full border border-sky-500/40 bg-sky-500/10 px-2.5 py-0.5 text-xs font-medium text-sky-200">
                Simplified Estimate
              </span>
            </div>

            {dpwInfo.reticleWarning && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-200">
                <strong>Size warning:</strong> Single die area ({params.dieAreaMm2} mm²)
                exceeds {cfg.reticleWarningMm2} mm² (the scanner reticle limit is roughly{' '}
                {cfg.reticleLimitNoteMm2} mm²).
              </div>
            )}

            <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-4">
              <div className="text-xs uppercase tracking-wide text-emerald-300">
                Computed Comparison (Simplified Estimate)
              </div>
              <div className="mt-1 text-lg font-bold text-white">
                {comparison.headline}
              </div>
              <p className="mt-1 text-xs text-slate-200">{comparison.reason}</p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                <div className="text-xs text-slate-300">Single-piece cost</div>
                <div className="text-[11px] text-slate-400">
                  Monolithic · simplified estimate
                </div>
                <div className="mt-1 font-mono text-lg font-semibold text-amber-300">
                  {formatMoney(comparison.monolithic.costPerGoodPackage)}
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                <div className="text-xs text-slate-300">
                  Multi-piece cost ({params.chipletCount} compute)
                </div>
                <div className="text-[11px] text-slate-400">
                  Chiplets · equal split is a simplification
                </div>
                <div className="mt-1 font-mono text-lg font-semibold text-purple-300">
                  {formatMoney(comparison.chiplet.costPerGoodPackage)}
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                <div className="text-xs text-slate-300">Dies per wafer (single die)</div>
                <div className="text-[11px] text-slate-400">{dpwInfo.note}</div>
                <div className="mt-1 font-mono text-lg font-semibold text-sky-300">
                  {dpwInfo.count.toFixed(1)}{' '}
                  <span className="text-xs font-normal text-slate-400">
                    ({(currentYield * 100).toFixed(1)}% yield)
                  </span>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-slate-400">
              {comparison.split.partitionNote} Packaging cost scales as $
              {params.packagingBase} + ${params.packagingPerChiplet} × n dies ({cfg.label}).
            </p>
          </section>

          {/* Chart 1: Yield vs die area */}
          <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                How Chip Size Affects Survival Rate{' '}
                <span className="text-xs font-normal text-slate-400">
                  (Yield vs. die area)
                </span>
              </h3>
              <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                Simplified estimate
              </span>
            </div>
            <div className="h-56 w-full rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <Scatter data={yieldChartData} options={yieldChartOptions} />
            </div>
          </section>

          {/* Chart 2: Monolithic vs Chiplet cost across die sizes */}
          <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                Single Piece vs. Chiplets Across Sizes{' '}
                <span className="text-xs font-normal text-slate-400">
                  (Cost crossover chart)
                </span>
              </h3>
              <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                Simplified estimate
              </span>
            </div>
            <div className="h-60 w-full rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <Scatter data={costChartData} options={costChartOptions} />
            </div>
            <p className="text-xs text-slate-300">
              {sweep.crossover
                ? `Crossover point (simplified estimate): around ${Math.round(
                    sweep.crossover.areaMm2
                  )} mm² (~$${Math.round(sweep.crossover.cost)} per good package).`
                : 'No crossover point in this range under current settings — one option stays cheaper across all tested sizes.'}
            </p>
          </section>

          {/* What is NOT modelled */}
          <aside className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-xs text-slate-300">
            <div className="mb-1.5 font-semibold text-slate-200">
              What is NOT modelled here ({cfg.label}):
            </div>
            <ul className="list-disc space-y-1 pl-5 text-slate-400">
              {notModelled.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </aside>
        </div>
      </div>
    </div>
  );
}
