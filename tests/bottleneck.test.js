import { describe, it, expect } from 'vitest';
import { analyzeUpgrades, explainPerformanceGap } from '../src/model/bottleneck.js';
import presets from '../data/presets.json';
import coefficients from '../data/coefficients.json';

const defaultOpts = coefficients.defaultOptions;

describe('bottleneck analyzeUpgrades() educational advisor', () => {
  it('picks bandwidth as the best upgrade for a memory-bound workload', () => {
    const midGpu = presets.chips.find((c) => c.id === 'mid-gpu');
    const llmWorkload = presets.workloads.find((w) => w.id === 'llm-text-gen');

    const analysis = analyzeUpgrades(midGpu, llmWorkload, defaultOpts);

    expect(analysis.baseline.bound).toBe('memory');
    expect(analysis.bestUpgrade.id).toBe('bandwidth');
    expect(analysis.bestUpgrade.speedup).toBeGreaterThan(1.5);
  });

  it('picks clock or cores as the best upgrade for a compute-bound workload with parallelFraction near 1', () => {
    const laptopCpu = presets.chips.find((c) => c.id === 'laptop-cpu');
    const denseMatmul = presets.workloads.find((w) => w.id === 'dense-matmul');

    const analysis = analyzeUpgrades(laptopCpu, denseMatmul, defaultOpts);

    expect(analysis.baseline.bound).toBe('compute');
    expect(['clock', 'cores']).toContain(analysis.bestUpgrade.id);
    expect(analysis.bestUpgrade.speedup).toBeGreaterThan(1.5);
  });

  it('returns all four upgrades sorted descending by speedup', () => {
    const chip = presets.chips[0];
    const workload = presets.workloads[1];
    const analysis = analyzeUpgrades(chip, workload, defaultOpts);

    expect(analysis.upgrades).toHaveLength(4);
    for (let i = 0; i < analysis.upgrades.length - 1; i += 1) {
      expect(analysis.upgrades[i].speedup).toBeGreaterThanOrEqual(
        analysis.upgrades[i + 1].speedup
      );
    }
  });
});

describe('explainPerformanceGap() educational breakdown', () => {
  it('reports positive efficiency recovery when relaxing limiting assumptions on a compute-bound task', () => {
    const midGpu = presets.chips.find((c) => c.id === 'mid-gpu');
    const denseMatmul = presets.workloads.find((w) => w.id === 'dense-matmul');
    const opts = { eta: 0.5, overlapMode: 'none', useAmdahl: true };

    const gap = explainPerformanceGap(midGpu, denseMatmul, opts);

    expect(gap.efficiencyPct).toBeLessThan(100);
    const etaCause = gap.causes.find((c) => c.id === 'eta');
    const amdahlCause = gap.causes.find((c) => c.id === 'amdahl');
    expect(etaCause.recoveredPctPoints).toBeGreaterThan(0);
    expect(amdahlCause.recoveredPctPoints).toBeGreaterThan(0);
  });
});
