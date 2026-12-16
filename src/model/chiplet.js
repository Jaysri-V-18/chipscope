/**
 * ChipScope Simplified Monolithic vs. Chiplet Packaging Cost Model
 *
 * Pure educational model. No UI code.
 * Uses ONE packageCost() function for both monolithic and chiplet designs.
 * All illustrative coefficients come from data/coefficients.json.
 */

import { dieYield, diesPerWafer, rawDieCost } from './yield.js';
import coefficients from '../../data/coefficients.json';

/**
 * Compute cost per good package for an arbitrary list of die areas (monolithic or chiplet).
 *
 * @param {number[]} dieAreasMm2 - Array of die areas in mm^2 (length n)
 * @param {object} [opts]
 * @returns {object} Package cost, yield probabilities, packaging cost, and per-die breakdown
 */
export function packageCost(dieAreasMm2, opts = {}) {
  if (!Array.isArray(dieAreasMm2) || dieAreasMm2.length === 0) {
    throw new Error('packageCost() requires a non-empty array of dieAreasMm2.');
  }

  const defaults = coefficients.costAndYield.defaults;
  const yieldModel = opts.yieldModel ?? defaults.yieldModel;
  const alpha = opts.alpha ?? defaults.alpha;
  const defectDensityPerCm2 = opts.defectDensityPerCm2 ?? defaults.defectDensityPerCm2;
  const waferDiameterMm = opts.waferDiameterMm ?? defaults.waferDiameterMm;
  const waferCost = opts.waferCost ?? defaults.waferCost;
  const scribeMm = opts.scribeMm ?? defaults.scribeMm;
  const edgeExclusionMm = opts.edgeExclusionMm ?? defaults.edgeExclusionMm;
  const kgdEnabled = opts.kgdEnabled ?? defaults.kgdEnabled;
  const testCoverage = opts.testCoverage ?? defaults.testCoverage;
  const testCost = opts.testCost ?? defaults.testCost;
  const assemblyYield = opts.assemblyYield ?? defaults.assemblyYield;
  const interposerYield = opts.interposerYield ?? defaults.interposerYield;
  const packagingBase = opts.packagingBase ?? defaults.packagingBase;
  const packagingPerChiplet = opts.packagingPerChiplet ?? defaults.packagingPerChiplet;
  const assemblyCost = opts.assemblyCost ?? defaults.assemblyCost;

  if (testCoverage < 0 || testCoverage > 1) {
    throw new Error('testCoverage (c) must be between 0 and 1.');
  }
  if (assemblyYield <= 0 || assemblyYield > 1 || interposerYield <= 0 || interposerYield > 1) {
    throw new Error('assemblyYield and interposerYield must be in (0, 1].');
  }

  const n = dieAreasMm2.length;
  const packagingCost = packagingBase + packagingPerChiplet * n;

  let probProduct = 1;
  let totalDieCost = 0;

  const dies = dieAreasMm2.map((areaMm2) => {
    const yDie = dieYield(areaMm2, defectDensityPerCm2, yieldModel, alpha);
    const dpw = diesPerWafer(areaMm2, waferDiameterMm, scribeMm, edgeExclusionMm);
    const rawCost = rawDieCost(waferCost, dpw.count, yDie);

    if (kgdEnabled) {
      const passRate = yDie + (1 - yDie) * (1 - testCoverage);
      const q = passRate > 0 ? yDie / passRate : 0;
      const effectiveDieCost =
        passRate > 0 && Number.isFinite(rawCost)
          ? (rawCost + testCost) / passRate
          : Infinity;

      probProduct *= q;
      totalDieCost += effectiveDieCost;

      return {
        areaMm2,
        yield: yDie,
        diesPerWafer: dpw.count,
        reticleWarning: dpw.reticleWarning,
        rawDieCost: rawCost,
        passRate,
        q,
        effectiveDieCost,
      };
    }

    // KGD OFF: every die goes into the package untested
    const effectiveDieCost = Number.isFinite(rawCost) ? rawCost + testCost : Infinity;
    probProduct *= yDie;
    totalDieCost += effectiveDieCost;

    return {
      areaMm2,
      yield: yDie,
      diesPerWafer: dpw.count,
      reticleWarning: dpw.reticleWarning,
      rawDieCost: rawCost,
      passRate: 1,
      q: yDie,
      effectiveDieCost,
    };
  });

  const packageGoodProbability =
    probProduct * Math.pow(assemblyYield, n) * interposerYield;

  const costPerGoodPackage =
    packageGoodProbability > 0 && Number.isFinite(totalDieCost)
      ? (totalDieCost + packagingCost + assemblyCost) / packageGoodProbability
      : Infinity;

  return {
    n,
    kgdEnabled,
    packagingCost,
    assemblyCost,
    totalDieCost,
    packageGoodProbability,
    costPerGoodPackage,
    reticleWarning: dies.some((d) => d.reticleWarning),
    dies,
  };
}

/**
 * Partition a target total silicon area into equal compute chiplets plus an optional I/O die.
 * Equal partitioning is a simplification for educational comparison.
 */
export function buildChipletDieAreas(
  totalAreaMm2,
  chipletCount,
  nonSplittableMm2 = 0,
  d2dOverhead = 0
) {
  if (chipletCount <= 1) {
    return {
      dieAreasMm2: [totalAreaMm2],
      partitionNote: 'Single monolithic die (n = 1).',
      isSplit: false,
    };
  }

  const effectiveNonSplittable =
    nonSplittableMm2 > 0
      ? Math.min(nonSplittableMm2, Math.max(0, totalAreaMm2 - 1))
      : 0;
  const splittableArea = Math.max(1, totalAreaMm2 - effectiveNonSplittable);
  const computeChipletArea = (splittableArea / chipletCount) * (1 + d2dOverhead);

  const dieAreasMm2 = Array.from({ length: chipletCount }, () => computeChipletArea);
  if (effectiveNonSplittable > 0) {
    dieAreasMm2.push(effectiveNonSplittable);
  }

  return {
    dieAreasMm2,
    partitionNote: 'Equal partitioning of compute area is a simplification.',
    isSplit: true,
  };
}

/**
 * Compare monolithic vs chiplet package cost at a given total area and explain which is cheaper.
 */
export function compareMonolithicVsChiplet(params) {
  const {
    dieAreaMm2,
    chipletCount,
    nonSplittableMm2,
    d2dOverhead,
    ...costOpts
  } = params;

  const monolithic = packageCost([dieAreaMm2], costOpts);
  const split = buildChipletDieAreas(
    dieAreaMm2,
    chipletCount,
    nonSplittableMm2,
    d2dOverhead
  );
  const chiplet = split.isSplit
    ? packageCost(split.dieAreasMm2, costOpts)
    : monolithic;

  let cheaper = 'equal';
  let headline = 'Monolithic and chiplet costs are equal here';
  let reason = 'With 1 die, both designs are identical.';

  if (split.isSplit) {
    const monoCost = monolithic.costPerGoodPackage;
    const chipCost = chiplet.costPerGoodPackage;

    if (!Number.isFinite(monoCost) && Number.isFinite(chipCost)) {
      cheaper = 'chiplet';
      headline = 'Chiplets are cheaper here';
      reason =
        'The single monolithic die is too large for viable wafer yield or die count, whereas smaller chiplets still yield usable silicon.';
    } else if (!Number.isFinite(chipCost) && Number.isFinite(monoCost)) {
      cheaper = 'monolithic';
      headline = 'Monolithic is cheaper here';
      reason =
        'The chiplet assembly and package probabilities make good packages unavailable under these settings, while the monolithic die remains viable.';
    } else if (monoCost < chipCost) {
      cheaper = 'monolithic';
      headline = 'Monolithic is cheaper here';
      const pctMore = (((chipCost - monoCost) / monoCost) * 100).toFixed(0);
      reason = `Extra packaging cost, die-to-die area overhead, and multi-die assembly losses outweigh the yield gain of smaller dies (chiplets cost ~${pctMore}% more per good package).`;
    } else if (chipCost < monoCost) {
      cheaper = 'chiplet';
      headline = 'Chiplets are cheaper here';
      const pctLess = (((monoCost - chipCost) / monoCost) * 100).toFixed(0);
      reason = `Splitting into smaller dies boosts die yield and wafer count enough to outweigh extra packaging and assembly costs (saving ~${pctLess}% per good package).`;
    }
  }

  return {
    monolithic,
    chiplet,
    split,
    cheaper,
    headline,
    reason,
  };
}

/**
 * Sweep die area across a range to produce monolithic vs chiplet cost curves and detect any crossover.
 */
export function sweepCostComparison(params) {
  const sweepCfg = coefficients.costAndYield.chartSweep;
  const minArea = Math.max(sweepCfg.minAreaMm2, (params.nonSplittableMm2 ?? 0) + 10);
  const maxArea = sweepCfg.maxAreaMm2;
  const steps = sweepCfg.steps;

  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const areaMm2 = minArea + ((maxArea - minArea) * i) / steps;
    const comp = compareMonolithicVsChiplet({ ...params, dieAreaMm2: areaMm2 });
    points.push({
      areaMm2,
      monolithicCost: comp.monolithic.costPerGoodPackage,
      chipletCost: comp.chiplet.costPerGoodPackage,
    });
  }

  let crossover = null;
  if ((params.chipletCount ?? 1) > 1) {
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      if (
        !Number.isFinite(a.monolithicCost) ||
        !Number.isFinite(a.chipletCost) ||
        !Number.isFinite(b.monolithicCost) ||
        !Number.isFinite(b.chipletCost)
      ) {
        continue;
      }
      const d1 = a.monolithicCost - a.chipletCost;
      const d2 = b.monolithicCost - b.chipletCost;
      if ((d1 < 0 && d2 >= 0) || (d1 > 0 && d2 <= 0)) {
        const t = d1 === d2 ? 0 : Math.abs(d1) / (Math.abs(d1) + Math.abs(d2));
        const x = a.areaMm2 + t * (b.areaMm2 - a.areaMm2);
        const y = a.monolithicCost + t * (b.monolithicCost - a.monolithicCost);
        crossover = { areaMm2: x, cost: y };
        break;
      }
    }
  }

  return { points, crossover };
}
