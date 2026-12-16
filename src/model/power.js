/**
 * ChipScope Simplified Power Estimator
 *
 * Pure educational model. No UI code.
 * All illustrative coefficients come from data/coefficients.json.
 */

import coefficients from '../../data/coefficients.json';

/**
 * Estimate simplified dynamic, memory-interface, and optional static power.
 *
 * @param {object} chip - { cores, clockGHz, bandwidthGBs, voltage, activity }
 * @param {object} [options] - { includeStatic?: boolean, voltageFollowsFrequency?: boolean }
 * @returns {{ dynamicWatts: number, memoryWatts: number, staticWatts: number, totalWatts: number }}
 */
export function powerEstimate(chip, options = {}) {
  if (!chip) {
    throw new Error('powerEstimate() requires a chip object.');
  }

  const powerCoeff = coefficients.power;
  const defaults = coefficients.defaultOptions;

  const { cores, clockGHz, bandwidthGBs } = chip;
  const activity = chip.activity ?? powerCoeff.defaultActivity;
  const includeStatic = options.includeStatic ?? defaults.includeStatic;
  const voltageFollowsFrequency =
    options.voltageFollowsFrequency ?? defaults.voltageFollowsFrequency;

  const voltage = voltageFollowsFrequency
    ? powerCoeff.vBase + powerCoeff.vSlope * clockGHz
    : chip.voltage;

  if (cores <= 0 || clockGHz <= 0 || bandwidthGBs < 0) {
    throw new Error('Chip cores and clockGHz must be positive, and bandwidthGBs non-negative.');
  }
  if (voltage <= 0) {
    throw new Error('Chip voltage must be positive.');
  }
  if (activity < 0 || activity > 1) {
    throw new Error('Chip activity must be between 0 and 1.');
  }

  const perCoreDynamicWatts =
    activity * powerCoeff.cEff * voltage * voltage * clockGHz;
  const dynamicWatts = cores * perCoreDynamicWatts;
  const memoryWatts = powerCoeff.memWattsPerGBs * bandwidthGBs;
  const staticWatts = includeStatic ? cores * powerCoeff.staticWattsPerCore : 0;
  const totalWatts = dynamicWatts + memoryWatts + staticWatts;

  return {
    dynamicWatts,
    memoryWatts,
    staticWatts,
    totalWatts,
  };
}
