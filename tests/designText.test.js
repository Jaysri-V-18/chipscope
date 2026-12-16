import { describe, it, expect } from 'vitest';
import {
  describeDesignPlainEnglish,
  getPlainWorkloadName,
  formatEstimatedCostBadge,
} from '../src/ui/designText.js';
import presets from '../data/presets.json';

describe('plain-English text-generation helpers', () => {
  it('describes a memory-bound high-bandwidth winner in plain English', () => {
    const design = {
      bound: 'memory',
      chip: { cores: 8, clockGHz: 1.5, bandwidthGBs: 3000, cacheKB: 4096 },
    };

    const text = describeDesignPlainEnglish(design);
    expect(text).toBe('8 cores, very fast memory');
  });

  it('describes a compute-bound high-clock winner in plain English', () => {
    const design = {
      bound: 'compute',
      chip: { cores: 64, clockGHz: 3.5, bandwidthGBs: 100, cacheKB: 4096 },
    };

    const text = describeDesignPlainEnglish(design);
    expect(text).toBe('64 cores at high clock speed, modest memory');
  });

  it('handles missing winner gracefully', () => {
    expect(describeDesignPlainEnglish(null)).toBe('No chip fits inside these limits');
  });

  it('maps workload presets to plain-English names', () => {
    const llm = presets.workloads.find((w) => w.id === 'llm-text-gen');
    expect(getPlainWorkloadName(llm)).toBe('AI text generation');
  });

  it('formats estimated cost badges cleanly', () => {
    expect(formatEstimatedCostBadge(142.4)).toBe('~$142 est. cost');
    expect(formatEstimatedCostBadge(Infinity)).toBe('Cost N/A (est.)');
  });
});
