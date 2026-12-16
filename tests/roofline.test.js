import { describe, it, expect } from 'vitest';
import { evaluate } from '../src/model/roofline.js';
import presets from '../data/presets.json';
import coefficients from '../data/coefficients.json';

const defaultOpts = coefficients.defaultOptions;

describe('roofline evaluate() educational model', () => {
  it('roughly halves time when doubling bandwidth on a memory-bound workload (ideal overlap)', () => {
    const midGpu = presets.chips.find((c) => c.id === 'mid-gpu');
    const llmWorkload = presets.workloads.find((w) => w.id === 'llm-text-gen');
    const options = { ...defaultOpts, overlapMode: 'ideal' };

    const baseline = evaluate(midGpu, llmWorkload, options);
    expect(baseline.bound).toBe('memory');

    const doubledBwChip = { ...midGpu, bandwidthGBs: midGpu.bandwidthGBs * 2 };
    const faster = evaluate(doubledBwChip, llmWorkload, options);

    const ratio = faster.timeSeconds / baseline.timeSeconds;
    expect(ratio).toBeCloseTo(0.5, 2);
  });

  it('leaves time unchanged when doubling cores on a memory-bound workload (ideal overlap)', () => {
    const laptopCpu = presets.chips.find((c) => c.id === 'laptop-cpu');
    const llmWorkload = presets.workloads.find((w) => w.id === 'llm-text-gen');
    const options = { ...defaultOpts, overlapMode: 'ideal' };

    const baseline = evaluate(laptopCpu, llmWorkload, options);
    expect(baseline.bound).toBe('memory');

    const doubledCoresChip = { ...laptopCpu, cores: laptopCpu.cores * 2 };
    const result = evaluate(doubledCoresChip, llmWorkload, options);

    expect(result.timeSeconds).toBe(baseline.timeSeconds);
  });

  it('gives less than 2x compute speedup when doubling cores with parallelFraction = 0.5', () => {
    const chip4 = { ...presets.chips[0], cores: 4 };
    const chip8 = { ...presets.chips[0], cores: 8 };
    const workload = {
      flops: 1e12,
      bytesMoved: 1e9,
      parallelFraction: 0.5,
    };
    const options = { ...defaultOpts, useAmdahl: true };

    const res4 = evaluate(chip4, workload, options);
    const res8 = evaluate(chip8, workload, options);

    const computeSpeedup = res4.computeTime / res8.computeTime;
    expect(computeSpeedup).toBeGreaterThan(1);
    expect(computeSpeedup).toBeLessThan(2);
  });

  it('ensures achievedGFLOPS never exceeds roofUpperBoundGFLOPS when eta <= 1 and parallelFraction = 1', () => {
    const workloadBase = {
      flops: 5e11,
      bytesMoved: 2e10,
      parallelFraction: 1,
    };

    for (const chip of presets.chips) {
      for (const eta of [0.2, 0.6, 1.0]) {
        for (const overlapMode of ['ideal', 'none']) {
          for (const useAmdahl of [true, false]) {
            const res = evaluate(chip, workloadBase, { eta, overlapMode, useAmdahl });
            expect(res.achievedGFLOPS).toBeLessThanOrEqual(
              res.roofUpperBoundGFLOPS * (1 + 1e-12)
            );
          }
        }
      }
    }
  });

  it('ensures overlapMode "none" time is always >= "ideal" time', () => {
    for (const chip of presets.chips) {
      for (const workload of presets.workloads) {
        for (const useAmdahl of [true, false]) {
          const idealRes = evaluate(chip, workload, {
            ...defaultOpts,
            overlapMode: 'ideal',
            useAmdahl,
          });
          const noneRes = evaluate(chip, workload, {
            ...defaultOpts,
            overlapMode: 'none',
            useAmdahl,
          });
          expect(noneRes.timeSeconds).toBeGreaterThanOrEqual(idealRes.timeSeconds);
        }
      }
    }
  });

  it('sets the larger of computeBusy and memoryBusy to 1 in ideal mode', () => {
    for (const chip of presets.chips) {
      for (const workload of presets.workloads) {
        const res = evaluate(chip, workload, {
          ...defaultOpts,
          overlapMode: 'ideal',
        });
        expect(Math.max(res.computeBusy, res.memoryBusy)).toBeCloseTo(1, 10);
        expect(Math.min(res.computeBusy, res.memoryBusy)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('makes computeBusy + memoryBusy equal to 1 in none overlap mode', () => {
    for (const chip of presets.chips) {
      for (const workload of presets.workloads) {
        const res = evaluate(chip, workload, {
          ...defaultOpts,
          overlapMode: 'none',
        });
        expect(res.computeBusy + res.memoryBusy).toBeCloseTo(1, 10);
      }
    }
  });
});
