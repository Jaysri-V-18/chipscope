import { describe, it, expect } from 'vitest';
import { explore } from '../src/model/explore.js';
import presets from '../data/presets.json';
import coefficients from '../data/coefficients.json';

const llmWorkload = presets.workloads.find((w) => w.id === 'llm-text-gen');
const matmulWorkload = presets.workloads.find((w) => w.id === 'dense-matmul');
const defaultConstraints = coefficients.explore.defaultConstraints;

describe('explore() design-space search', () => {
  it('ensures no point on the Pareto front is dominated by another feasible point', () => {
    const res = explore(llmWorkload, defaultConstraints, 'time');
    expect(res.paretoFront.length).toBeGreaterThan(0);

    for (const p of res.paretoFront) {
      const dominated = res.feasible.some(
        (other) =>
          other.timeSeconds <= p.timeSeconds &&
          other.totalWatts <= p.totalWatts &&
          (other.timeSeconds < p.timeSeconds || other.totalWatts < p.totalWatts)
      );
      expect(dominated).toBe(false);
    }
  });

  it('ensures every feasible design satisfies all constraints and every rejected design breaks at least one', () => {
    const constraints = {
      maxWatts: 180,
      maxMm2: 320,
      minSpeedupVsBaseline: 1.1,
      maxCostUsd: 400,
    };
    const res = explore(matmulWorkload, constraints, 'time');

    expect(res.feasible.length).toBeGreaterThan(0);
    expect(res.rejected.length).toBeGreaterThan(0);

    for (const d of res.feasible) {
      expect(d.totalWatts).toBeLessThanOrEqual(constraints.maxWatts);
      expect(d.totalMm2).toBeLessThanOrEqual(constraints.maxMm2);
      expect(d.baselineSpeedup).toBeGreaterThanOrEqual(constraints.minSpeedupVsBaseline);
      expect(d.costUsd).toBeLessThanOrEqual(constraints.maxCostUsd);
      expect(d.reasons).toHaveLength(0);
    }

    for (const d of res.rejected) {
      expect(d.reasons.length).toBeGreaterThanOrEqual(1);
      const breaksAny =
        d.totalWatts > constraints.maxWatts ||
        d.totalMm2 > constraints.maxMm2 ||
        d.baselineSpeedup < constraints.minSpeedupVsBaseline ||
        d.costUsd > constraints.maxCostUsd;
      expect(breaksAny).toBe(true);
    }
  });

  it('produces DIFFERENT winners for LLM-inference and dense matrix-multiply under the same constraints', () => {
    const llmRes = explore(llmWorkload, defaultConstraints, 'time');
    const matmulRes = explore(matmulWorkload, defaultConstraints, 'time');

    expect(llmRes.winner).not.toBeNull();
    expect(matmulRes.winner).not.toBeNull();
    expect(llmRes.winner.id).not.toBe(matmulRes.winner.id);
  });

  it('includes robustness checks, counterfactual when available, and plain-English explanation', () => {
    const res = explore(llmWorkload, defaultConstraints, 'time');

    expect(res.robustness.runs).toHaveLength(6);
    expect(typeof res.robustness.sameWinner).toBe('boolean');
    expect(res.robustness.summary.length).toBeGreaterThan(10);
    expect(res.explanation).toContain('waiting for memory');
    expect(res.baselineSpeedup).toBeGreaterThan(0);
    if (res.counterfactual) {
      expect(res.counterfactual.violation).toBeTruthy();
      expect(res.counterfactual.summary.length).toBeGreaterThan(10);
    }
  });
});
