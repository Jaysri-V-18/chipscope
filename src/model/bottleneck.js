/**
 * ChipScope Bottleneck & Upgrade Advisor
 *
 * Pure educational model. No UI code.
 * Never re-implements evaluate() formulas or adjusts Amdahl speedup separately;
 * tests upgrades strictly by changing inputs and calling evaluate().
 */

import { evaluate } from './roofline.js';
import coefficients from '../../data/coefficients.json';

function buildUpgradeReason(upgradeId, baseline, upgraded, speedup) {
  const pctFaster = Math.round((speedup - 1) * 100);

  if (upgradeId === 'bandwidth') {
    if (baseline.bound === 'memory') {
      return `The task spends most of its time waiting for memory, so doubling memory highway speed cuts data-transfer wait time and makes it about ${speedup.toFixed(2)}x faster.`;
    }
    return `The task is mostly limited by calculation right now, so doubling memory highway speed only improves total time by ${pctFaster}%.`;
  }

  if (upgradeId === 'cache') {
    if (baseline.bound === 'memory') {
      return `A larger on-chip scratchpad reduces off-chip memory traffic (illustrative assumption), easing the memory wait for a ${speedup.toFixed(2)}x speedup.`;
    }
    return `Because the task is limited by calculation rather than memory traffic, reducing memory transfers gives only a ${pctFaster}% change.`;
  }

  if (upgradeId === 'clock') {
    if (baseline.bound === 'compute') {
      return `The task is limited by calculation, and doubling clock speed speeds up both parallel and serial math steps for a ${speedup.toFixed(2)}x speedup.`;
    }
    return `Because the chip is waiting for memory, doubling clock speed leaves total time ${speedup > 1.01 ? `${pctFaster}% faster` : 'virtually unchanged'}.`;
  }

  // cores
  if (baseline.bound === 'compute') {
    return upgraded.amdahlCeilingGFLOPS > baseline.amdahlCeilingGFLOPS
      ? `The task is limited by calculation, so doubling worker units shares the parallel math for a ${speedup.toFixed(2)}x speedup (still bounded by any serial steps).`
      : `Doubling worker units helps parallel math, yielding a ${speedup.toFixed(2)}x speedup.`;
  }
  return `Because the chip is waiting for memory, adding more worker units leaves total time ${speedup > 1.01 ? `${pctFaster}% faster` : 'unchanged'}.`;
}

/**
 * Evaluate 4 single-knob upgrades separately using evaluate() and rank by speedup.
 *
 * @param {object} chip
 * @param {object} workload
 * @param {object} options
 * @returns {{ baseline: object, upgrades: Array<object>, bestUpgrade: object }}
 */
export function analyzeUpgrades(chip, workload, options) {
  const baseline = evaluate(chip, workload, options);

  // Illustrative educational heuristic from data/coefficients.json:
  // doubling on-chip cache is assumed to reduce off-chip bytesMoved by cacheDoublingBytesFactor.
  const cacheFactor = coefficients.bottleneck.cacheDoublingBytesFactor;

  const candidates = [
    {
      id: 'cores',
      label: 'Double worker units',
      jargon: '2x cores',
      chip: { ...chip, cores: chip.cores * 2 },
      workload,
    },
    {
      id: 'clock',
      label: 'Double clock speed',
      jargon: '2x clockGHz',
      chip: { ...chip, clockGHz: chip.clockGHz * 2 },
      workload,
    },
    {
      id: 'bandwidth',
      label: 'Double memory bandwidth',
      jargon: '2x bandwidthGBs',
      chip: { ...chip, bandwidthGBs: chip.bandwidthGBs * 2 },
      workload,
    },
    {
      id: 'cache',
      label: 'Double on-chip cache',
      jargon: '2x cacheKB',
      chip: { ...chip, cacheKB: chip.cacheKB * 2 },
      workload: { ...workload, bytesMoved: workload.bytesMoved * cacheFactor },
    },
  ];

  const upgrades = candidates
    .map((candidate) => {
      const upgraded = evaluate(candidate.chip, candidate.workload, options);
      const speedup = baseline.timeSeconds / upgraded.timeSeconds;
      return {
        id: candidate.id,
        label: candidate.label,
        jargon: candidate.jargon,
        speedup,
        newTimeSeconds: upgraded.timeSeconds,
        achievedGFLOPS: upgraded.achievedGFLOPS,
        bound: upgraded.bound,
        reason: buildUpgradeReason(candidate.id, baseline, upgraded, speedup),
      };
    })
    .sort((a, b) => b.speedup - a.speedup);

  return {
    baseline,
    upgrades,
    bestUpgrade: upgrades[0],
  };
}

/**
 * Break down the gap between modelled achieved performance and the ideal roofline upper bound
 * by relaxing one assumption at a time and re-running evaluate().
 *
 * @param {object} chip
 * @param {object} workload
 * @param {object} options
 * @returns {{ baseline: object, efficiencyPct: number, causes: Array<object> }}
 */
export function explainPerformanceGap(chip, workload, options) {
  const baseline = evaluate(chip, workload, options);

  const relaxations = [
    {
      id: 'eta',
      label: 'Scheduling & vectorization losses',
      jargon: 'Set eta = 1',
      alreadyIdeal: options.eta >= 1,
      relaxedOptions: { ...options, eta: 1 },
    },
    {
      id: 'amdahl',
      label: 'Unparallelizable serial steps',
      jargon: 'Turn off Amdahl limit',
      alreadyIdeal: !options.useAmdahl,
      relaxedOptions: { ...options, useAmdahl: false },
    },
    {
      id: 'overlap',
      label: 'Waiting for math and memory in turn',
      jargon: 'Set overlapMode = "ideal"',
      alreadyIdeal: options.overlapMode === 'ideal',
      relaxedOptions: { ...options, overlapMode: 'ideal' },
    },
  ];

  const causes = relaxations.map((item) => {
    const relaxed = evaluate(chip, workload, item.relaxedOptions);
    const recoveredEfficiency = Math.max(0, relaxed.efficiency - baseline.efficiency);
    const recoveredPctPoints = recoveredEfficiency * 100;
    const recoveredGFLOPS = Math.max(0, relaxed.achievedGFLOPS - baseline.achievedGFLOPS);

    return {
      id: item.id,
      label: item.label,
      jargon: item.jargon,
      alreadyIdeal: item.alreadyIdeal,
      recoveredEfficiency,
      recoveredPctPoints,
      recoveredGFLOPS,
      newEfficiency: relaxed.efficiency,
    };
  });

  return {
    baseline,
    efficiencyPct: Math.round(baseline.efficiency * 100),
    causes,
  };
}
