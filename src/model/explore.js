/**
 * ChipScope Virtual Chip Design Explorer
 *
 * Pure educational model. No UI code.
 * Reuses evaluate(), powerEstimate(), areaEstimate(), packageCost(), rawDieCost(),
 * and analyzeUpgrades() without duplicating any formula.
 */

import { evaluate } from './roofline.js';
import { powerEstimate } from './power.js';
import { areaEstimate } from './area.js';
import { packageCost } from './chiplet.js';
import { rawDieCost, diesPerWafer, dieYield } from './yield.js';
import { analyzeUpgrades } from './bottleneck.js';
import coefficients from '../../data/coefficients.json';
import presets from '../../data/presets.json';

function getObjectiveValue(item, objective) {
  if (objective === 'energy') return item.energyJoules;
  if (objective === 'cost') return item.costUsd;
  return item.timeSeconds;
}

function compareByObjective(a, b, objective) {
  const diff = getObjectiveValue(a, objective) - getObjectiveValue(b, objective);
  if (diff !== 0) return diff;
  return a.timeSeconds - b.timeSeconds;
}

function buildGridCandidates(powerOptions) {
  const { grid, baseChipDefaults } = coefficients.explore;
  const candidates = [];

  for (const cores of grid.cores) {
    for (const clockGHz of grid.clockGHz) {
      for (const bandwidthGBs of grid.bandwidthGBs) {
        for (const cacheKB of grid.cacheKB) {
          const chip = {
            cores,
            clockGHz,
            flopsPerCycle: baseChipDefaults.flopsPerCycle,
            bandwidthGBs,
            cacheKB,
            voltage: baseChipDefaults.voltage,
            activity: baseChipDefaults.activity,
          };
          const power = powerEstimate(chip, powerOptions);
          const area = areaEstimate(chip);
          const pkg = packageCost([area.totalMm2]);

          // Also compute rawDieCost directly via yield.js so rawDieCost is reused explicitly
          const yDie = dieYield(area.totalMm2, coefficients.costAndYield.defaults.defectDensityPerCm2);
          const dpw = diesPerWafer(area.totalMm2);
          const rawCost = rawDieCost(
            coefficients.costAndYield.defaults.waferCost,
            dpw.count,
            yDie
          );

          candidates.push({
            id: `${cores}c-${clockGHz}GHz-${bandwidthGBs}GBs-${cacheKB}KB`,
            chip,
            power,
            area,
            totalWatts: power.totalWatts,
            totalMm2: area.totalMm2,
            costUsd: pkg.costPerGoodPackage,
            rawDieCostUsd: rawCost,
          });
        }
      }
    }
  }

  return candidates;
}

function evaluateCandidates(precomputed, workload, constraints, objective, evalOptions, baselineTimeSeconds) {
  const feasible = [];
  const rejected = [];

  for (const base of precomputed) {
    const perf = evaluate(base.chip, workload, evalOptions);
    const energyJoules = base.totalWatts * perf.timeSeconds;
    const baselineSpeedup =
      baselineTimeSeconds > 0 ? baselineTimeSeconds / perf.timeSeconds : 1;

    const reasons = [];
    const violations = [];

    if (constraints.maxWatts != null && base.totalWatts > constraints.maxWatts) {
      reasons.push(`needs ${base.totalWatts.toFixed(0)} W, limit ${constraints.maxWatts} W`);
      violations.push({
        key: 'maxWatts',
        label: 'power limit',
        actual: base.totalWatts,
        limit: constraints.maxWatts,
        unit: 'W',
      });
    }

    if (constraints.maxMm2 != null && base.totalMm2 > constraints.maxMm2) {
      reasons.push(`needs ${base.totalMm2.toFixed(0)} mm², limit ${constraints.maxMm2} mm²`);
      violations.push({
        key: 'maxMm2',
        label: 'area limit',
        actual: base.totalMm2,
        limit: constraints.maxMm2,
        unit: 'mm²',
      });
    }

    if (
      constraints.minSpeedupVsBaseline != null &&
      baselineSpeedup < constraints.minSpeedupVsBaseline
    ) {
      reasons.push(
        `speedup ${baselineSpeedup.toFixed(2)}x vs baseline, limit ${constraints.minSpeedupVsBaseline}x`
      );
      violations.push({
        key: 'minSpeedupVsBaseline',
        label: 'minimum speedup',
        actual: baselineSpeedup,
        limit: constraints.minSpeedupVsBaseline,
        unit: 'x',
      });
    }

    if (constraints.maxCostUsd != null && base.costUsd > constraints.maxCostUsd) {
      const costText = Number.isFinite(base.costUsd)
        ? `$${base.costUsd.toFixed(0)}`
        : 'not viable';
      reasons.push(`costs ${costText}, limit $${constraints.maxCostUsd}`);
      violations.push({
        key: 'maxCostUsd',
        label: 'cost limit',
        actual: base.costUsd,
        limit: constraints.maxCostUsd,
        unit: '$',
      });
    }

    const record = {
      ...base,
      perf,
      timeSeconds: perf.timeSeconds,
      achievedGFLOPS: perf.achievedGFLOPS,
      bound: perf.bound,
      computeShare: perf.computeShare,
      memoryShare: perf.memoryShare,
      computeBusy: perf.computeBusy,
      memoryBusy: perf.memoryBusy,
      energyJoules,
      baselineSpeedup,
      reasons,
      violations,
    };

    if (reasons.length === 0) {
      feasible.push(record);
    } else {
      rejected.push(record);
    }
  }

  feasible.sort((a, b) => compareByObjective(a, b, objective));
  rejected.sort((a, b) => compareByObjective(a, b, objective));

  return { feasible, rejected };
}

function computeParetoFront(feasible) {
  if (feasible.length === 0) return [];

  const byTime = [...feasible].sort((a, b) => {
    if (a.timeSeconds !== b.timeSeconds) return a.timeSeconds - b.timeSeconds;
    return a.totalWatts - b.totalWatts;
  });

  const front = [];
  let minWattsSeen = Infinity;

  for (const item of byTime) {
    if (item.totalWatts < minWattsSeen) {
      front.push(item);
      minWattsSeen = item.totalWatts;
    }
  }

  return front;
}

function buildCounterfactual(rejected, winner, objective) {
  const singleViolation = rejected.filter(
    (item) => item.violations.length === 1 && Number.isFinite(getObjectiveValue(item, objective))
  );

  if (singleViolation.length === 0) {
    return null;
  }

  const betterCandidates = winner
    ? singleViolation.filter((item) => compareByObjective(item, winner, objective) < 0)
    : singleViolation;

  const target = betterCandidates[0] ?? singleViolation[0];
  const v = target.violations[0];
  const beatsWinner = winner ? compareByObjective(target, winner, objective) < 0 : true;
  const speedupVsWinner = winner ? winner.timeSeconds / target.timeSeconds : null;

  let neededLimitText = '';
  if (v.key === 'maxWatts') {
    neededLimitText = `${Math.ceil(v.actual)} W`;
  } else if (v.key === 'maxMm2') {
    neededLimitText = `${Math.ceil(v.actual)} mm²`;
  } else if (v.key === 'maxCostUsd') {
    neededLimitText = `$${Math.ceil(v.actual)}`;
  } else {
    neededLimitText = `${v.actual.toFixed(2)}x`;
  }

  let summary;
  if (winner && beatsWinner) {
    const speedNote =
      speedupVsWinner != null ? `, ${speedupVsWinner.toFixed(2)}x faster` : '';
    summary = `${target.chip.cores} cores @ ${target.chip.clockGHz.toFixed(
      1
    )} GHz, ${target.chip.bandwidthGBs} GB/s would win if the ${v.label} were ${neededLimitText}${speedNote}.`;
  } else if (!winner) {
    summary = `No design fits current limits; raising the ${v.label} to ${neededLimitText} makes ${target.chip.cores} cores @ ${target.chip.clockGHz.toFixed(
      1
    )} GHz, ${target.chip.bandwidthGBs} GB/s feasible.`;
  } else {
    summary = `Relaxing the ${v.label} to ${neededLimitText} unlocks ${target.chip.cores} cores @ ${target.chip.clockGHz.toFixed(
      1
    )} GHz, ${target.chip.bandwidthGBs} GB/s, though the current winner remains better on this objective.`;
  }

  return {
    candidate: target,
    violation: v,
    neededLimitText,
    beatsWinner,
    speedupVsWinner,
    summary,
  };
}

function buildExplanation(winner, workload, evalOptions) {
  if (!winner) {
    return 'No candidate in the search grid fits within both the power and chip-size limits. Try raising the power or area budget to see winning designs.';
  }

  const advisor = analyzeUpgrades(winner.chip, workload, evalOptions);
  const coresUpgrade = advisor.upgrades.find((u) => u.id === 'cores');
  const bwUpgrade = advisor.upgrades.find((u) => u.id === 'bandwidth');
  const clockUpgrade = advisor.upgrades.find((u) => u.id === 'clock');

  const memPct = Math.round(winner.memoryShare * 100);
  const calcPct = 100 - memPct;
  const computeBusyPct = Math.round(winner.perf.computeBusy * 100);
  const memoryBusyPct = Math.round(winner.perf.memoryBusy * 100);

  if (evalOptions.overlapMode === 'ideal') {
    if (winner.bound === 'memory') {
      const waitPct = Math.max(0, 100 - computeBusyPct);
      return `The winner spends its budget on memory bandwidth (${winner.chip.bandwidthGBs} GB/s) because the chip spends more time waiting for memory than calculating (calculating units are busy ${computeBusyPct}% of the time and wait for data about ${waitPct}% of the time). Doubling cores instead gives only ${coresUpgrade.speedup.toFixed(
        2
      )}x, whereas doubling bandwidth gives ${bwUpgrade.speedup.toFixed(
        2
      )}x (simplified estimate).`;
    }

    return `The winner invests its budget in calculation capacity (${winner.chip.cores} cores at ${winner.chip.clockGHz.toFixed(
      1
    )} GHz) because calculation is the bottleneck: the calculating units stay 100% busy while memory is busy ${memoryBusyPct}% of the time. Doubling cores gives ${coresUpgrade.speedup.toFixed(
      2
    )}x and doubling clock gives ${clockUpgrade.speedup.toFixed(
      2
    )}x, while doubling memory bandwidth gives ${bwUpgrade.speedup.toFixed(
      2
    )}x (simplified estimate).`;
  }

  if (winner.bound === 'memory') {
    return `The winner spends its budget on memory bandwidth (${winner.chip.bandwidthGBs} GB/s) because this workload spends ${memPct}% of its time waiting for memory (with no overlap). Doubling cores instead gives only ${coresUpgrade.speedup.toFixed(
      2
    )}x, whereas doubling bandwidth gives ${bwUpgrade.speedup.toFixed(
      2
    )}x (simplified estimate).`;
  }

  return `The winner invests its budget in calculation capacity (${winner.chip.cores} cores at ${winner.chip.clockGHz.toFixed(
    1
  )} GHz) because this workload spends ${calcPct}% of its time calculating (with no overlap). Doubling cores gives ${coresUpgrade.speedup.toFixed(
    2
  )}x and doubling clock gives ${clockUpgrade.speedup.toFixed(
    2
  )}x, while doubling memory bandwidth gives ${bwUpgrade.speedup.toFixed(
    2
  )}x (simplified estimate).`;
}

/**
 * Search a discrete virtual-chip grid under user constraints and objective.
 *
 * @param {object} workload
 * @param {object} constraints - { maxWatts, maxMm2, minSpeedupVsBaseline?, maxCostUsd? }
 * @param {"time" | "energy" | "cost"} [objective]
 * @param {object} [options]
 * @returns {object}
 */
export function explore(workload, constraints = {}, objective = 'time', options = {}) {
  const defaults = coefficients.defaultOptions;
  const exploreCfg = coefficients.explore;

  const evalOptions = {
    eta: options.eta ?? defaults.eta,
    overlapMode: options.overlapMode ?? defaults.overlapMode,
    useAmdahl: options.useAmdahl ?? defaults.useAmdahl,
  };

  const powerOptions = {
    includeStatic: options.includeStatic ?? defaults.includeStatic,
    voltageFollowsFrequency:
      options.voltageFollowsFrequency ?? defaults.voltageFollowsFrequency,
  };

  const baselineChip =
    presets.chips.find((c) => c.id === exploreCfg.baselineChipId) ?? presets.chips[0];
  const baselinePerf = evaluate(baselineChip, workload, evalOptions);

  const precomputed = buildGridCandidates(powerOptions);
  const { feasible, rejected } = evaluateCandidates(
    precomputed,
    workload,
    constraints,
    objective,
    evalOptions,
    baselinePerf.timeSeconds
  );

  const paretoFront = computeParetoFront(feasible);
  const winner = feasible[0] ?? null;
  const baselineSpeedup = winner
    ? baselinePerf.timeSeconds / winner.timeSeconds
    : null;

  // Robustness check across eta in {0.3, 0.6, 0.9} and both overlap modes
  const runs = [];
  for (const eta of exploreCfg.robustness.etas) {
    for (const overlapMode of exploreCfg.robustness.overlapModes) {
      const rOpts = { ...evalOptions, eta, overlapMode };
      const rBase = evaluate(baselineChip, workload, rOpts);
      const rSearch = evaluateCandidates(
        precomputed,
        workload,
        constraints,
        objective,
        rOpts,
        rBase.timeSeconds
      );
      const rWinner = rSearch.feasible[0] ?? null;
      runs.push({
        eta,
        overlapMode,
        winnerId: rWinner ? rWinner.id : null,
        winner: rWinner,
      });
    }
  }

  const changedRuns = runs.filter(
    (r) => (r.winnerId ?? null) !== (winner ? winner.id : null)
  );
  const sameWinner = changedRuns.length === 0;
  let robustnessSummary;
  if (!winner) {
    robustnessSummary =
      'No feasible winner under current constraints; robustness checks also found no feasible design.';
  } else if (sameWinner) {
    robustnessSummary = `Robust: the exact same winning chip (${winner.id}) stays #1 across all ${runs.length} assumption checks (eta in ${exploreCfg.robustness.etas.join(
      ', '
    )} and both overlap modes).`;
  } else {
    const firstDiff = changedRuns[0];
    robustnessSummary = `Sensitive: the winner changes under ${changedRuns.length} of ${runs.length} assumption checks (for example, at eta = ${firstDiff.eta} and overlap = "${firstDiff.overlapMode}", ${
      firstDiff.winnerId ?? 'no design'
    } takes #1).`;
  }

  const counterfactual = buildCounterfactual(rejected, winner, objective);
  const explanation = buildExplanation(winner, workload, evalOptions);

  return {
    feasible,
    rejected,
    paretoFront,
    winner,
    baselineChipName: baselineChip.name,
    baselineSpeedup,
    robustness: {
      sameWinner,
      summary: robustnessSummary,
      runs,
    },
    counterfactual,
    explanation,
  };
}
