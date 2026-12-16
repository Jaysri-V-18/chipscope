import React, { useMemo } from 'react';
import {
  Chart as ChartJS,
  LogarithmicScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Scatter } from 'react-chartjs-2';
import { evaluate } from '../model/roofline.js';
import { explainPerformanceGap } from '../model/bottleneck.js';
import { getChartThemeColors, useTheme } from './ThemeContext.jsx';

ChartJS.register(
  LogarithmicScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend
);

function formatAxisTick(value) {
  if (value >= 1000) {
    const k = value / 1000;
    return Number.isInteger(k) ? `${k}k` : `${k.toFixed(1)}k`;
  }
  if (value >= 1) return Number.isInteger(value) ? `${value}` : value.toFixed(1);
  return value.toFixed(2);
}

/**
 * Interactive log-log Roofline Chart using Chart.js and evaluate() only.
 */
export default function RooflineChart({ chip, workload, options, result }) {
  const theme = useTheme();
  const chartColors = useMemo(() => getChartThemeColors(), [theme]);
  const isMemoryBound = result.bound === 'memory';

  const gapAnalysis = useMemo(
    () => explainPerformanceGap(chip, workload, options),
    [chip, workload, options]
  );

  const chartData = useMemo(() => {
    const ai = result.arithmeticIntensity;
    const ridge = result.ridgePoint;
    const minAI = Math.max(0.05, Math.min(ai, ridge) / 4);
    const maxAI = Math.max(ai, ridge) * 4;

    // Sample points along the sloped memory-roof up to ridgePoint, then flat to maxAI,
    // querying evaluate() so no roofline formulas are duplicated here.
    const slopeSteps = 12;
    const aiSamples = [];
    for (let i = 0; i <= slopeSteps; i += 1) {
      const frac = i / slopeSteps;
      aiSamples.push(minAI * Math.pow(ridge / minAI, frac));
    }
    aiSamples.push(maxAI);

    const roofPoints = aiSamples.map((x) => {
      const sampleRes = evaluate(
        chip,
        { flops: x * 1e9, bytesMoved: 1e9, parallelFraction: 1 },
        { eta: 1, overlapMode: 'ideal', useAmdahl: false }
      );
      return { x, y: sampleRes.roofUpperBoundGFLOPS };
    });

    const amdahlLine = [
      { x: minAI, y: result.amdahlCeilingGFLOPS },
      { x: maxAI, y: result.amdahlCeilingGFLOPS },
    ];

    const achievedDot = [
      { x: result.arithmeticIntensity, y: result.achievedGFLOPS },
    ];

    return {
      minAI,
      maxAI,
      datasets: [
        {
          label: 'Upper bound (ideal)',
          data: roofPoints,
          showLine: true,
          borderColor: chartColors.accent,
          backgroundColor: `${chartColors.accent}33`,
          segment: {
            borderColor: (ctx) =>
              ctx.p0?.parsed?.x < ridge * 0.999
                ? chartColors.memory
                : chartColors.calculating,
          },
          borderWidth: 2.5,
          pointRadius: 0,
          pointHoverRadius: 4,
          tension: 0,
        },
        {
          label: 'Amdahl-limited ceiling',
          data: amdahlLine,
          showLine: true,
          borderColor: chartColors.winner,
          backgroundColor: `${chartColors.winner}33`,
          borderWidth: 2,
          borderDash: [6, 6],
          pointRadius: 0,
          pointHoverRadius: 4,
          tension: 0,
        },
        {
          label: 'Modelled achieved performance',
          data: achievedDot,
          showLine: false,
          borderColor: isMemoryBound ? chartColors.memory : chartColors.calculating,
          backgroundColor: isMemoryBound ? chartColors.memory : chartColors.calculating,
          pointRadius: 7,
          pointHoverRadius: 9,
        },
      ],
    };
  }, [chip, result, chartColors, isMemoryBound]);

  const chartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: {
          position: 'top',
          labels: {
            color: chartColors.text,
            usePointStyle: true,
            boxWidth: 10,
            font: { size: 12 },
          },
        },
        tooltip: {
          callbacks: {
            label(ctx) {
              const xVal = ctx.parsed.x.toFixed(2);
              const yVal =
                ctx.parsed.y >= 1000
                  ? `${ctx.parsed.y.toLocaleString(undefined, { maximumFractionDigits: 1 })}`
                  : ctx.parsed.y.toFixed(2);
              return `${ctx.dataset.label}: ${yVal} GFLOP/s @ ${xVal} FLOP/byte`;
            },
          },
        },
      },
      scales: {
        x: {
          type: 'logarithmic',
          min: chartData.minAI,
          max: chartData.maxAI,
          title: {
            display: true,
            text: 'Math per byte moved — Arithmetic Intensity (FLOP/byte, log scale)',
            color: chartColors.muted,
            font: { size: 12 },
          },
          ticks: {
            color: chartColors.muted,
            callback: (val) => formatAxisTick(Number(val)),
          },
          grid: { color: chartColors.grid },
        },
        y: {
          type: 'logarithmic',
          title: {
            display: true,
            text: 'Speed — GFLOP/s (log scale)',
            color: chartColors.muted,
            font: { size: 12 },
          },
          ticks: {
            color: chartColors.muted,
            callback: (val) => formatAxisTick(Number(val)),
          },
          grid: { color: chartColors.grid },
        },
      },
    }),
    [chartData.minAI, chartData.maxAI, chartColors]
  );

  const isNearCeiling = gapAnalysis.efficiencyPct >= 99;

  return (
    <section
      aria-label="Roofline chart and gap explanation"
      className="space-y-4 rounded-xl border border-si-border bg-si-surface p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-si-text">
            Speed Ceiling Chart{' '}
            <span className="text-xs font-normal text-si-muted">(Roofline model)</span>
          </h2>
          <p className="text-xs text-si-muted">
            Simplified estimate comparing your workload against chip limits.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium text-si-text ${
              isMemoryBound ? 'si-tint-memory' : 'si-tint-calculating'
            }`}
          >
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                isMemoryBound ? 'bg-si-memory' : 'bg-si-calculating'
              }`}
            />
            {isMemoryBound ? 'Waiting for memory' : 'Limited by calculation'}{' '}
            <span className="text-si-muted">
              ({isMemoryBound ? 'Memory-bound' : 'Compute-bound'})
            </span>
          </span>
          <span className="rounded-full border border-si-accent si-tint-accent px-2.5 py-1 text-xs font-medium text-si-text">
            Simplified Estimate
          </span>
        </div>
      </div>

      <div className="h-72 w-full rounded-lg border border-si-border bg-si-bg p-3">
        <Scatter key={theme} data={chartData} options={chartOptions} />
      </div>

      {/* Plain-English gap explanation */}
      <div className="space-y-2.5 rounded-lg border border-si-border bg-si-bg p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-sm font-semibold text-si-text">
            You reach {gapAnalysis.efficiencyPct}% of the ideal ceiling.{' '}
            <span className="text-xs font-normal text-si-muted">
              (efficiency = {(result.efficiency * 100).toFixed(1)}% · simplified estimate)
            </span>
          </div>
        </div>

        {isNearCeiling ? (
          <p className="text-xs text-si-muted">
            Performance is essentially at the simplified roofline ceiling for this workload.
          </p>
        ) : (
          <p className="text-xs text-si-muted">
            Relaxing one assumption at a time in <code className="text-si-text">evaluate()</code>{' '}
            shows how much of the remaining gap each factor explains:
          </p>
        )}

        <ul className="space-y-1.5 text-xs">
          {gapAnalysis.causes.map((cause) => (
            <li
              key={cause.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-si-border bg-si-surface px-3 py-2"
            >
              <div>
                <span className="font-medium text-si-text">{cause.label}</span>{' '}
                <span className="text-si-muted">({cause.jargon})</span>
              </div>
              <div className="font-mono text-si-accent">
                {cause.alreadyIdeal ? (
                  <span className="text-si-muted">Already ideal (+0%)</span>
                ) : cause.recoveredPctPoints < 0.05 ? (
                  <span className="text-si-muted">+0.0% (other limit dominates)</span>
                ) : (
                  <span>
                    +{cause.recoveredPctPoints.toFixed(1)} percentage pts (+
                    {cause.recoveredGFLOPS >= 1000
                      ? cause.recoveredGFLOPS.toLocaleString(undefined, {
                          maximumFractionDigits: 1,
                        })
                      : cause.recoveredGFLOPS.toFixed(1)}{' '}
                    GFLOP/s)
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
