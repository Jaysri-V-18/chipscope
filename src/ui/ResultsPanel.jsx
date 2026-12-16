import React from 'react';

function formatNumber(val, decimals = 2) {
  if (!Number.isFinite(val)) return '—';
  if (val >= 1000) return val.toLocaleString(undefined, { maximumFractionDigits: 1 });
  return val.toFixed(decimals);
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  if (seconds < 0.001) return `${(seconds * 1e6).toFixed(1)} µs`;
  if (seconds < 1) return `${(seconds * 1000).toFixed(2)} ms`;
  return `${seconds.toFixed(3)} s`;
}

function MetricCard({ title, jargon, value, unit }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs font-medium text-slate-200">{title}</div>
          <div className="text-[11px] text-slate-400">{jargon}</div>
        </div>
        <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
          Simplified estimate
        </span>
      </div>
      <div className="mt-2 font-mono text-xl font-semibold text-white">
        {value}{' '}
        {unit && <span className="text-xs font-normal text-slate-400">{unit}</span>}
      </div>
    </div>
  );
}

/**
 * Displays the direct numerical outputs of evaluate() with plain-English labels first
 * and simplified-estimate labelling throughout.
 */
export default function ResultsPanel({ result, workload, overlapMode = 'ideal' }) {
  const isMemoryBound = result.bound === 'memory';
  const isIdealOverlap = overlapMode === 'ideal';
  const computePct = Math.round(result.computeShare * 100);
  const memoryPct = 100 - computePct;
  const computeBusyPct = Math.round(result.computeBusy * 100);
  const memoryBusyPct = Math.round(result.memoryBusy * 100);

  return (
    <section
      aria-label="Simplified performance estimates"
      className="space-y-5 rounded-xl border border-slate-800 bg-slate-900/70 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-white">
            Estimated Performance
          </h2>
          <p className="text-xs text-slate-400">
            All numbers below are simplified educational estimates from{' '}
            <code className="text-slate-300">evaluate()</code>.
          </p>
        </div>
        <span className="rounded-full border border-sky-500/40 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-200">
          Simplified Estimate
        </span>
      </div>

      {/* Main bottleneck callout: Plain English first, jargon second */}
      <div
        className={`rounded-xl border p-4 ${
          isMemoryBound
            ? 'border-purple-500/40 bg-purple-950/25'
            : 'border-emerald-500/40 bg-emerald-950/25'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs uppercase tracking-wide text-slate-300">
            Main Bottleneck (Simplified Estimate)
          </span>
          <span className="text-xs text-slate-400">
            {isMemoryBound ? 'Memory-bound' : 'Compute-bound'}
          </span>
        </div>
        <div className="mt-1 text-xl font-bold text-white">
          {isMemoryBound ? 'Waiting for memory' : 'Limited by calculation'}
        </div>
        <p className="mt-1 text-xs text-slate-300">
          {isMemoryBound
            ? 'Fetching data from memory takes longer than doing the math.'
            : 'Doing the math takes at least as long as fetching the data from memory.'}
        </p>
      </div>

      {/* How busy each part is (ideal) OR Where the time goes (none) */}
      {isIdealOverlap ? (
        <div className="space-y-3 rounded-lg border border-slate-800 bg-slate-950/70 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-sm font-medium text-slate-200">
              How busy each part is{' '}
              <span className="text-xs font-normal text-slate-400">
                (computeBusy &amp; memoryBusy — simplified estimate)
              </span>
            </span>
            <span className="text-xs text-slate-400">
              {isMemoryBound ? 'memory-bound' : 'compute-bound'}
            </span>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs font-medium text-slate-200">
              <span>Calculating units busy {computeBusyPct}%</span>
              <span className="font-mono text-slate-400">
                {formatDuration(result.computeTime)}
              </span>
            </div>
            <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                style={{ width: `${computeBusyPct}%` }}
                className="h-full rounded-full bg-emerald-500 transition-all"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs font-medium text-slate-200">
              <span>Memory busy {memoryBusyPct}%</span>
              <span className="font-mono text-slate-400">
                {formatDuration(result.memoryTime)}
              </span>
            </div>
            <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                style={{ width: `${memoryBusyPct}%` }}
                className="h-full rounded-full bg-purple-500 transition-all"
              />
            </div>
          </div>

          <p className="text-xs text-slate-300">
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
        <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-sm font-medium text-slate-200">
              Where the time goes{' '}
              <span className="text-xs font-normal text-slate-400">
                (if compute and memory do not overlap — simplified estimate)
              </span>
            </span>
            <span className="font-mono text-xs font-semibold text-slate-100">
              Calculating {computePct}% | Waiting for memory {memoryPct}%
            </span>
          </div>
          <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              style={{ width: `${computePct}%` }}
              className="bg-emerald-500 transition-all"
              title={`Calculating: ${computePct}%`}
            />
            <div
              style={{ width: `${memoryPct}%` }}
              className="bg-purple-500 transition-all"
              title={`Waiting for memory: ${memoryPct}%`}
            />
          </div>
          <div className="flex justify-between text-xs text-slate-300">
            <span>
              <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-emerald-500" />
              Calculating: {computePct}% ({formatDuration(result.computeTime)})
            </span>
            <span>
              <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-purple-500" />
              Waiting for memory: {memoryPct}% ({formatDuration(result.memoryTime)})
            </span>
          </div>
        </div>
      )}

      {/* All evaluate() numeric outputs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <MetricCard
          title="Estimated speed"
          jargon="achievedGFLOPS"
          value={formatNumber(result.achievedGFLOPS)}
          unit="GFLOP/s"
        />
        <MetricCard
          title="Estimated total time"
          jargon="timeSeconds"
          value={formatDuration(result.timeSeconds)}
          unit={`(${result.timeSeconds.toExponential(2)} s)`}
        />
        <MetricCard
          title="Time doing math"
          jargon="computeTime"
          value={formatDuration(result.computeTime)}
          unit={isIdealOverlap ? `(${computeBusyPct}% busy)` : `(${computePct}% of total)`}
        />
        <MetricCard
          title="Time waiting for memory"
          jargon="memoryTime"
          value={formatDuration(result.memoryTime)}
          unit={isIdealOverlap ? `(${memoryBusyPct}% busy)` : `(${memoryPct}% of total)`}
        />
        <MetricCard
          title="Theoretical maximum speed"
          jargon="peakGFLOPS"
          value={formatNumber(result.peakGFLOPS)}
          unit="GFLOP/s"
        />
        <MetricCard
          title="Speed limit after serial work"
          jargon="amdahlCeilingGFLOPS"
          value={formatNumber(result.amdahlCeilingGFLOPS)}
          unit="GFLOP/s"
        />
        <MetricCard
          title="Roofline speed limit"
          jargon="roofUpperBoundGFLOPS"
          value={formatNumber(result.roofUpperBoundGFLOPS)}
          unit="GFLOP/s"
        />
        <MetricCard
          title="Share of roofline limit reached"
          jargon="efficiency"
          value={`${(result.efficiency * 100).toFixed(1)}%`}
          unit={`(${result.efficiency.toFixed(3)})`}
        />
        <MetricCard
          title="Math done per byte moved"
          jargon="arithmeticIntensity"
          value={formatNumber(result.arithmeticIntensity)}
          unit="FLOP/byte"
        />
        <MetricCard
          title="Memory-to-math balance point"
          jargon="ridgePoint"
          value={formatNumber(result.ridgePoint)}
          unit="FLOP/byte"
        />
      </div>

      <div className="rounded-lg border border-slate-800/80 bg-slate-950/40 px-3.5 py-2.5 text-xs text-slate-400">
        Task inputs (illustrative): {(workload.flops / 1e9).toFixed(1)} GFLOP total math ·{' '}
        {(workload.bytesMoved / 1e9).toFixed(1)} GB moved ·{' '}
        {Math.round(workload.parallelFraction * 100)}% parallelizable
      </div>
    </section>
  );
}
