import { describe, it, expect } from 'vitest';
import { buildValidationReport } from '../src/ui/validationReport.js';
import workloads from '../data/workloads.json';

describe('buildValidationReport() calibration and prediction', () => {
  it('calibrates on largest matmul and memory copy, predicts all sizes, and compares cache ratio', () => {
    const sampleMeasured = {
      protocol: { warmupRuns: 2, timedRuns: 7, statistic: 'median' },
      machine: {
        cpu: 'Sample CPU',
        os: 'Sample OS',
        logicalCores: 8,
        numpyVersion: '2.0.0',
        blasThreads: 8,
        blasNote: 'Multithreaded BLAS note.',
      },
      matmuls: [
        { id: 'matmul-256', n: 256, medianSeconds: 0.0004 },
        { id: 'matmul-512', n: 512, medianSeconds: 0.0022 },
        { id: 'matmul-1024', n: 1024, medianSeconds: 0.015 },
        { id: 'matmul-2048', n: 2048, medianSeconds: 0.11 },
      ],
      triad: {
        id: 'memory-copy-256mb',
        medianSeconds: 0.018,
      },
      cache: {
        id: 'cache-traversal-4096',
        rowMedianSeconds: 0.012,
        colMedianSeconds: 0.095,
        slowdownRatio: 0.095 / 0.012,
      },
    };

    const report = buildValidationReport(sampleMeasured);

    const expectedPeak =
      workloads.matmuls[3].flops / (0.11 * 1e9);
    const expectedBw =
      workloads.triad.bytesMoved / (0.018 * 1e9);

    expect(report.calibratedPeakGFLOPS).toBeCloseTo(expectedPeak, 6);
    expect(report.calibratedBandwidthGBs).toBeCloseTo(expectedBw, 6);
    expect(report.matmulRows).toHaveLength(4);
    expect(report.matmulRows[3].pctError).toBeCloseTo(0, 6);
    expect(report.triadRow.pctError).toBeCloseTo(0, 6);
    expect(report.cacheComparison.predictedRatio).toBeGreaterThan(1);
    expect(report.cacheComparison.measuredRatio).toBeCloseTo(0.095 / 0.012, 6);
  });
});
