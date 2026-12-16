import React, { useMemo } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import workloads from '../../data/workloads.json';
import { buildValidationReport } from './validationReport.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const measuredModules = import.meta.glob('../../data/measured.json', {
  eager: true,
});

function loadMeasuredData() {
  const mod = measuredModules['../../data/measured.json'];
  if (!mod) return null;
  return mod.default ?? mod;
}

function formatTimeMs(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return '—';
  if (seconds < 0.001) return `${(seconds * 1e6).toFixed(1)} µs`;
  return `${(seconds * 1000).toFixed(2)} ms`;
}

function formatPctError(err) {
  if (err == null || !Number.isFinite(err)) return '—';
  const sign = err > 0 ? '+' : '';
  return `${sign}${err.toFixed(1)}%`;
}

/**
 * Real-Machine Validation View.
 */
export default function ValidationView() {
  const measured = useMemo(() => loadMeasuredData(), []);

  const report = useMemo(() => {
    if (!measured) return null;
    return buildValidationReport(measured);
  }, [measured]);

  if (!report) {
    return (
      <section className="mx-auto max-w-3xl space-y-4 rounded-2xl border border-amber-500/40 bg-slate-900/80 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-white">
            Run the benchmark first
          </h2>
          <span className="rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-200">
            No data/measured.json found
          </span>
        </div>
        <p className="text-sm text-slate-300">
          ChipScope compares its simplified roofline and cache predictions against
          real NumPy timings recorded on your machine. Run the benchmark script
          locally to generate <code className="text-sky-300">data/measured.json</code>:
        </p>
        <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-sky-200">
{`pip install numpy
python validation/benchmark.py`}
        </pre>
        <p className="text-xs text-amber-200/90">
          Tip: Close other heavy programs while running the benchmark so timings stay consistent.
        </p>
      </section>
    );
  }

  const matmulBarData = {
    labels: report.matmulRows.map((r) =>
      r.isCalibrationPoint ? `${r.n}×${r.n} (calibration point)` : `${r.n}×${r.n}`
    ),
    datasets: [
      {
        label: 'Predicted time (ms, simplified estimate)',
        data: report.matmulRows.map((r) => r.predictedSeconds * 1000),
        backgroundColor: report.matmulRows.map((r) =>
          r.isCalibrationPoint
            ? 'rgba(148, 163, 184, 0.75)'
            : 'rgba(56, 189, 248, 0.8)'
        ),
      },
      {
        label: 'Measured median time (ms)',
        data: report.matmulRows.map((r) => (r.measuredSeconds ?? 0) * 1000),
        backgroundColor: report.matmulRows.map((r) =>
          r.isCalibrationPoint
            ? 'rgba(251, 191, 36, 0.75)'
            : 'rgba(52, 211, 153, 0.8)'
        ),
      },
    ],
  };

  const cacheBarData = {
    labels: ['Column vs. Row Slowdown Ratio'],
    datasets: [
      {
        label: 'Predicted ratio (cache.js, simplified estimate)',
        data: [report.cacheComparison.predictedRatio],
        backgroundColor: 'rgba(167, 139, 250, 0.8)',
      },
      {
        label: 'Measured ratio (4096×4096 float64)',
        data: [report.cacheComparison.measuredRatio],
        backgroundColor: 'rgba(251, 191, 36, 0.8)',
      },
    ],
  };

  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: {
      legend: {
        labels: { color: '#e2e8f0', font: { size: 11 } },
      },
    },
    scales: {
      x: {
        ticks: { color: '#94a3b8' },
        grid: { color: 'rgba(148, 163, 184, 0.1)' },
      },
      y: {
        beginAtZero: true,
        ticks: { color: '#94a3b8' },
        grid: { color: 'rgba(148, 163, 184, 0.12)' },
      },
    },
  };

  return (
    <div className="space-y-6">
      {/* Calibration & Machine Info */}
      <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Real-Machine Validation{' '}
              <span className="text-xs font-normal text-slate-400">
                (Matched definitions from data/workloads.json)
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              Calibrated from largest matrix multiply &amp; memory copy; smaller sizes and cache ratio are predictions.
            </p>
          </div>
          <span className="rounded-full border border-sky-500/40 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-200">
            Simplified Estimate
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <div className="text-slate-400">Calibrated peak speed</div>
            <div className="mt-1 font-mono text-base font-semibold text-sky-300">
              {report.calibratedPeakGFLOPS.toFixed(1)} GFLOP/s
            </div>
            <div className="text-[11px] text-slate-400">From 2048×2048 matmul</div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <div className="text-slate-400">Calibrated memory bandwidth</div>
            <div className="mt-1 font-mono text-base font-semibold text-purple-300">
              {report.calibratedBandwidthGBs.toFixed(1)} GB/s
            </div>
            <div className="text-[11px] text-slate-400">From 256 MB copy</div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <div className="text-slate-400">Measured machine</div>
            <div className="mt-1 font-medium text-slate-100">
              {report.machine.cpu}
            </div>
            <div className="text-[11px] text-slate-400">
              {report.machine.logicalCores} logical cores · NumPy {report.machine.numpyVersion}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <div className="text-slate-400">BLAS threads</div>
            <div className="mt-1 font-mono text-base font-semibold text-slate-100">
              {report.machine.blasThreads ?? 'Auto / undetected'}
            </div>
            <div className="text-[11px] text-slate-400">Multithreaded BLAS</div>
          </div>
        </div>

        <p className="text-xs text-slate-400">{report.machine.blasNote}</p>
      </section>

      {/* Predicted vs Measured Table */}
      <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <h3 className="text-sm font-semibold text-white">
          Predicted vs. Measured Time (Matrix Multiply &amp; Memory Copy)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-4">Workload</th>
                <th className="py-2 pr-4">Predicted (simplified estimate)</th>
                <th className="py-2 pr-4">Measured (median)</th>
                <th className="py-2">Percentage error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {report.matmulRows.map((row) => (
                <tr key={row.id}>
                  <td className="py-2.5 pr-4 font-medium text-slate-200">
                    {row.name}{' '}
                    {row.isCalibrationPoint && (
                      <span className="ml-1 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                        calibration point
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-sky-300">
                    {formatTimeMs(row.predictedSeconds)}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-emerald-300">
                    {formatTimeMs(row.measuredSeconds)}
                  </td>
                  <td className="py-2.5 font-mono text-amber-300">
                    {formatPctError(row.pctError)}
                  </td>
                </tr>
              ))}
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-200">
                  {report.triadRow.name}{' '}
                  <span className="ml-1 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                    calibration point
                  </span>
                </td>
                <td className="py-2.5 pr-4 font-mono text-sky-300">
                  {formatTimeMs(report.triadRow.predictedSeconds)}
                </td>
                <td className="py-2.5 pr-4 font-mono text-emerald-300">
                  {formatTimeMs(report.triadRow.measuredSeconds)}
                </td>
                <td className="py-2.5 font-mono text-amber-300">
                  {formatPctError(report.triadRow.pctError)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Cache ratio comparison */}
      <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">
            Cache Traversal Slowdown Ratio (Column vs. Row)
          </h3>
          <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
            Ratio comparison only · Simplified estimate
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <div className="text-slate-400">Predicted ratio (cache.js)</div>
            <div className="mt-1 font-mono text-lg font-semibold text-purple-300">
              {report.cacheComparison.predictedRatio.toFixed(2)}x
            </div>
            <div className="text-[11px] text-slate-400">
              {report.cacheComparison.simGridNote}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <div className="text-slate-400">Measured ratio (4096×4096)</div>
            <div className="mt-1 font-mono text-lg font-semibold text-amber-300">
              {report.cacheComparison.measuredRatio.toFixed(2)}x
            </div>
            <div className="text-[11px] text-slate-400">
              Median column time / median row time
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <div className="text-slate-400">Ratio error</div>
            <div className="mt-1 font-mono text-lg font-semibold text-slate-100">
              {formatPctError(report.cacheComparison.pctError)}
            </div>
            <div className="text-[11px] text-slate-400">Reported honestly</div>
          </div>
        </div>
      </section>

      {/* Bar charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <h3 className="text-sm font-semibold text-white">
            Predicted vs. Measured Matrix Multiply Time (ms)
          </h3>
          <div className="h-64 w-full rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <Bar data={matmulBarData} options={barOptions} />
          </div>
          <p className="text-[11px] text-slate-400">
            Note: 2048×2048 is the calibration point (highlighted separately), not an independent prediction.
          </p>
        </section>

        <section className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <h3 className="text-sm font-semibold text-white">
            Predicted vs. Measured Cache Slowdown Ratio
          </h3>
          <div className="h-64 w-full rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <Bar data={cacheBarData} options={barOptions} />
          </div>
        </section>
      </div>

      {/* Plain-English error explanation */}
      <section className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-950/15 p-5 text-xs text-slate-200">
        <h3 className="text-sm font-semibold text-amber-200">
          Why Predicted and Measured Numbers Differ
        </h3>
        <p className="leading-relaxed">
          Large percentage errors here are expected and reported honestly without tuning.
          For small matrices, the model predicts a shorter time than measured (it is too
          optimistic), and the percentage error shrinks as matrix size grows toward the
          calibration point. The main causes are: (1) fixed per-call overhead from
          Python, NumPy, and BLAS dispatch, (2) multithreaded BLAS startup and
          synchronization overhead, (3) too little work to keep all cores busy at small
          sizes, and (4) turbo frequency shifts, cache effects, and hardware prefetchers.
        </p>
        <p className="text-slate-400">
          Shared bytes assumptions: {workloads.matmuls[0].bytesAssumption}
        </p>
      </section>
    </div>
  );
}
