/**
 * ChipScope Single Performance Engine
 *
 * Pure educational roofline + Amdahl + overlap model.
 * No UI code. No hardcoded illustrative coefficients.
 */

/**
 * Evaluate a virtual chip on a given workload using simplified educational formulas.
 *
 * @param {object} chip - { cores, clockGHz, flopsPerCycle, bandwidthGBs, cacheKB, voltage, activity }
 * @param {object} workload - { flops, bytesMoved, parallelFraction }
 * @param {object} options - { eta, overlapMode: "ideal" | "none", useAmdahl: boolean }
 * @returns {object} Simplified performance estimate metrics
 */
export function evaluate(chip, workload, options) {
  if (!chip || !workload || !options) {
    throw new Error('evaluate() requires chip, workload, and options objects.');
  }

  const { cores, clockGHz, flopsPerCycle, bandwidthGBs } = chip;
  const { flops, bytesMoved, parallelFraction } = workload;
  const { eta, overlapMode, useAmdahl } = options;

  if (cores <= 0 || clockGHz <= 0 || flopsPerCycle <= 0 || bandwidthGBs <= 0) {
    throw new Error('Chip parameters (cores, clockGHz, flopsPerCycle, bandwidthGBs) must be positive.');
  }
  if (flops < 0 || bytesMoved <= 0) {
    throw new Error('Workload flops must be non-negative and bytesMoved must be positive.');
  }
  if (parallelFraction < 0 || parallelFraction > 1) {
    throw new Error('Workload parallelFraction must be between 0 and 1.');
  }
  if (eta <= 0) {
    throw new Error('Efficiency factor eta must be positive.');
  }
  if (overlapMode !== 'ideal' && overlapMode !== 'none') {
    throw new Error('overlapMode must be "ideal" or "none".');
  }

  // Single-core rate in GFLOP/s (clockGHz in GHz, flopsPerCycle per core)
  const R1 = clockGHz * flopsPerCycle;

  // Ideal chip peak in GFLOP/s. NEVER multiply peak by Amdahl speedup.
  const peakGFLOPS = cores * R1;

  // Effective core speedup S (Amdahl applied once, here only)
  const P = parallelFraction;
  const S = useAmdahl ? 1 / ((1 - P) + P / cores) : cores;

  const amdahlCeilingGFLOPS = R1 * S;
  const arithmeticIntensity = flops / bytesMoved;
  const roofUpperBoundGFLOPS = Math.min(peakGFLOPS, arithmeticIntensity * bandwidthGBs);

  // eta covers scheduling, dependencies, and imperfect vectorization (not serial fraction)
  const computeTime = flops / (R1 * S * eta * 1e9);
  const memoryTime = bytesMoved / (bandwidthGBs * 1e9);

  const timeSeconds =
    overlapMode === 'ideal'
      ? Math.max(computeTime, memoryTime)
      : computeTime + memoryTime;

  const achievedGFLOPS = timeSeconds > 0 ? flops / timeSeconds / 1e9 : 0;
  const efficiency = roofUpperBoundGFLOPS > 0 ? achievedGFLOPS / roofUpperBoundGFLOPS : 0;
  const bound = memoryTime > computeTime ? 'memory' : 'compute';

  const totalUnoverlappedTime = computeTime + memoryTime;
  const computeShare = totalUnoverlappedTime > 0 ? computeTime / totalUnoverlappedTime : 0;
  const memoryShare = totalUnoverlappedTime > 0 ? memoryTime / totalUnoverlappedTime : 0;
  const computeBusy = timeSeconds > 0 ? computeTime / timeSeconds : 0;
  const memoryBusy = timeSeconds > 0 ? memoryTime / timeSeconds : 0;
  const ridgePoint = peakGFLOPS / bandwidthGBs;

  return {
    peakGFLOPS,
    amdahlCeilingGFLOPS,
    roofUpperBoundGFLOPS,
    achievedGFLOPS,
    efficiency,
    timeSeconds,
    computeTime,
    memoryTime,
    computeShare,
    memoryShare,
    computeBusy,
    memoryBusy,
    arithmeticIntensity,
    ridgePoint,
    bound,
  };
}
