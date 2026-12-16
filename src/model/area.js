/**
 * ChipScope Simplified Die Area Estimator
 *
 * Pure educational model. No UI code.
 * All illustrative coefficients come from data/coefficients.json.
 */

import coefficients from '../../data/coefficients.json';

/**
 * Estimate simplified silicon die area and its component breakdown.
 *
 * @param {object} chip - { cores, cacheKB, bandwidthGBs }
 * @returns {{ totalMm2: number, breakdown: { coresMm2: number, cacheMm2: number, memoryPhyMm2: number, uncoreMm2: number } }}
 */
export function areaEstimate(chip) {
  if (!chip) {
    throw new Error('areaEstimate() requires a chip object.');
  }

  const areaCoeff = coefficients.area;
  const { cores, cacheKB, bandwidthGBs } = chip;

  if (cores <= 0 || cacheKB < 0 || bandwidthGBs < 0) {
    throw new Error('Chip cores must be positive, and cacheKB and bandwidthGBs non-negative.');
  }

  const coresMm2 = cores * areaCoeff.coreMm2;
  const cacheMm2 = cacheKB * areaCoeff.mm2PerKB;
  const memoryPhyMm2 = areaCoeff.memoryPhyMm2PerGBs * bandwidthGBs;
  const uncoreMm2 = areaCoeff.fixedUncoreMm2;
  const totalMm2 = coresMm2 + cacheMm2 + memoryPhyMm2 + uncoreMm2;

  return {
    totalMm2,
    breakdown: {
      coresMm2,
      cacheMm2,
      memoryPhyMm2,
      uncoreMm2,
    },
  };
}
