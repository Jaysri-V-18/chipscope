import React, { useEffect, useMemo, useState } from 'react';
import coefficients from '../../data/coefficients.json';
import { simulateWarp } from '../model/warp.js';

/**
 * Interactive 32-lane GPU SIMT warp divergence visualizer.
 */
export default function WarpView() {
  const warpCfg = coefficients.warp;
  const { defaults, ranges } = warpCfg;

  const [ifPercent, setIfPercent] = useState(defaults.ifPercent);
  const [ifBranchCycles, setIfBranchCycles] = useState(defaults.ifBranchCycles);
  const [elseBranchCycles, setElseBranchCycles] = useState(defaults.elseBranchCycles);

  const [cycle, setCycle] = useState(1);
  const [isPlaying, setIsPlaying] = useState(true);

  const sim = useMemo(
    () => simulateWarp({ ifPercent, ifBranchCycles, elseBranchCycles }),
    [ifPercent, ifBranchCycles, elseBranchCycles]
  );

  useEffect(() => {
    setCycle(1);
  }, [ifPercent, ifBranchCycles, elseBranchCycles]);

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = setTimeout(() => {
      setCycle((prev) => (prev >= sim.totalCycles ? 1 : prev + 1));
    }, 260);
    return () => clearTimeout(timer);
  }, [isPlaying, cycle, sim.totalCycles]);

  const currentPhase = useMemo(() => {
    if (sim.activeLanesIf === sim.warpSize) return 'if';
    if (sim.activeLanesElse === sim.warpSize) return 'else';
    return cycle <= sim.ifBranchCycles ? 'if' : 'else';
  }, [sim, cycle]);

  const activeNowCount =
    currentPhase === 'if' ? sim.activeLanesIf : sim.activeLanesElse;
  const livePhasePct = Math.round((activeNowCount / sim.warpSize) * 100);

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-xl border border-si-border bg-si-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-si-text">
              GPU Lockstep Execution{' '}
              <span className="text-xs font-normal text-si-muted">
                (32-lane warp divergence)
              </span>
            </h2>
            <p className="mt-1 text-sm text-si-accent">
              GPUs run lanes in lockstep, so a split decision makes half the lanes wait.
            </p>
          </div>
          <span className="rounded-full border border-si-accent si-tint-accent px-3 py-1 text-xs font-medium text-si-text">
            Simplified Estimate
          </span>
        </div>

        {/* Controls */}
        <div className="grid grid-cols-1 gap-4 pt-1 md:grid-cols-3">
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="warp-if-percent"
                className="text-xs font-medium text-si-text"
              >
                Lanes taking &ldquo;if&rdquo; branch
              </label>
              <span className="font-mono text-xs text-si-accent">
                {ifPercent}% ({sim.activeLanesIf} / {sim.warpSize} lanes)
              </span>
            </div>
            <input
              id="warp-if-percent"
              type="range"
              min={ranges.ifPercent.min}
              max={ranges.ifPercent.max}
              step={ranges.ifPercent.step}
              value={ifPercent}
              onChange={(e) => setIfPercent(Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="warp-if-cycles"
              className="block text-xs font-medium text-si-text"
            >
              &ldquo;if&rdquo; branch length{' '}
              <span className="text-[11px] font-normal text-si-muted">(cycles)</span>
            </label>
            <input
              id="warp-if-cycles"
              type="number"
              min={ranges.branchCycles.min}
              max={ranges.branchCycles.max}
              value={ifBranchCycles}
              onChange={(e) =>
                setIfBranchCycles(
                  Math.max(
                    ranges.branchCycles.min,
                    Math.min(ranges.branchCycles.max, Number(e.target.value) || 1)
                  )
                )
              }
              className="w-full rounded-lg border border-si-border bg-si-bg px-3 py-1.5 font-mono text-xs text-si-text focus:border-si-accent"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="warp-else-cycles"
              className="block text-xs font-medium text-si-text"
            >
              &ldquo;else&rdquo; branch length{' '}
              <span className="text-[11px] font-normal text-si-muted">(cycles)</span>
            </label>
            <input
              id="warp-else-cycles"
              type="number"
              min={ranges.branchCycles.min}
              max={ranges.branchCycles.max}
              value={elseBranchCycles}
              onChange={(e) =>
                setElseBranchCycles(
                  Math.max(
                    ranges.branchCycles.min,
                    Math.min(ranges.branchCycles.max, Number(e.target.value) || 1)
                  )
                )
              }
              className="w-full rounded-lg border border-si-border bg-si-bg px-3 py-1.5 font-mono text-xs text-si-text focus:border-si-accent"
            />
          </div>
        </div>
      </section>

      {/* 32-lane visualization */}
      <section className="space-y-4 rounded-xl border border-si-border bg-si-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="rounded-full border border-si-accent si-tint-accent px-3 py-1 text-xs font-semibold text-si-text">
              {currentPhase === 'if'
                ? 'Running "if" branch'
                : 'Running "else" branch'}
            </span>
            <span className="font-mono text-xs text-si-muted">
              Cycle {cycle} of {sim.totalCycles} · {activeNowCount}/{sim.warpSize} active ({livePhasePct}%)
            </span>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="rounded-lg border border-si-accent si-tint-accent px-3 py-1.5 text-xs font-semibold text-si-text hover:opacity-90"
            >
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => {
                setCycle(1);
                setIsPlaying(true);
              }}
              className="rounded-lg border border-si-border bg-si-bg px-3 py-1.5 text-xs text-si-text hover:border-si-accent"
            >
              Replay
            </button>
          </div>
        </div>

        {/* 32 lane squares */}
        <div className="grid grid-cols-8 gap-2 rounded-xl border border-si-border bg-si-bg p-4 sm:grid-cols-16">
          {Array.from({ length: sim.warpSize }, (_, idx) => {
            const takesIf = idx < sim.activeLanesIf;
            const isActive = currentPhase === 'if' ? takesIf : !takesIf;

            const squareClass = isActive
              ? 'border-si-accent bg-si-accent text-si-accent-contrast font-semibold shadow-sm'
              : 'border-si-border bg-si-surface-muted text-si-muted';

            return (
              <div
                key={idx}
                className={`flex aspect-square flex-col items-center justify-center rounded-md border text-[10px] font-mono transition-all duration-150 ${squareClass}`}
                title={`Lane ${idx}: ${takesIf ? '"if" branch' : '"else" branch'} (${
                  isActive ? 'active' : 'waiting'
                })`}
              >
                <span>{idx}</span>
                <span className="text-[8px] uppercase">
                  {takesIf ? 'if' : 'el'}
                </span>
              </div>
            );
          })}
        </div>

        {/* Cycle timeline bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-[11px] text-si-muted">
            <span>
              Timeline ({sim.diverged ? 'diverged: if then else' : 'no divergence: single branch'})
            </span>
            <span>
              {sim.activeLanesIf} &ldquo;if&rdquo; lanes · {sim.activeLanesElse} &ldquo;else&rdquo; lanes
            </span>
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-si-surface-muted">
            {(sim.diverged || sim.activeLanesIf === sim.warpSize) && (
              <div
                style={{
                  width: `${(sim.ifBranchCycles / sim.totalCycles) * 100}%`,
                }}
                className={`transition-colors ${
                  currentPhase === 'if' ? 'bg-si-accent' : 'bg-si-surface-muted'
                }`}
              />
            )}
            {(sim.diverged || sim.activeLanesElse === sim.warpSize) && (
              <div
                style={{
                  width: `${(sim.elseBranchCycles / sim.totalCycles) * 100}%`,
                }}
                className={`transition-colors ${
                  currentPhase === 'else' ? 'bg-si-accent' : 'bg-si-surface-muted'
                }`}
              />
            )}
          </div>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-si-border bg-si-bg p-3">
            <div className="text-xs text-si-muted">
              Active worker share (utilization)
            </div>
            <div className="mt-1 font-mono text-xl font-semibold text-si-accent">
              {sim.utilization.toFixed(1)}%
            </div>
            <div className="text-[10px] text-si-muted">Simplified estimate</div>
          </div>

          <div className="rounded-lg border border-si-border bg-si-bg p-3">
            <div className="text-xs text-si-muted">
              Slowdown vs. no split (slowdownFactor)
            </div>
            <div className="mt-1 font-mono text-xl font-semibold text-si-winner">
              {sim.slowdownFactor.toFixed(2)}x
            </div>
            <div className="text-[10px] text-si-muted">Simplified estimate</div>
          </div>

          <div className="rounded-lg border border-si-border bg-si-bg p-3">
            <div className="text-xs text-si-muted">Total warp cycles</div>
            <div className="mt-1 font-mono text-xl font-semibold text-si-text">
              {sim.totalCycles}
            </div>
            <div className="text-[10px] text-si-muted">
              Baseline: {sim.noDivergenceCycles} cycles
            </div>
          </div>

          <div className="rounded-lg border border-si-border bg-si-bg p-3">
            <div className="text-xs text-si-muted">Lanes per branch</div>
            <div className="mt-1 font-mono text-base font-semibold text-si-text">
              <span className="text-si-accent">{sim.activeLanesIf} if</span>
              <span className="text-si-muted"> / </span>
              <span className="text-si-muted">{sim.activeLanesElse} else</span>
            </div>
            <div className="text-[10px] text-si-muted">Sum = {sim.warpSize}</div>
          </div>
        </div>
      </section>

      {/* Assumptions & Disclaimer */}
      <aside className="space-y-1.5 rounded-xl border border-si-winner si-tint-winner p-4 text-xs text-si-text">
        <p className="font-medium text-si-text">
          Simplified model: real GPUs have more complex scheduling and can sometimes reduce the cost of divergence.
        </p>
        <p className="text-si-muted">
          Assumption: when lanes split, the no-divergence baseline uses the longer branch (max of &ldquo;if&rdquo; and &ldquo;else&rdquo; cycles).
        </p>
      </aside>
    </div>
  );
}
