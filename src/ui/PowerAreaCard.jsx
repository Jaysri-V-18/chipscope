import React from 'react';

function BreakdownRow({ label, jargon, value, unit, total }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="text-si-text">
        {label}{' '}
        {jargon && <span className="text-[11px] text-si-muted">({jargon})</span>}
      </span>
      <span className="font-mono text-si-text">
        {value.toFixed(1)} {unit}{' '}
        <span className="text-[11px] text-si-muted">({pct}%)</span>
      </span>
    </div>
  );
}

/**
 * Small card showing simplified power and silicon area estimates and breakdowns.
 */
export default function PowerAreaCard({ power, area, includeStatic }) {
  return (
    <section
      aria-label="Power and area simplified estimates"
      className="space-y-4 rounded-xl border border-si-border bg-si-surface p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-si-text">Power and area</h2>
          <p className="text-xs text-si-muted">
            Simplified estimate · Illustrative coefficients.
          </p>
        </div>
        <span className="rounded-full border border-si-accent si-tint-accent px-2.5 py-0.5 text-xs font-medium text-si-text">
          Simplified Estimate
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Power summary + breakdown */}
        <div className="space-y-2.5 rounded-lg border border-si-border bg-si-bg p-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-si-text">
                Total power estimate
              </div>
              <div className="text-[11px] text-si-muted">
                totalWatts · dynamic power estimate + memory
                {includeStatic ? ' + leakage' : ''}
              </div>
            </div>
            <span className="rounded bg-si-surface-muted px-1.5 py-0.5 text-[10px] text-si-muted">
              Simplified estimate
            </span>
          </div>

          <div className="font-mono text-xl font-semibold text-si-text">
            {power.totalWatts.toFixed(1)}{' '}
            <span className="text-xs font-normal text-si-muted">W</span>
          </div>

          <div className="space-y-1 border-t border-si-border pt-2">
            <BreakdownRow
              label="Dynamic power estimate"
              jargon="dynamicWatts"
              value={power.dynamicWatts}
              unit="W"
              total={power.totalWatts}
            />
            <BreakdownRow
              label="Memory interface"
              jargon="memoryWatts"
              value={power.memoryWatts}
              unit="W"
              total={power.totalWatts}
            />
            <BreakdownRow
              label={includeStatic ? 'Idle leakage' : 'Idle leakage (excluded)'}
              jargon="staticWatts"
              value={power.staticWatts}
              unit="W"
              total={power.totalWatts}
            />
          </div>
        </div>

        {/* Area summary + breakdown */}
        <div className="space-y-2.5 rounded-lg border border-si-border bg-si-bg p-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-si-text">
                Chip size estimate
              </div>
              <div className="text-[11px] text-si-muted">
                totalMm2 · simplified silicon footprint
              </div>
            </div>
            <span className="rounded bg-si-surface-muted px-1.5 py-0.5 text-[10px] text-si-muted">
              Simplified estimate
            </span>
          </div>

          <div className="font-mono text-xl font-semibold text-si-text">
            {area.totalMm2.toFixed(1)}{' '}
            <span className="text-xs font-normal text-si-muted">mm²</span>
          </div>

          <div className="space-y-1 border-t border-si-border pt-2">
            <BreakdownRow
              label="Worker units"
              jargon="cores"
              value={area.breakdown.coresMm2}
              unit="mm²"
              total={area.totalMm2}
            />
            <BreakdownRow
              label="On-chip scratchpad"
              jargon="cache"
              value={area.breakdown.cacheMm2}
              unit="mm²"
              total={area.totalMm2}
            />
            <BreakdownRow
              label="Memory connections"
              jargon="memory PHY"
              value={area.breakdown.memoryPhyMm2}
              unit="mm²"
              total={area.totalMm2}
            />
            <BreakdownRow
              label="Shared control logic"
              jargon="uncore"
              value={area.breakdown.uncoreMm2}
              unit="mm²"
              total={area.totalMm2}
            />
          </div>
        </div>
      </div>

      <p className="text-xs text-si-muted">
        Illustrative coefficients. Values show rough scaling trends only, not real chip power or die area.
      </p>
    </section>
  );
}
