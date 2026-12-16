import React, { useEffect, useMemo, useState } from 'react';
import coefficients from '../../data/coefficients.json';
import {
  averageMemoryAccessTime,
  predictedSlowdownRatio,
  simulateWithTrace,
  traversalAddresses,
} from '../model/cache.js';

function buildGridStates(rows, cols, trace, stepCount, order) {
  const cells = Array.from({ length: rows * cols }, () => null);
  let hits = 0;
  let misses = 0;

  const limit = Math.min(stepCount, trace.length);
  for (let i = 0; i < limit; i += 1) {
    const isHit = trace[i];
    if (isHit) hits += 1;
    else misses += 1;

    const r = order === 'row' ? Math.floor(i / cols) : i % rows;
    const c = order === 'row' ? i % cols : Math.floor(i / rows);
    cells[r * cols + c] = { hit: isHit, isCurrent: i === limit - 1 };
  }

  const hitRate = limit > 0 ? hits / limit : 0;
  const amat = limit > 0 ? averageMemoryAccessTime(hitRate) : null;

  return { cells, hits, misses, hitRate, amat, visited: limit };
}

function TraversalGrid({ title, subtitle, rows, cols, state, totalSteps }) {
  return (
    <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">{title}</h3>
          <p className="text-xs text-slate-400">{subtitle}</p>
        </div>
        <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
          Simplified estimate
        </span>
      </div>

      {/* 16x16 grid */}
      <div
        className="grid gap-0.5 rounded-lg border border-slate-800 bg-slate-950 p-2"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {state.cells.map((cell, idx) => {
          let cellClass = 'bg-slate-800/70';
          if (cell) {
            cellClass = cell.hit ? 'bg-emerald-500' : 'bg-rose-500';
            if (cell.isCurrent) {
              cellClass += ' ring-2 ring-white';
            }
          }
          return (
            <div
              key={idx}
              className={`aspect-square rounded-[2px] transition-colors duration-100 ${cellClass}`}
            />
          );
        })}
      </div>

      {/* Live metrics */}
      <div className="grid grid-cols-3 gap-2 text-xs">
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
          <div className="text-[11px] text-slate-400">Live hit rate</div>
          <div className="font-mono text-base font-semibold text-white">
            {(state.hitRate * 100).toFixed(1)}%
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
          <div className="text-[11px] text-slate-400">
            Avg. access time (AMAT)
          </div>
          <div className="font-mono text-base font-semibold text-white">
            {state.amat != null ? `${state.amat.toFixed(1)} cyc` : '—'}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
          <div className="text-[11px] text-slate-400">Hits / Misses</div>
          <div className="font-mono text-sm font-semibold">
            <span className="text-emerald-400">{state.hits}</span>
            <span className="text-slate-500"> / </span>
            <span className="text-rose-400">{state.misses}</span>
            <span className="block text-[10px] font-normal text-slate-400">
              {state.visited}/{totalSteps} steps
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Interactive 2D array traversal cache simulator view.
 */
export default function CacheView() {
  const cfg = coefficients.cache;
  const { defaults, options, timing } = cfg;
  const rows = defaults.rows;
  const cols = defaults.cols;
  const elementBytes = defaults.elementBytes;
  const totalSteps = rows * cols;

  const [cacheSizeBytes, setCacheSizeBytes] = useState(defaults.cacheSizeBytes);
  const [associativity, setAssociativity] = useState(defaults.associativity);
  const [blockSizeBytes, setBlockSizeBytes] = useState(defaults.blockSizeBytes);

  const [step, setStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speedMs, setSpeedMs] = useState(35);

  const config = useMemo(
    () => ({ cacheSizeBytes, associativity, blockSizeBytes }),
    [cacheSizeBytes, associativity, blockSizeBytes]
  );

  // Ensure valid set count (>= 1) when user changes cache size, associativity, or block size
  const handleSelectCacheSize = (newSize) => {
    setCacheSizeBytes(newSize);
    let nextAssoc = associativity;
    let nextBlock = blockSizeBytes;
    if (nextAssoc * nextBlock > newSize) {
      nextBlock = Math.min(
        nextBlock,
        Math.max(elementBytes, newSize / nextAssoc)
      );
      if (!Number.isInteger(newSize / (nextAssoc * nextBlock))) {
        nextAssoc = 1;
        nextBlock = Math.min(nextBlock, newSize);
      }
      setAssociativity(nextAssoc);
      setBlockSizeBytes(nextBlock);
    }
    setStep(0);
    setIsPlaying(true);
  };

  const handleSelectAssociativity = (newAssoc) => {
    setAssociativity(newAssoc);
    if (newAssoc * blockSizeBytes > cacheSizeBytes) {
      const validBlocks = options.blockSizesBytes.filter(
        (b) => b * newAssoc <= cacheSizeBytes
      );
      if (validBlocks.length > 0) {
        setBlockSizeBytes(validBlocks[validBlocks.length - 1]);
      }
    }
    setStep(0);
    setIsPlaying(true);
  };

  const handleSelectBlockSize = (newBlock) => {
    setBlockSizeBytes(newBlock);
    if (associativity * newBlock > cacheSizeBytes) {
      const validAssocs = options.associativities.filter(
        (a) => a * newBlock <= cacheSizeBytes
      );
      if (validAssocs.length > 0) {
        setAssociativity(validAssocs[validAssocs.length - 1]);
      }
    }
    setStep(0);
    setIsPlaying(true);
  };

  const rowAddresses = useMemo(
    () => traversalAddresses(rows, cols, elementBytes, 'row'),
    [rows, cols, elementBytes]
  );
  const colAddresses = useMemo(
    () => traversalAddresses(rows, cols, elementBytes, 'column'),
    [rows, cols, elementBytes]
  );

  const rowSim = useMemo(
    () => simulateWithTrace(rowAddresses, config),
    [rowAddresses, config]
  );
  const colSim = useMemo(
    () => simulateWithTrace(colAddresses, config),
    [colAddresses, config]
  );

  const slowdown = useMemo(
    () => predictedSlowdownRatio(rows, cols, config),
    [rows, cols, config]
  );

  useEffect(() => {
    if (!isPlaying) return undefined;
    if (step >= totalSteps) {
      setIsPlaying(false);
      return undefined;
    }
    const timer = setTimeout(() => {
      setStep((s) => Math.min(totalSteps, s + 1));
    }, speedMs);
    return () => clearTimeout(timer);
  }, [isPlaying, step, totalSteps, speedMs]);

  const rowState = useMemo(
    () => buildGridStates(rows, cols, rowSim.trace, step, 'row'),
    [rows, cols, rowSim.trace, step]
  );
  const colState = useMemo(
    () => buildGridStates(rows, cols, colSim.trace, step, 'column'),
    [rows, cols, colSim.trace, step]
  );

  return (
    <div className="space-y-6">
      <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Memory Layout &amp; Cache Explorer{' '}
              <span className="text-xs font-normal text-slate-400">
                ({rows}×{cols} array = {rows * cols * elementBytes} bytes · LRU set-associative)
              </span>
            </h2>
            <p className="mt-1 text-sm text-sky-200">
              Same data, same work, but walking down columns jumps across memory, so the cache misses more.
            </p>
          </div>
          <span className="rounded-full border border-sky-500/40 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-200">
            Simplified Estimate ({cfg.illustrativeLabel})
          </span>
        </div>

        {/* Cache controls */}
        <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-4">
          <div className="space-y-1">
            <label
              htmlFor="cache-size-select"
              className="block text-xs font-medium text-slate-200"
            >
              Cache size{' '}
              <span className="text-[11px] font-normal text-slate-400">(bytes)</span>
            </label>
            <select
              id="cache-size-select"
              value={cacheSizeBytes}
              onChange={(e) => handleSelectCacheSize(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
            >
              {options.cacheSizesBytes.map((sz) => (
                <option key={sz} value={sz}>
                  {sz} B ({sz / elementBytes} numbers)
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="cache-assoc-select"
              className="block text-xs font-medium text-slate-200"
            >
              Slots per group{' '}
              <span className="text-[11px] font-normal text-slate-400">(associativity)</span>
            </label>
            <select
              id="cache-assoc-select"
              value={associativity}
              onChange={(e) => handleSelectAssociativity(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
            >
              {options.associativities.map((a) => (
                <option
                  key={a}
                  value={a}
                  disabled={a * blockSizeBytes > cacheSizeBytes}
                >
                  {a}-way {a === 1 ? '(direct-mapped)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="cache-block-select"
              className="block text-xs font-medium text-slate-200"
            >
              Chunk size fetched{' '}
              <span className="text-[11px] font-normal text-slate-400">(block size)</span>
            </label>
            <select
              id="cache-block-select"
              value={blockSizeBytes}
              onChange={(e) => handleSelectBlockSize(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
            >
              {options.blockSizesBytes.map((b) => (
                <option
                  key={b}
                  value={b}
                  disabled={associativity * b > cacheSizeBytes}
                >
                  {b} B ({b / elementBytes} numbers/line)
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col justify-end space-y-1">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (step >= totalSteps) setStep(0);
                  setIsPlaying((p) => !p);
                }}
                className="rounded-lg border border-sky-400 bg-sky-500/20 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-500/30"
              >
                {isPlaying ? 'Pause' : step >= totalSteps ? 'Replay' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStep(0);
                }}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-200 hover:border-slate-500"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStep(totalSteps);
                }}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-200 hover:border-slate-500"
              >
                Finish
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3 text-xs text-slate-300">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-sm bg-emerald-500" />
              Hit (fast, already in cache)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-sm bg-rose-500" />
              Miss (slow, fetched from memory)
            </span>
          </div>
          <div className="flex items-center gap-3">
            <label htmlFor="cache-speed" className="text-slate-400">
              Animation speed
            </label>
            <input
              id="cache-speed"
              type="range"
              min={5}
              max={100}
              step={5}
              value={105 - speedMs}
              onChange={(e) => setSpeedMs(105 - Number(e.target.value))}
              className="w-28 accent-sky-400"
            />
          </div>
        </div>
      </section>

      {/* Side-by-side animated grids */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <TraversalGrid
          title="Walking across rows (Row-major)"
          subtitle="Reads neighbors stored right next to each other in memory"
          rows={rows}
          cols={cols}
          state={rowState}
          totalSteps={totalSteps}
        />
        <TraversalGrid
          title="Walking down columns (Column-major)"
          subtitle="Jumps across rows in memory between every single read"
          rows={rows}
          cols={cols}
          state={colState}
          totalSteps={totalSteps}
        />
      </div>

      {/* Predicted slowdown summary */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-5 py-4 text-xs">
        <div>
          <span className="font-semibold text-white">
            Predicted slowdown for column-major vs. row-major (simplified estimate):{' '}
          </span>
          <span className="font-mono text-sm font-bold text-amber-300">
            {slowdown.toFixed(2)}x slower
          </span>
        </div>
        <span className="text-slate-400">
          Illustrative timing constants: hit = {timing.hitTime} cycle, miss penalty ={' '}
          {timing.missPenalty} cycles (from <code className="text-slate-300">coefficients.json</code>).
        </span>
      </section>
    </div>
  );
}
