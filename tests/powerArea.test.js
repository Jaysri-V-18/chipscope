import { describe, it, expect } from 'vitest';
import { powerEstimate } from '../src/model/power.js';
import { areaEstimate } from '../src/model/area.js';
import presets from '../data/presets.json';

const baseChip = presets.chips[0];

describe('powerEstimate() educational model', () => {
  it('raises power when raising cores or clock', () => {
    const base = powerEstimate(baseChip);
    const moreCores = powerEstimate({ ...baseChip, cores: baseChip.cores * 2 });
    const higherClock = powerEstimate({ ...baseChip, clockGHz: baseChip.clockGHz + 1.0 });

    expect(moreCores.dynamicWatts).toBeGreaterThan(base.dynamicWatts);
    expect(moreCores.totalWatts).toBeGreaterThan(base.totalWatts);
    expect(higherClock.dynamicWatts).toBeGreaterThan(base.dynamicWatts);
    expect(higherClock.totalWatts).toBeGreaterThan(base.totalWatts);
  });

  it('increases dynamic power faster than linearly with clock when DVFS is on', () => {
    const lowClockChip = { ...baseChip, clockGHz: 1.5 };
    const doubleClockChip = { ...baseChip, clockGHz: 3.0 };

    const low = powerEstimate(lowClockChip, { voltageFollowsFrequency: true });
    const high = powerEstimate(doubleClockChip, { voltageFollowsFrequency: true });

    // Doubling clock with fixed voltage doubles dynamic power; with DVFS it must be > 2x
    expect(high.dynamicWatts / low.dynamicWatts).toBeGreaterThan(2);
  });

  it('excludes static power by default and includes it when includeStatic is true', () => {
    const withoutStatic = powerEstimate(baseChip);
    const withStatic = powerEstimate(baseChip, { includeStatic: true });

    expect(withoutStatic.staticWatts).toBe(0);
    expect(withStatic.staticWatts).toBeGreaterThan(0);
    expect(withStatic.totalWatts).toBeGreaterThan(withoutStatic.totalWatts);
  });

  it('uses illustrative default activity when chip.activity is omitted', () => {
    const { activity: _omitted, ...chipWithoutActivity } = baseChip;
    const result = powerEstimate(chipWithoutActivity);

    expect(result.dynamicWatts).toBeGreaterThan(0);
    expect(Number.isFinite(result.totalWatts)).toBe(true);
  });
});

describe('areaEstimate() educational model', () => {
  it('raises area when raising cores, cache, or bandwidth', () => {
    const base = areaEstimate(baseChip);
    const moreCores = areaEstimate({ ...baseChip, cores: baseChip.cores + 4 });
    const moreCache = areaEstimate({ ...baseChip, cacheKB: baseChip.cacheKB + 4096 });
    const moreBw = areaEstimate({ ...baseChip, bandwidthGBs: baseChip.bandwidthGBs + 50 });

    expect(moreCores.totalMm2).toBeGreaterThan(base.totalMm2);
    expect(moreCache.totalMm2).toBeGreaterThan(base.totalMm2);
    expect(moreBw.totalMm2).toBeGreaterThan(base.totalMm2);
  });

  it('returns breakdown components that sum to totalMm2', () => {
    const { totalMm2, breakdown } = areaEstimate(baseChip);
    const sum =
      breakdown.coresMm2 +
      breakdown.cacheMm2 +
      breakdown.memoryPhyMm2 +
      breakdown.uncoreMm2;

    expect(sum).toBeCloseTo(totalMm2, 6);
  });
});
