import { describe, it, expect } from 'vitest';
import { simulateWarp } from '../src/model/warp.js';

describe('warp.js 32-lane SIMT divergence model', () => {
  it('gives 100% utilization and 1x slowdown when all lanes agree (0% or 100%)', () => {
    const allElse = simulateWarp({ ifPercent: 0, ifBranchCycles: 12, elseBranchCycles: 8 });
    expect(allElse.activeLanesIf).toBe(0);
    expect(allElse.activeLanesElse).toBe(32);
    expect(allElse.totalCycles).toBe(8);
    expect(allElse.utilization).toBe(100);
    expect(allElse.slowdownFactor).toBe(1);

    const allIf = simulateWarp({ ifPercent: 100, ifBranchCycles: 12, elseBranchCycles: 8 });
    expect(allIf.activeLanesIf).toBe(32);
    expect(allIf.activeLanesElse).toBe(0);
    expect(allIf.totalCycles).toBe(12);
    expect(allIf.utilization).toBe(100);
    expect(allIf.slowdownFactor).toBe(1);
  });

  it('gives 2x slowdown and 50% utilization for a 50/50 split with equal branch lengths', () => {
    const res = simulateWarp({ ifPercent: 50, ifBranchCycles: 10, elseBranchCycles: 10 });

    expect(res.activeLanesIf).toBe(16);
    expect(res.activeLanesElse).toBe(16);
    expect(res.totalCycles).toBe(20);
    expect(res.utilization).toBeCloseTo(50, 10);
    expect(res.slowdownFactor).toBeCloseTo(2, 10);
  });

  it('never exceeds 100% utilization and always sums active lanes to 32', () => {
    for (let pct = 0; pct <= 100; pct += 1) {
      for (const [cIf, cElse] of [
        [10, 10],
        [5, 25],
        [20, 3],
      ]) {
        const res = simulateWarp({
          ifPercent: pct,
          ifBranchCycles: cIf,
          elseBranchCycles: cElse,
        });
        expect(res.activeLanesIf + res.activeLanesElse).toBe(32);
        expect(res.utilization).toBeGreaterThan(0);
        expect(res.utilization).toBeLessThanOrEqual(100);
      }
    }
  });
});
