import React, { useEffect, useMemo, useState } from 'react';
import coefficients from '../../data/coefficients.json';
import { simulatePipeline } from '../model/pipeline.js';

const STAGE_STYLES = {
  IF: 'si-tint-accent text-si-text',
  ID: 'si-tint-memory text-si-text',
  EX: 'si-tint-calculating text-si-text',
  MEM: 'si-tint-winner text-si-text',
  WB: 'si-tint-success text-si-text',
  stall: 'si-tint-danger text-si-text font-semibold',
};

/**
 * Classic 5-Stage Pipeline Simulator UI.
 */
export default function PipelineView({ demoPreset = null }) {
  const cfg = coefficients.pipeline;
  const [code, setCode] = useState(cfg.examples[0].code);
  const [forwarding, setForwarding] = useState(cfg.defaults.forwarding);
  const [branchMode, setBranchMode] = useState(cfg.defaults.branchMode);

  useEffect(() => {
    if (!demoPreset) return;
    if (demoPreset.code != null) setCode(demoPreset.code);
    if (demoPreset.forwarding != null) setForwarding(demoPreset.forwarding);
    if (demoPreset.branchMode != null) setBranchMode(demoPreset.branchMode);
  }, [demoPreset?.key]);

  const simResult = useMemo(() => {
    try {
      return {
        data: simulatePipeline(code, { forwarding, branchMode }),
        error: null,
      };
    } catch (err) {
      return {
        data: null,
        error: err.message,
      };
    }
  }, [code, forwarding, branchMode]);

  const sim = simResult.data;

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-xl border border-si-border bg-si-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-si-text">
              5-Stage Instruction Pipeline Simulator{' '}
              <span className="text-xs font-normal text-si-muted">
                (IF · ID · EX · MEM · WB)
              </span>
            </h2>
            <p className="text-xs text-si-muted">
              See how data dependencies and branch decisions create waiting bubbles (stalls).
            </p>
          </div>
          <span className="rounded-full border border-si-accent si-tint-accent px-3 py-1 text-xs font-medium text-si-text">
            Simplified Estimate
          </span>
        </div>

        {/* Built-in examples */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-si-muted">
            Built-in examples:
          </span>
          {cfg.examples.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => setCode(ex.code)}
              className={`rounded-lg border px-3 py-1.5 text-xs transition ${
                code.trim() === ex.code.trim()
                  ? 'border-si-accent si-tint-accent text-si-text'
                  : 'border-si-border bg-si-bg text-si-muted hover:border-si-accent hover:text-si-text'
              }`}
            >
              {ex.name}
            </button>
          ))}
        </div>

        {/* Assembly editor + toggles */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-1.5 lg:col-span-7">
            <label
              htmlFor="pipeline-code"
              className="block text-xs font-medium text-si-text"
            >
              Assembly lines{' '}
              <span className="text-[11px] font-normal text-si-muted">
                (ADD rd,rs,rt | SUB rd,rs,rt | LW rt,offset(rs) | SW rt,offset(rs) | BEQ rs,rt,label T|N)
              </span>
            </label>
            <textarea
              id="pipeline-code"
              rows={5}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              className="w-full rounded-xl border border-si-border bg-si-bg p-3 font-mono text-xs text-si-text focus:border-si-accent"
            />
            {simResult.error && (
              <p className="rounded-lg border border-si-danger si-tint-danger px-3 py-2 text-xs text-si-text">
                {simResult.error}
              </p>
            )}
          </div>

          <div className="space-y-3 lg:col-span-5">
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-si-border bg-si-bg p-3.5">
              <input
                type="checkbox"
                checked={forwarding}
                onChange={(e) => setForwarding(e.target.checked)}
                className="mt-0.5 h-4 w-4"
              />
              <div className="text-xs">
                <div className="font-semibold text-si-text">
                  Pass results directly between stages
                </div>
                <div className="text-[11px] text-si-muted">
                  Data forwarding: {forwarding ? 'ON' : 'OFF'}
                </div>
              </div>
            </label>

            <div className="space-y-1.5 rounded-xl border border-si-border bg-si-bg p-3.5">
              <div className="text-xs font-semibold text-si-text">
                How branches are handled{' '}
                <span className="font-normal text-si-muted">(branch mode)</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setBranchMode('alwaysStall')}
                  className={`rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                    branchMode === 'alwaysStall'
                      ? 'border-si-accent si-tint-accent text-si-text'
                      : 'border-si-border bg-si-surface text-si-muted hover:border-si-accent hover:text-si-text'
                  }`}
                >
                  <div className="font-medium">Always wait</div>
                  <div className="text-[10px] text-si-muted">always stall (2 bubbles)</div>
                </button>
                <button
                  type="button"
                  onClick={() => setBranchMode('predictNotTaken')}
                  className={`rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                    branchMode === 'predictNotTaken'
                      ? 'border-si-accent si-tint-accent text-si-text'
                      : 'border-si-border bg-si-surface text-si-muted hover:border-si-accent hover:text-si-text'
                  }`}
                >
                  <div className="font-medium">Guess not taken</div>
                  <div className="text-[10px] text-si-muted">predict not-taken</div>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Metrics + Cycle-by-Cycle Table */}
      {sim && (
        <section className="space-y-4 rounded-xl border border-si-border bg-si-surface p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-si-border bg-si-bg p-3.5">
              <div className="text-xs text-si-muted">
                Total cycles (simplified estimate)
              </div>
              <div className="mt-1 font-mono text-2xl font-semibold text-si-text">
                {sim.totalCycles}
              </div>
            </div>

            <div className="rounded-lg border border-si-border bg-si-bg p-3.5">
              <div className="text-xs text-si-muted">
                Wasted wait cycles (stall cycles)
              </div>
              <div className="mt-1 font-mono text-2xl font-semibold text-si-danger">
                {sim.stallCycles}
              </div>
            </div>

            <div className="rounded-lg border border-si-border bg-si-bg p-3.5">
              <div className="text-xs text-si-muted">
                Cycles per instruction (CPI)
              </div>
              <div className="mt-1 font-mono text-2xl font-semibold text-si-accent">
                {sim.rows.length > 0 ? sim.cpi.toFixed(2) : '—'}
              </div>
            </div>
          </div>

          {sim.rows.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-si-border bg-si-bg p-3">
              <table className="w-full border-collapse text-center font-mono text-xs">
                <thead>
                  <tr className="border-b border-si-border text-si-muted">
                    <th className="py-2 pr-4 text-left font-sans text-xs">
                      Instruction
                    </th>
                    {Array.from({ length: sim.totalCycles }, (_, c) => (
                      <th key={c} className="min-w-[44px] px-1 py-2">
                        C{c + 1}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-si-border">
                  {sim.rows.map((row, idx) => (
                    <tr key={`${idx}-${row.raw}`}>
                      <td className="whitespace-nowrap py-2 pr-4 text-left font-semibold text-si-text">
                        {idx + 1}. {row.raw}
                      </td>
                      {row.cells.map((stage, cIdx) => (
                        <td key={cIdx} className="px-0.5 py-1.5">
                          {stage ? (
                            <span
                              className={`inline-block w-full rounded border px-1.5 py-1 text-[11px] ${
                                STAGE_STYLES[stage] ?? 'border-si-border text-si-text'
                              }`}
                            >
                              {stage}
                            </span>
                          ) : (
                            <span className="text-si-muted">·</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-lg border border-si-border bg-si-bg px-4 py-3 text-xs text-si-muted">
              Type one or more assembly instructions above (or pick a built-in example) to see the cycle-by-cycle pipeline.
            </p>
          )}
        </section>
      )}

      {/* Fixed Educational Assumptions */}
      <aside className="space-y-1.5 rounded-xl border border-si-winner si-tint-winner p-4 text-xs text-si-text">
        <div className="font-semibold text-si-text">
          Fixed Educational Pipeline Assumptions
        </div>
        <ul className="list-disc space-y-1 pl-5 text-si-muted">
          <li>One instruction fetched per cycle, in order (ideal no-stall time = instructions + 4).</li>
          <li>
            Registers are written in the first half of WB and read in the second half of ID, so a
            consumer&apos;s ID can happen in the same cycle as the producer&apos;s WB.
          </li>
          <li>
            Only RAW data hazards are modelled; SW is simplified as reading both registers in ID/EX.
          </li>
          <li>
            Forwarding ON passes ALU results after EX (0 stalls), while LW results are ready after MEM
            (1 stall for an immediate dependent instruction).
          </li>
          <li>
            Branches (BEQ) resolve in EX: &ldquo;always stall&rdquo; adds 2 bubble cycles per branch;
            &ldquo;predict not-taken&rdquo; has 0 penalty for N and flushes 2 cycles for T.
          </li>
        </ul>
      </aside>
    </div>
  );
}
