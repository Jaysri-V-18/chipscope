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
import { getChartThemeColors, useTheme } from './ThemeContext.jsx';

ChartJS.register(LinearScale, PointElement, LineElement, Tooltip, Legend);

function CostSlider({ id, label, jargon, value, displayValue, range, onChange }) {
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-si-text">
          {label}{' '}
          {jargon && (
            <span className="text-[11px] font-normal text-si-muted">({jargon})</span>
          )}
        </label>
        <span className="font-mono text-xs text-si-accent">{displayValue}</span>
      </div>
      <input
        id={id}
        type="range"
        min={range.min}
        max={range.max}
        step={range.step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full"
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
  const theme = useTheme();
  const chartColors = useMemo(() => getChartThemeColors(), [theme]);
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
          borderColor: chartColors.accent,
          backgroundColor: `${chartColors.accent}33`,
          borderWidth: 2.5,
          pointRadius: 0,
          tension: 0.2,
        },
        {
          label: 'Selected die area',
          data: [{ x: params.dieAreaMm2, y: currentYield * 100 }],
          showLine: false,
          borderColor: chartColors.winner,
          backgroundColor: chartColors.winner,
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
    chartColors,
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
        borderColor: chartColors.calculating,
        backgroundColor: `${chartColors.calculating}33`,
        borderWidth: 2.5,
        pointRadius: 0,
        tension: 0.2,
      },
      {
        label: `Chiplet (${params.chipletCount} compute dies) cost per good package`,
        data: chipPts,
        showLine: true,
        borderColor: chartColors.memory,
        backgroundColor: `${chartColors.memory}33`,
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
        borderColor: chartColors.success,
        backgroundColor: chartColors.success,
        pointRadius: 7,
      });
    }

    return { datasets };
  }, [sweep, params.chipletCount, chartColors]);

  const yieldChartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: {
          labels: { color: chartColors.text, boxWidth: 10, font: { size: 11 } },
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
            color: chartColors.muted,
            font: { size: 11 },
          },
          ticks: { color: chartColors.muted },
          grid: { color: chartColors.grid },
        },
        y: {
          type: 'linear',
          min: 0,
          max: 100,
          title: {
            display: true,
            text: 'Working dies (%)',
            color: chartColors.muted,
            font: { size: 11 },
          },
          ticks: { color: chartColors.muted },
          grid: { color: chartColors.grid },
        },
      },
    }),
    [chartSweep, chartColors]
  );

  const costChartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: {
          labels: { color: chartColors.text, boxWidth: 10, font: { size: 11 } },
        },
      },
      scales: {
        x: {
          type: 'linear',
          title: {
            display: true,
            text: 'Total target silicon area (mm²)',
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
            text: 'Estimated cost per good package ($)',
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
        <strong>Simplified Educational Model:</strong> All cost, defect density, and
        packaging numbers are <strong>{cfg.label}</strong>.
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Controls */}
        <section
          aria-label="Yield and chiplet cost controls"
          className="space-y-4 rounded-xl border border-si-border bg-si-surface p-5 lg:col-span-5"
        >
          <h2 className="text-base font-semibold text-si-text">
            Manufacturing &amp; Packaging Inputs{' '}
            <span className="text-xs font-normal text-si-muted">
              ({cfg.label})
            </span>
          </h2>

          <div className="space-y-1.5">
            <label
              htmlFor="yield-model-select"
              className="block text-xs font-medium text-si-text"
            >
              Defect yield formula{' '}
              <span className="text-[11px] font-normal text-si-muted">
                (yield model)
              </span>
            </label>
            <select
              id="yield-model-select"
              value={params.yieldModel}
              onChange={(e) => updateParam('yieldModel', e.target.value)}
              className="w-full rounded-lg border border-si-border bg-si-bg px-3 py-2 text-xs text-si-text focus:border-si-accent"
            >
              <option value="poisson">Poisson — random uniform defects</option>
              <option value="murphy">Murphy — averaged defect spread</option>
              <option value="negativeBinomial">
                Negative binomial — clustered defects (alpha = {params.alpha})
              </option>
            </select>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-si-border bg-si-bg p-3">
            <input
              type="checkbox"
              checked={params.kgdEnabled}
              onChange={(e) => updateParam('kgdEnabled', e.target.checked)}
              className="mt-0.5 h-4 w-4"
            />
            <div className="text-xs">
              <div className="font-medium text-si-text">
                Test each die before packaging
              </div>
              <div className="text-[11px] text-si-muted">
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
          <section className="space-y-4 rounded-xl border border-si-border bg-si-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-si-text">
                Monolithic vs. Chiplets
              </h2>
              <span className="rounded-full border border-si-accent si-tint-accent px-2.5 py-0.5 text-xs font-medium text-si-text">
                Simplified Estimate
              </span>
            </div>

            {dpwInfo.reticleWarning && (
              <div className="rounded-lg border border-si-danger si-tint-danger px-3.5 py-2.5 text-xs text-si-text">
                <strong>Size warning:</strong> Single die area ({params.dieAreaMm2} mm²)
                exceeds {cfg.reticleWarningMm2} mm² (the scanner reticle limit is roughly{' '}
                {cfg.reticleLimitNoteMm2} mm²).
              </div>
            )}

            <div className="rounded-xl border-2 border-si-winner bg-si-bg p-4">
              <div className="text-xs uppercase tracking-wide text-si-winner">
                Computed Comparison (Simplified Estimate)
              </div>
              <div className="mt-1 text-lg font-bold text-si-text">
                {comparison.headline}
              </div>
              <p className="mt-1 text-xs text-si-muted">{comparison.reason}</p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-si-border bg-si-bg p-3">
                <div className="text-xs text-si-text">Single-piece cost</div>
                <div className="text-[11px] text-si-muted">
                  Monolithic · simplified estimate
                </div>
                <div className="mt-1 font-mono text-lg font-semibold text-si-calculating">
                  {formatMoney(comparison.monolithic.costPerGoodPackage)}
                </div>
              </div>

              <div className="rounded-lg border border-si-border bg-si-bg p-3">
                <div className="text-xs text-si-text">
                  Multi-piece cost ({params.chipletCount} compute)
                </div>
                <div className="text-[11px] text-si-muted">
                  Chiplets · equal split is a simplification
                </div>
                <div className="mt-1 font-mono text-lg font-semibold text-si-memory">
                  {formatMoney(comparison.chiplet.costPerGoodPackage)}
                </div>
              </div>

              <div className="rounded-lg border border-si-border bg-si-bg p-3">
                <div className="text-xs text-si-text">Dies per wafer (single die)</div>
                <div className="text-[11px] text-si-muted">{dpwInfo.note}</div>
                <div className="mt-1 font-mono text-lg font-semibold text-si-accent">
                  {dpwInfo.count.toFixed(1)}{' '}
                  <span className="text-xs font-normal text-si-muted">
                    ({(currentYield * 100).toFixed(1)}% yield)
                  </span>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-si-muted">
              {comparison.split.partitionNote} Packaging cost scales as $
              {params.packagingBase} + ${params.packagingPerChiplet} × n dies ({cfg.label}).
            </p>
          </section>

          {/* Chart 1: Yield vs die area */}
          <section className="space-y-3 rounded-xl border border-si-border bg-si-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-si-text">
                How Chip Size Affects Survival Rate{' '}
                <span className="text-xs font-normal text-si-muted">
                  (Yield vs. die area)
                </span>
              </h3>
              <span className="rounded bg-si-surface-muted px-2 py-0.5 text-[10px] text-si-muted">
                Simplified estimate
              </span>
            </div>
            <div className="h-56 w-full rounded-lg border border-si-border bg-si-bg p-3">
              <Scatter key={theme} data={yieldChartData} options={yieldChartOptions} />
            </div>
          </section>

          {/* Chart 2: Monolithic vs Chiplet cost across die sizes */}
          <section className="space-y-3 rounded-xl border border-si-border bg-si-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-si-text">
                Single Piece vs. Chiplets Across Sizes{' '}
                <span className="text-xs font-normal text-si-muted">
                  (Cost crossover chart)
                </span>
              </h3>
              <span className="rounded bg-si-surface-muted px-2 py-0.5 text-[10px] text-si-muted">
                Simplified estimate
              </span>
            </div>
            <div className="h-60 w-full rounded-lg border border-si-border bg-si-bg p-3">
              <Scatter key={theme} data={costChartData} options={costChartOptions} />
            </div>
            <p className="text-xs text-si-muted">
              {sweep.crossover
                ? `Crossover point (simplified estimate): around ${Math.round(
                    sweep.crossover.areaMm2
                  )} mm² (~$${Math.round(sweep.crossover.cost)} per good package).`
                : 'No crossover point in this range under current settings — one option stays cheaper across all tested sizes.'}
            </p>
          </section>

          {/* What is NOT modelled */}
          <aside className="rounded-xl border border-si-border bg-si-surface p-4 text-xs text-si-text">
            <div className="mb-1.5 font-semibold text-si-text">
              What is NOT modelled here ({cfg.label}):
            </div>
            <ul className="list-disc space-y-1 pl-5 text-si-muted">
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
