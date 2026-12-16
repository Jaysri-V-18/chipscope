import React from 'react';
import coefficients from '../../data/coefficients.json';

/**
 * Visible panel displaying the simplified educational model assumptions.
 */
export default function AssumptionsPanel() {
  return (
    <aside
      aria-label="Model assumptions and disclaimers"
      className="rounded-xl border border-si-winner si-tint-winner p-5 text-sm text-si-text"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-si-text">
          What This Model Assumes
        </h2>
        <span className="rounded-full border border-si-winner bg-si-surface px-2.5 py-0.5 text-xs font-medium text-si-winner">
          Simplified Educational Model
        </span>
      </div>
      <p className="mb-3 text-xs text-si-muted">
        ChipScope is an educational learning tool, not a real chip-design simulator.
        Every output below is a simplified estimate.
      </p>
      <ul className="list-disc space-y-1.5 pl-5 text-si-text">
        {coefficients.assumptions.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </aside>
  );
}
