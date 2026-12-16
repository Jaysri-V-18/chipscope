/**
 * Plain-English UI text helpers for ChipScope's Home screen.
 * Keeps technical jargon off the main Home view while preserving accuracy.
 */

import coefficients from '../../data/coefficients.json';

const WORKLOAD_PLAIN_NAMES = {
  'llm-text-gen': 'AI text generation',
  'image-blur': 'Image blur filter',
  'dense-matmul': 'Large matrix math',
};

/**
 * Return a plain-English name for a workload preset.
 *
 * @param {object} workload
 * @returns {string}
 */
export function getPlainWorkloadName(workload) {
  if (!workload) return 'Selected task';
  return WORKLOAD_PLAIN_NAMES[workload.id] ?? workload.name ?? 'Selected task';
}

function classifyAgainstGrid(value, gridValues) {
  if (!Array.isArray(gridValues) || gridValues.length === 0) return 'mid';
  const sorted = [...gridValues].sort((a, b) => a - b);
  const lowCut = sorted[Math.floor((sorted.length - 1) * 0.25)];
  const highCut = sorted[Math.floor((sorted.length - 1) * 0.7)];
  if (value >= highCut) return 'high';
  if (value <= lowCut) return 'low';
  return 'mid';
}

/**
 * Produce a concise, plain-English description of a winning virtual chip design.
 * Example: "8 cores, very fast memory" or "64 cores at high speed, modest memory".
 *
 * @param {object | null} design - Winner object returned by explore()
 * @param {object} [grid] - Optional grid from coefficients.json
 * @returns {string}
 */
export function describeDesignPlainEnglish(design, grid = coefficients.explore.grid) {
  if (!design || !design.chip) {
    return 'No chip fits inside these limits';
  }

  const { cores, clockGHz, bandwidthGBs } = design.chip;
  const bwTier = classifyAgainstGrid(bandwidthGBs, grid.bandwidthGBs);
  const clockTier = classifyAgainstGrid(clockGHz, grid.clockGHz);

  let memoryPhrase = 'balanced memory';
  if (bwTier === 'high') memoryPhrase = 'very fast memory';
  else if (bwTier === 'low') memoryPhrase = 'modest memory';

  if (design.bound === 'memory') {
    return `${cores} ${cores === 1 ? 'core' : 'cores'}, ${memoryPhrase}`;
  }

  let speedPhrase = '';
  if (clockTier === 'high') speedPhrase = ' at high clock speed';
  else if (clockTier === 'low') speedPhrase = ' at power-saving speed';

  return `${cores} ${cores === 1 ? 'core' : 'cores'}${speedPhrase}, ${memoryPhrase}`;
}

/**
 * Format estimated cost badge text for the Home screen.
 *
 * @param {number} costUsd
 * @returns {string}
 */
export function formatEstimatedCostBadge(costUsd) {
  if (!Number.isFinite(costUsd)) return 'Cost N/A (est.)';
  return `~$${Math.round(costUsd)} est. cost`;
}
