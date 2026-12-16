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
    <div className="space-y-3 rounded-xl border border-si-border bg-si-surface p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-si-text">{title}</h3>
          <p className="text-xs text-si-muted">{subtitle}</p>
        </div>
        <span className="rounded bg-si-surface-muted px-2 py-0.5 text-[10px] text-si-muted">
          Simplified estimate
        </span>
      </div>

      {/* 16x16 grid */}
      <div
        className="grid gap-0.5 rounded-lg border border-si-border bg-si-bg p-2"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {state.cells.map((cell, idx) => {
          let cellClass = 'bg-si-surface-muted';
          if (cell) {
            cellClass = cell.hit ? 'bg-si-success' : 'bg-si-danger';
            if (cell.isCurrent) {
              cellClass += ' ring-2 ring-[var(--si-text)]';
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
        <div className="rounded-lg border border-si-border bg-si-bg p-2.5">
          <div className="text-[11px] text-si-muted">Live hit rate</div>
          <div className="font-mono text-base font-semibold text-si-text">
            {(state.hitRate * 100).toFixed(1)}%
          </div>
        </div>
        <div className="rounded-lg border border-si-border bg-si-bg p-2.5">
          <div className="text-[11px] text-si-muted">
            Avg. access time (AMAT)
          </div>
          <div className="font-mono text-base font-semibold text-si-text">
            {state.amat != null ? `${state.amat.toFixed(1)} cyc` : '—'}
          </div>
        </div>
        <div className="rounded-lg border border-si-border bg-si-bg p-2.5">
          <div className="text-[11px] text-si-muted">Hits / Misses</div>
          <div className="font-mono text-sm font-semibold">
            <span className="text-si-success">{state.hits}</span>
            <span className="text-si-muted"> / </span>
            <span className="text-si-danger">{state.misses}</span>
            <span className="block text-[10px] font-normal text-si-muted">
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
      <section className="space-y-3 rounded-xl border border-si-border bg-si-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-si-text">
              Memory Layout &amp; Cache Explorer{' '}
              <span className="text-xs font-normal text-si-muted">
                ({rows}×{cols} array = {rows * cols * elementBytes} bytes · LRU set-associative)
              </span>
            </h2>
            <p className="mt-1 text-sm text-si-accent">
              Same data, same work, but walking down columns jumps across memory, so the cache misses more.
            </p>
          </div>
          <span className="rounded-full border border-si-accent si-tint-accent px-3 py-1 text-xs font-medium text-si-text">
            Simplified Estimate ({cfg.illustrativeLabel})
          </span>
        </div>

        {/* Cache controls */}
        <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-4">
          <div className="space-y-1">
            <label
              htmlFor="cache-size-select"
              className="block text-xs font-medium text-si-text"
            >
              Cache size{' '}
              <span className="text-[11px] font-normal text-si-muted">(bytes)</span>
            </label>
            <select
              id="cache-size-select"
              value={cacheSizeBytes}
              onChange={(e) => handleSelectCacheSize(Number(e.target.value))}
              className="w-full rounded-lg border border-si-border bg-si-bg px-3 py-2 text-xs text-si-text"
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
              className="block text-xs font-medium text-si-text"
            >
              Slots per group{' '}
              <span className="text-[11px] font-normal text-si-muted">(associativity)</span>
            </label>
            <select
              id="cache-assoc-select"
              value={associativity}
              onChange={(e) => handleSelectAssociativity(Number(e.target.value))}
              className="w-full rounded-lg border border-si-border bg-si-bg px-3 py-2 text-xs text-si-text"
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
              className="block text-xs font-medium text-si-text"
            >
              Chunk size fetched{' '}
              <span className="text-[11px] font-normal text-si-muted">(block size)</span>
            </label>
            <select
              id="cache-block-select"
              value={blockSizeBytes}
              onChange={(e) => handleSelectBlockSize(Number(e.target.value))}
              className="w-full rounded-lg border border-si-border bg-si-bg px-3 py-2 text-xs text-si-text"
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
                className="rounded-lg border border-si-accent si-tint-accent px-3 py-2 text-xs font-semibold text-si-text hover:opacity-90"
              >
                {isPlaying ? 'Pause' : step >= totalSteps ? 'Replay' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStep(0);
                }}
                className="rounded-lg border border-si-border bg-si-bg px-2.5 py-2 text-xs text-si-text hover:border-si-accent"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStep(totalSteps);
                }}
                className="rounded-lg border border-si-border bg-si-bg px-2.5 py-2 text-xs text-si-text hover:border-si-accent"
              >
                Finish
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-si-border pt-3 text-xs text-si-muted">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-sm bg-si-success" />
              Hit (fast, already in cache)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-sm bg-si-danger" />
              Miss (slow, fetched from memory)
            </span>
          </div>
          <div className="flex items-center gap-3">
            <label htmlFor="cache-speed" className="text-si-muted">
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
              className="w-28"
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
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-si-border bg-si-surface px-5 py-4 text-xs">
        <div>
          <span className="font-semibold text-si-text">
            Predicted slowdown for column-major vs. row-major (simplified estimate):{' '}
          </span>
          <span className="font-mono text-sm font-bold text-si-winner">
            {slowdown.toFixed(2)}x slower
          </span>
        </div>
        <span className="text-si-muted">
          Illustrative timing constants: hit = {timing.hitTime} cycle, miss penalty ={' '}
          {timing.missPenalty} cycles (from <code className="text-si-text">coefficients.json</code>).
        </span>
      </section>
    </div>
  );
}
