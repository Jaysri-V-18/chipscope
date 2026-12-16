/**
 * Validation Calibration & Prediction Helpers
 *
 * Strictly reuses evaluate() from src/model/roofline.js and
 * predictedSlowdownRatio() from src/model/cache.js.
 */

import { evaluate } from '../model/roofline.js';
import { predictedSlowdownRatio } from '../model/cache.js';
import workloads from '../../data/workloads.json';
import coefficients from '../../data/coefficients.json';
import presets from '../../data/presets.json';

/**
 * Calibrate a virtual chip from measured largest matmul and memory copy,
 * predict all matmul sizes via evaluate(), and compare cache slowdown ratio.
 *
 * @param {object} measured - Parsed contents of data/measured.json
 * @returns {object}
 */
export function buildValidationReport(measured) {
  const matmulDefs = workloads.matmuls;
  const largestDef = matmulDefs[matmulDefs.length - 1];
  const largestMeasured =
    measured.matmuls.find((m) => m.id === largestDef.id) ??
    measured.matmuls[measured.matmuls.length - 1];

  const calibratedPeakGFLOPS =
    largestDef.flops / (largestMeasured.medianSeconds * 1e9);
  const calibratedBandwidthGBs =
    workloads.triad.bytesMoved / (measured.triad.medianSeconds * 1e9);

  const baselinePreset = presets.chips[0];
  const calibratedChip = {
    cores: 1,
    clockGHz: 1,
    flopsPerCycle: calibratedPeakGFLOPS,
    bandwidthGBs: calibratedBandwidthGBs,
    cacheKB: baselinePreset.cacheKB,
    voltage: baselinePreset.voltage,
    activity: baselinePreset.activity,
  };

  // Calibrated peak & bandwidth already reflect sustained throughput on this machine,
  // so evaluate() is run with unpenalized effective settings (no tuning).
  const evalOptions = {
    eta: 1,
    overlapMode: 'ideal',
    useAmdahl: false,
  };

  const matmulRows = matmulDefs.map((def) => {
    const meas = measured.matmuls.find((m) => m.id === def.id);
    const pred = evaluate(calibratedChip, def, evalOptions);
    const measuredSeconds = meas ? meas.medianSeconds : null;
    const pctError =
      measuredSeconds && measuredSeconds > 0
        ? ((pred.timeSeconds - measuredSeconds) / measuredSeconds) * 100
        : null;

    return {
      id: def.id,
      name: def.name,
      n: def.n,
      isCalibrationPoint: def.id === largestDef.id,
      predictedSeconds: pred.timeSeconds,
      measuredSeconds,
      pctError,
      bound: pred.bound,
    };
  });

  const triadPred = evaluate(calibratedChip, workloads.triad, evalOptions);
  const triadRow = {
    id: workloads.triad.id,
    name: workloads.triad.name,
    isCalibrationPoint: true,
    predictedSeconds: triadPred.timeSeconds,
    measuredSeconds: measured.triad.medianSeconds,
    pctError:
      ((triadPred.timeSeconds - measured.triad.medianSeconds) /
        measured.triad.medianSeconds) *
      100,
  };

  const vc = coefficients.cache.validationCacheModel;
  const predictedCacheRatio = predictedSlowdownRatio(
    vc.rows,
    vc.cols,
    {
      cacheSizeBytes: vc.cacheSizeBytes,
      associativity: vc.associativity,
      blockSizeBytes: vc.blockSizeBytes,
    },
    undefined,
    undefined,
    vc.elementBytes
  );

  const measuredCacheRatio =
    measured.cache.slowdownRatio ??
    measured.cache.colMedianSeconds / measured.cache.rowMedianSeconds;

  const cachePctError =
    measuredCacheRatio > 0
      ? ((predictedCacheRatio - measuredCacheRatio) / measuredCacheRatio) * 100
      : null;

  return {
    machine: measured.machine,
    protocol: measured.protocol,
    calibratedPeakGFLOPS,
    calibratedBandwidthGBs,
    calibratedChip,
    matmulRows,
    triadRow,
    cacheComparison: {
      name: workloads.cache.name,
      predictedRatio: predictedCacheRatio,
      measuredRatio: measuredCacheRatio,
      pctError: cachePctError,
      simGridNote: `${vc.rows}×${vc.cols} sub-grid with ${vc.cacheSizeBytes} B ${vc.associativity}-way cache`,
    },
  };
}
