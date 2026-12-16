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
          borderColor: '#38bdf8',
          backgroundColor: 'rgba(56, 189, 248, 0.2)',
          borderWidth: 2.5,
          pointRadius: 0,
          pointHoverRadius: 4,
          tension: 0,
        },
        {
          label: 'Amdahl-limited ceiling',
          data: amdahlLine,
          showLine: true,
          borderColor: '#fbbf24',
          backgroundColor: 'rgba(251, 191, 36, 0.2)',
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
          borderColor: '#34d399',
          backgroundColor: '#34d399',
          pointRadius: 7,
          pointHoverRadius: 9,
        },
      ],
    };
  }, [chip, result]);

  const chartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: {
          position: 'top',
          labels: {
            color: '#e2e8f0',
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
            color: '#cbd5e1',
            font: { size: 12 },
          },
          ticks: {
            color: '#94a3b8',
            callback: (val) => formatAxisTick(Number(val)),
          },
          grid: { color: 'rgba(148, 163, 184, 0.12)' },
        },
        y: {
          type: 'logarithmic',
          title: {
            display: true,
            text: 'Speed — GFLOP/s (log scale)',
            color: '#cbd5e1',
            font: { size: 12 },
          },
          ticks: {
            color: '#94a3b8',
            callback: (val) => formatAxisTick(Number(val)),
          },
          grid: { color: 'rgba(148, 163, 184, 0.12)' },
        },
      },
    }),
    [chartData.minAI, chartData.maxAI]
  );

  const isNearCeiling = gapAnalysis.efficiencyPct >= 99;

  return (
    <section
      aria-label="Roofline chart and gap explanation"
      className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-white">
            Speed Ceiling Chart{' '}
            <span className="text-xs font-normal text-slate-400">(Roofline model)</span>
          </h2>
          <p className="text-xs text-slate-400">
            Simplified estimate comparing your workload against chip limits.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full border px-3 py-1 text-xs font-medium ${
              isMemoryBound
                ? 'border-purple-400/40 bg-purple-500/15 text-purple-200'
                : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
            }`}
          >
            {isMemoryBound ? 'Waiting for memory' : 'Limited by calculation'}{' '}
            <span className="opacity-75">
              ({isMemoryBound ? 'Memory-bound' : 'Compute-bound'})
            </span>
          </span>
          <span className="rounded-full border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-200">
            Simplified Estimate
          </span>
        </div>
      </div>

      <div className="h-72 w-full rounded-lg border border-slate-800 bg-slate-950/70 p-3">
        <Scatter data={chartData} options={chartOptions} />
      </div>

      {/* Plain-English gap explanation */}
      <div className="space-y-2.5 rounded-lg border border-slate-800 bg-slate-950/70 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-sm font-semibold text-white">
            You reach {gapAnalysis.efficiencyPct}% of the ideal ceiling.{' '}
            <span className="text-xs font-normal text-slate-400">
              (efficiency = {(result.efficiency * 100).toFixed(1)}% · simplified estimate)
            </span>
          </div>
        </div>

        {isNearCeiling ? (
          <p className="text-xs text-slate-300">
            Performance is essentially at the simplified roofline ceiling for this workload.
          </p>
        ) : (
          <p className="text-xs text-slate-300">
            Relaxing one assumption at a time in <code className="text-slate-200">evaluate()</code>{' '}
            shows how much of the remaining gap each factor explains:
          </p>
        )}

        <ul className="space-y-1.5 text-xs">
          {gapAnalysis.causes.map((cause) => (
            <li
              key={cause.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800/80 bg-slate-900/50 px-3 py-2"
            >
              <div>
                <span className="font-medium text-slate-200">{cause.label}</span>{' '}
                <span className="text-slate-400">({cause.jargon})</span>
              </div>
              <div className="font-mono text-sky-300">
                {cause.alreadyIdeal ? (
                  <span className="text-slate-400">Already ideal (+0%)</span>
                ) : cause.recoveredPctPoints < 0.05 ? (
                  <span className="text-slate-400">+0.0% (other limit dominates)</span>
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
