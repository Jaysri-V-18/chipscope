/**
 * ChipScope Simplified GPU Warp Divergence Model
 *
 * Pure educational model. No UI code.
 * Defaults and warpSize live in data/coefficients.json.
 */

import coefficients from '../../data/coefficients.json';

/**
 * Simulate a 32-lane GPU warp executing an if/else branch in SIMT lockstep.
 *
 * @param {object} [params]
 * @param {number} [params.ifPercent] - Percentage of lanes taking the "if" branch (0..100)
 * @param {number} [params.ifBranchCycles] - Cycles needed by the "if" branch
 * @param {number} [params.elseBranchCycles] - Cycles needed by the "else" branch
 * @returns {object} { warpSize, activeLanesIf, activeLanesElse, ifBranchCycles, elseBranchCycles, totalCycles, noDivergenceCycles, utilization, slowdownFactor, diverged }
 */
export function simulateWarp(params = {}) {
  const warpCfg = coefficients.warp;
  const warpSize = warpCfg.warpSize;
  const defaults = warpCfg.defaults;

  const ifPercent = params.ifPercent ?? defaults.ifPercent;
  const ifBranchCycles = params.ifBranchCycles ?? defaults.ifBranchCycles;
  const elseBranchCycles = params.elseBranchCycles ?? defaults.elseBranchCycles;

  if (ifPercent < 0 || ifPercent > 100) {
    throw new Error('ifPercent must be between 0 and 100.');
  }
  if (ifBranchCycles <= 0 || elseBranchCycles <= 0) {
    throw new Error('ifBranchCycles and elseBranchCycles must be positive.');
  }

  const activeLanesIf = Math.round((ifPercent / 100) * warpSize);
  const activeLanesElse = warpSize - activeLanesIf;

  let totalCycles;
  let usefulLaneCycles;
  let noDivergenceCycles;
  let diverged;

  if (activeLanesIf === warpSize) {
    // All lanes take the "if" branch: only that branch executes.
    totalCycles = ifBranchCycles;
    usefulLaneCycles = warpSize * ifBranchCycles;
    noDivergenceCycles = ifBranchCycles;
    diverged = false;
  } else if (activeLanesElse === warpSize) {
    // All lanes take the "else" branch: only that branch executes.
    totalCycles = elseBranchCycles;
    usefulLaneCycles = warpSize * elseBranchCycles;
    noDivergenceCycles = elseBranchCycles;
    diverged = false;
  } else {
    // Split warp: execute "if" then "else" sequentially in lockstep.
    totalCycles = ifBranchCycles + elseBranchCycles;
    usefulLaneCycles =
      activeLanesIf * ifBranchCycles + activeLanesElse * elseBranchCycles;

    // Assumption: when lanes are split across both branches, we use the longer
    // branch (max(ifBranchCycles, elseBranchCycles)) as the no-divergence baseline.
    noDivergenceCycles = Math.max(ifBranchCycles, elseBranchCycles);
    diverged = true;
  }

  const utilization = Math.min(
    100,
    (usefulLaneCycles / (warpSize * totalCycles)) * 100
  );
  const slowdownFactor = totalCycles / noDivergenceCycles;

  return {
    warpSize,
    activeLanesIf,
    activeLanesElse,
    ifBranchCycles,
    elseBranchCycles,
    totalCycles,
    noDivergenceCycles,
    utilization,
    slowdownFactor,
    diverged,
  };
}
