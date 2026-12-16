/**
 * ChipScope Simplified Yield & Wafer Cost Model
 *
 * Pure educational model. No UI code.
 * All illustrative coefficients come from data/coefficients.json.
 */

import coefficients from '../../data/coefficients.json';

/**
 * Compute die yield for a given die area and killer defect density.
 *
 * @param {number} areaMm2 - Die area in mm^2
 * @param {number} defectDensityPerCm2 - Killer defects per cm^2 (D)
 * @param {"poisson" | "murphy" | "negativeBinomial"} [model]
 * @param {number} [alpha] - Clustering parameter for negative binomial model
 * @returns {number} Yield fraction in [0, 1]
 */
export function dieYield(areaMm2, defectDensityPerCm2, model, alpha) {
  const defaults = coefficients.costAndYield.defaults;
  const selectedModel = model ?? defaults.yieldModel;
  const clusterAlpha = alpha ?? defaults.alpha;

  if (areaMm2 < 0 || defectDensityPerCm2 < 0) {
    throw new Error('areaMm2 and defectDensityPerCm2 must be non-negative.');
  }

  const areaCm2 = areaMm2 / 100;
  const lambda = areaCm2 * defectDensityPerCm2;

  if (lambda === 0) {
    return 1;
  }

  if (selectedModel === 'poisson') {
    return Math.exp(-lambda);
  }

  if (selectedModel === 'murphy') {
    const term = (1 - Math.exp(-lambda)) / lambda;
    return term * term;
  }

  if (selectedModel === 'negativeBinomial') {
    if (clusterAlpha <= 0) {
      throw new Error('Negative binomial clustering parameter alpha must be positive.');
    }
    return Math.pow(1 + lambda / clusterAlpha, -clusterAlpha);
  }

  throw new Error(`Unknown yield model: ${selectedModel}`);
}

/**
 * Estimate gross dies per wafer using a simplified area-minus-edge formula.
 *
 * @param {number} areaMm2
 * @param {number} [waferDiameterMm]
 * @param {number} [scribeMm]
 * @param {number} [edgeExclusionMm]
 * @returns {{ count: number, reticleWarning: boolean, note: string }}
 */
export function diesPerWafer(areaMm2, waferDiameterMm, scribeMm, edgeExclusionMm) {
  const cfg = coefficients.costAndYield;
  const defaults = cfg.defaults;

  const diameter = waferDiameterMm ?? defaults.waferDiameterMm;
  const scribe = scribeMm ?? defaults.scribeMm;
  const edge = edgeExclusionMm ?? defaults.edgeExclusionMm;

  if (areaMm2 <= 0) {
    throw new Error('areaMm2 must be positive for diesPerWafer().');
  }

  const effectiveSideMm = Math.sqrt(areaMm2) + scribe;
  const effectiveAreaMm2 = effectiveSideMm * effectiveSideMm;
  const effectiveDiameterMm = diameter - 2 * edge;

  let count = 0;
  if (effectiveDiameterMm > 0 && effectiveAreaMm2 > 0) {
    const raw =
      (Math.PI * effectiveDiameterMm * effectiveDiameterMm) / (4 * effectiveAreaMm2) -
      (Math.PI * effectiveDiameterMm) / Math.sqrt(2 * effectiveAreaMm2);
    count = Math.max(0, raw);
  }

  return {
    count,
    reticleWarning: areaMm2 > cfg.reticleWarningMm2,
    note: 'estimate, not an exact manufacturing count',
  };
}

/**
 * Compute raw cost per good die before packaging or wafer-test overhead.
 *
 * @param {number} waferCost
 * @param {number} dpwCount - Estimated dies per wafer
 * @param {number} yieldValue - Die yield in [0, 1]
 * @returns {number} Raw die cost (Infinity if dpwCount <= 0 or yieldValue <= 0)
 */
export function rawDieCost(waferCost, dpwCount, yieldValue) {
  if (dpwCount <= 0 || yieldValue <= 0) {
    return Infinity;
  }
  return waferCost / (dpwCount * yieldValue);
}
