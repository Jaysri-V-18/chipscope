import { describe, it, expect } from 'vitest';
import {
  simulate,
  averageMemoryAccessTime,
  traversalAddresses,
  predictedSlowdownRatio,
} from '../src/model/cache.js';

describe('cache.js set-associative LRU simulator', () => {
  it('gives higher hit rate for row-major than column-major on an array larger than cache with large blocks', () => {
    const rows = 16;
    const cols = 16;
    const elementBytes = 4; // 1024-byte array
    const config = {
      cacheSizeBytes: 256, // smaller than 1024-byte array
      associativity: 2,
      blockSizeBytes: 32, // 8 elements per block
    };

    const rowSim = simulate(
      traversalAddresses(rows, cols, elementBytes, 'row'),
      config
    );
    const colSim = simulate(
      traversalAddresses(rows, cols, elementBytes, 'column'),
      config
    );

    expect(rowSim.hitRate).toBeGreaterThan(colSim.hitRate);
    expect(rowSim.hitRate).toBeCloseTo(7 / 8, 6);
    expect(predictedSlowdownRatio(rows, cols, config)).toBeGreaterThan(1);
  });

  it('matches hand-computed hit and miss counts', () => {
    /*
     * Hand calculation:
     *   cacheSizeBytes = 32, blockSizeBytes = 8, associativity = 2
     *   => 4 blocks total, 2 sets (set 0 and set 1), 2 ways per set.
     *   blockAddr = floor(addr / 8), setIndex = blockAddr % 2, tag = floor(blockAddr / 2).
     *
     *   Access sequence: [0, 4, 16, 20, 0, 32, 16, 4]
     *   1. addr  0 -> block 0 -> set 0, tag 0: MISS (set 0 LRU->MRU: [0])
     *   2. addr  4 -> block 0 -> set 0, tag 0: HIT  (set 0 LRU->MRU: [0])
     *   3. addr 16 -> block 2 -> set 0, tag 1: MISS (set 0 LRU->MRU: [0, 1])
     *   4. addr 20 -> block 2 -> set 0, tag 1: HIT  (set 0 LRU->MRU: [0, 1])
     *   5. addr  0 -> block 0 -> set 0, tag 0: HIT  (set 0 LRU->MRU: [1, 0])
     *   6. addr 32 -> block 4 -> set 0, tag 2: MISS (evicts LRU tag 1; set 0: [0, 2])
     *   7. addr 16 -> block 2 -> set 0, tag 1: MISS (evicts LRU tag 0; set 0: [2, 1])
     *   8. addr  4 -> block 0 -> set 0, tag 0: MISS (tag 0 was evicted; set 0: [1, 0])
     *
     *   Expected totals: hits = 3, misses = 5, hitRate = 3 / 8 = 0.375.
     */
    const config = { cacheSizeBytes: 32, associativity: 2, blockSizeBytes: 8 };
    const accesses = [0, 4, 16, 20, 0, 32, 16, 4];

    const res = simulate(accesses, config);

    expect(res).toEqual({
      hits: 3,
      misses: 5,
      hitRate: 0.375,
    });
  });

  it('evicts the least recently used block in a 2-way set when accessing three blocks in the same set', () => {
    // 16 bytes / 8-byte blocks / 2-way => 1 set with 2 ways (all blocks map to set 0)
    const config = { cacheSizeBytes: 16, associativity: 2, blockSizeBytes: 8 };

    // 0 (miss), 8 (miss), 0 (hit -> 8 is now LRU, 0 is MRU), 16 (miss -> evicts 8!)
    // Then 0 (hit, still in cache), 8 (miss, was evicted!)
    const accesses = [0, 8, 0, 16, 0, 8];
    const res = simulate(accesses, config);

    expect(res.hits).toBe(2);
    expect(res.misses).toBe(4);
  });

  it('computes AMAT correctly from hitRate, hitTime, and missPenalty', () => {
    expect(averageMemoryAccessTime(0.9, 1, 100)).toBeCloseTo(11, 10);
    expect(averageMemoryAccessTime(1.0, 2, 80)).toBeCloseTo(2, 10);
  });
});
