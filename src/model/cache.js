/**
 * ChipScope Set-Associative Cache Simulator (LRU replacement)
 *
 * Pure educational model. No UI code.
 * Timing constants default from data/coefficients.json.
 */

import coefficients from '../../data/coefficients.json';

function runSimulation(accessAddresses, config, recordTrace) {
  if (!Array.isArray(accessAddresses)) {
    throw new Error('accessAddresses must be an array of byte addresses.');
  }
  if (!config) {
    throw new Error('simulate() requires a config object.');
  }

  const { cacheSizeBytes, associativity, blockSizeBytes } = config;
  if (cacheSizeBytes <= 0 || associativity <= 0 || blockSizeBytes <= 0) {
    throw new Error('cacheSizeBytes, associativity, and blockSizeBytes must be positive.');
  }

  const numBlocks = cacheSizeBytes / blockSizeBytes;
  const numSets = numBlocks / associativity;
  if (!Number.isInteger(numBlocks) || !Number.isInteger(numSets) || numSets < 1) {
    throw new Error(
      'cacheSizeBytes must be an integer multiple of (associativity * blockSizeBytes).'
    );
  }

  // Each set is an ordered array of tags: index 0 = LRU, last index = MRU
  const sets = Array.from({ length: numSets }, () => []);
  let hits = 0;
  let misses = 0;
  const trace = recordTrace ? new Array(accessAddresses.length) : null;

  for (let i = 0; i < accessAddresses.length; i += 1) {
    const addr = accessAddresses[i];
    const blockAddr = Math.floor(addr / blockSizeBytes);
    const setIndex = ((blockAddr % numSets) + numSets) % numSets;
    const tag = Math.floor(blockAddr / numSets);

    const set = sets[setIndex];
    const foundIdx = set.indexOf(tag);

    if (foundIdx !== -1) {
      hits += 1;
      set.splice(foundIdx, 1);
      set.push(tag);
      if (trace) trace[i] = true;
    } else {
      misses += 1;
      if (set.length >= associativity) {
        set.shift();
      }
      set.push(tag);
      if (trace) trace[i] = false;
    }
  }

  const total = hits + misses;
  const hitRate = total > 0 ? hits / total : 0;

  return trace ? { hits, misses, hitRate, trace } : { hits, misses, hitRate };
}

/**
 * Simulate a set-associative cache with LRU replacement.
 *
 * @param {number[]} accessAddresses
 * @param {{ cacheSizeBytes: number, associativity: number, blockSizeBytes: number }} config
 * @returns {{ hits: number, misses: number, hitRate: number }}
 */
export function simulate(accessAddresses, config) {
  return runSimulation(accessAddresses, config, false);
}

/**
 * Same simulation returning per-access hit/miss boolean trace for UI animation.
 */
export function simulateWithTrace(accessAddresses, config) {
  return runSimulation(accessAddresses, config, true);
}

/**
 * Compute Average Memory Access Time (AMAT).
 *
 * @param {number} hitRate - Fraction in [0, 1]
 * @param {number} [hitTime]
 * @param {number} [missPenalty]
 * @returns {number}
 */
export function averageMemoryAccessTime(hitRate, hitTime, missPenalty) {
  const timing = coefficients.cache.timing;
  const ht = hitTime ?? timing.hitTime;
  const mp = missPenalty ?? timing.missPenalty;
  return ht + (1 - hitRate) * mp;
}

/**
 * Generate byte access addresses for a row-major 2D array traversed in row or column order.
 *
 * @param {number} rows
 * @param {number} cols
 * @param {number} elementBytes
 * @param {"row" | "column"} order
 * @returns {number[]}
 */
export function traversalAddresses(rows, cols, elementBytes, order) {
  if (rows <= 0 || cols <= 0 || elementBytes <= 0) {
    throw new Error('rows, cols, and elementBytes must be positive.');
  }
  if (order !== 'row' && order !== 'column') {
    throw new Error('order must be "row" or "column".');
  }

  const addrs = [];
  if (order === 'row') {
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        addrs.push((r * cols + c) * elementBytes);
      }
    }
  } else {
    for (let c = 0; c < cols; c += 1) {
      for (let r = 0; r < rows; r += 1) {
        addrs.push((r * cols + c) * elementBytes);
      }
    }
  }
  return addrs;
}

/**
 * Predicted slowdown ratio = AMAT(column traversal) / AMAT(row traversal).
 *
 * @param {number} rows
 * @param {number} cols
 * @param {{ cacheSizeBytes: number, associativity: number, blockSizeBytes: number }} config
 * @param {number} [hitTime]
 * @param {number} [missPenalty]
 * @param {number} [elementBytes]
 * @returns {number}
 */
export function predictedSlowdownRatio(
  rows,
  cols,
  config,
  hitTime,
  missPenalty,
  elementBytes
) {
  const elemBytes = elementBytes ?? coefficients.cache.defaults.elementBytes;
  const rowSim = simulate(traversalAddresses(rows, cols, elemBytes, 'row'), config);
  const colSim = simulate(traversalAddresses(rows, cols, elemBytes, 'column'), config);

  const rowAmat = averageMemoryAccessTime(rowSim.hitRate, hitTime, missPenalty);
  const colAmat = averageMemoryAccessTime(colSim.hitRate, hitTime, missPenalty);
  return colAmat / rowAmat;
}
