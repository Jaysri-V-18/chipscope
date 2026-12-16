import { describe, it, expect } from 'vitest';
import { dieYield, diesPerWafer, rawDieCost } from '../src/model/yield.js';
import {
  packageCost,
  compareMonolithicVsChiplet,
} from '../src/model/chiplet.js';
import coefficients from '../data/coefficients.json';

const defaults = coefficients.costAndYield.defaults;

describe('yield.js educational model', () => {
  it('reduces yield as die area rises across all yield models', () => {
    for (const model of ['poisson', 'murphy', 'negativeBinomial']) {
      const small = dieYield(100, 0.2, model, defaults.alpha);
      const large = dieYield(600, 0.2, model, defaults.alpha);
      expect(large).toBeLessThan(small);
      expect(small).toBeLessThanOrEqual(1);
      expect(large).toBeGreaterThan(0);
    }
  });

  it('handles lambda = 0 cleanly by returning yield = 1', () => {
    for (const model of ['poisson', 'murphy', 'negativeBinomial']) {
      expect(dieYield(400, 0, model, defaults.alpha)).toBe(1);
      expect(dieYield(0, 0.3, model, defaults.alpha)).toBe(1);
    }
  });

  it('decreases diesPerWafer as area rises, clamps to >= 0, and flags > 800 mm2', () => {
    const small = diesPerWafer(100, 300, 0.1, 3);
    const large = diesPerWafer(600, 300, 0.1, 3);
    const huge = diesPerWafer(100000, 300, 0.1, 3);
    const overReticle = diesPerWafer(850, 300, 0.1, 3);

    expect(large.count).toBeLessThan(small.count);
    expect(huge.count).toBe(0);
    expect(small.reticleWarning).toBe(false);
    expect(overReticle.reticleWarning).toBe(true);
    expect(small.note).toBe('estimate, not an exact manufacturing count');
  });

  it('returns Infinity from rawDieCost on divide-by-zero', () => {
    expect(rawDieCost(10000, 0, 0.8)).toBe(Infinity);
    expect(rawDieCost(10000, 50, 0)).toBe(Infinity);
  });
});

describe('chiplet.js packageCost() and monolithic vs chiplet comparisons', () => {
  it('sets q = 1 when test coverage c = 1 and KGD is ON', () => {
    const res = packageCost([200, 200], {
      ...defaults,
      kgdEnabled: true,
      testCoverage: 1,
    });

    for (const die of res.dies) {
      expect(die.q).toBeCloseTo(1, 10);
    }
  });

  it('finds a parameter set where monolithic is cheaper and another where chiplets are cheaper', () => {
    const monoCheaper = compareMonolithicVsChiplet({
      ...defaults,
      dieAreaMm2: 120,
      defectDensityPerCm2: 0.05,
      chipletCount: 4,
      nonSplittableMm2: 30,
      packagingBase: 20,
      packagingPerChiplet: 20,
    });
    expect(monoCheaper.cheaper).toBe('monolithic');
    expect(monoCheaper.monolithic.costPerGoodPackage).toBeLessThan(
      monoCheaper.chiplet.costPerGoodPackage
    );

    const chipletCheaper = compareMonolithicVsChiplet({
      ...defaults,
      dieAreaMm2: 800,
      defectDensityPerCm2: 0.45,
      yieldModel: 'poisson',
      chipletCount: 4,
      nonSplittableMm2: 60,
      packagingBase: 10,
      packagingPerChiplet: 8,
    });
    expect(chipletCheaper.cheaper).toBe('chiplet');
    expect(chipletCheaper.chiplet.costPerGoodPackage).toBeLessThan(
      chipletCheaper.monolithic.costPerGoodPackage
    );
  });

  it('computes KGD OFF packageGoodProbability as product(Ydie_i) * Yasm^n * Yint', () => {
    const areas = [150, 150];
    const opts = {
      ...defaults,
      kgdEnabled: false,
      assemblyYield: 0.98,
      interposerYield: 0.95,
    };
    const res = packageCost(areas, opts);
    const y0 = res.dies[0].yield;
    const expectedProb = y0 * y0 * Math.pow(0.98, 2) * 0.95;

    expect(res.packageGoodProbability).toBeCloseTo(expectedProb, 10);
  });
});
