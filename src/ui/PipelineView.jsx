import React, { useEffect, useMemo, useState } from 'react';
import coefficients from '../../data/coefficients.json';
import { simulatePipeline } from '../model/pipeline.js';

const STAGE_STYLES = {
  IF: 'bg-sky-500/25 text-sky-200 border-sky-500/40',
  ID: 'bg-indigo-500/25 text-indigo-200 border-indigo-500/40',
  EX: 'bg-emerald-500/25 text-emerald-200 border-emerald-500/40',
  MEM: 'bg-purple-500/25 text-purple-200 border-purple-500/40',
  WB: 'bg-teal-500/25 text-teal-200 border-teal-500/40',
  stall: 'bg-rose-500/25 text-rose-200 border-rose-500/40 font-semibold',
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
      <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-white">
              5-Stage Instruction Pipeline Simulator{' '}
              <span className="text-xs font-normal text-slate-400">
                (IF · ID · EX · MEM · WB)
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              See how data dependencies and branch decisions create waiting bubbles (stalls).
            </p>
          </div>
          <span className="rounded-full border border-sky-500/40 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-200">
            Simplified Estimate
          </span>
        </div>

        {/* Built-in examples */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-300">
            Built-in examples:
          </span>
          {cfg.examples.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => setCode(ex.code)}
              className={`rounded-lg border px-3 py-1.5 text-xs transition ${
                code.trim() === ex.code.trim()
                  ? 'border-sky-400 bg-sky-500/20 text-white'
                  : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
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
              className="block text-xs font-medium text-slate-200"
            >
              Assembly lines{' '}
              <span className="text-[11px] font-normal text-slate-400">
                (ADD rd,rs,rt | SUB rd,rs,rt | LW rt,offset(rs) | SW rt,offset(rs) | BEQ rs,rt,label T|N)
              </span>
            </label>
            <textarea
              id="pipeline-code"
              rows={5}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
            />
            {simResult.error && (
              <p className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
                {simResult.error}
              </p>
            )}
          </div>

          <div className="space-y-3 lg:col-span-5">
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
              <input
                type="checkbox"
                checked={forwarding}
                onChange={(e) => setForwarding(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-sky-400"
              />
              <div className="text-xs">
                <div className="font-semibold text-slate-100">
                  Pass results directly between stages
                </div>
                <div className="text-[11px] text-slate-400">
                  Data forwarding: {forwarding ? 'ON' : 'OFF'}
                </div>
              </div>
            </label>

            <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
              <div className="text-xs font-semibold text-slate-100">
                How branches are handled{' '}
                <span className="font-normal text-slate-400">(branch mode)</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setBranchMode('alwaysStall')}
                  className={`rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                    branchMode === 'alwaysStall'
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div className="font-medium">Always wait</div>
                  <div className="text-[10px] opacity-75">always stall (2 bubbles)</div>
                </button>
                <button
                  type="button"
                  onClick={() => setBranchMode('predictNotTaken')}
                  className={`rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                    branchMode === 'predictNotTaken'
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div className="font-medium">Guess not taken</div>
                  <div className="text-[10px] opacity-75">predict not-taken</div>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Metrics + Cycle-by-Cycle Table */}
      {sim && (
        <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
              <div className="text-xs text-slate-400">
                Total cycles (simplified estimate)
              </div>
              <div className="mt-1 font-mono text-2xl font-semibold text-white">
                {sim.totalCycles}
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
              <div className="text-xs text-slate-400">
                Wasted wait cycles (stall cycles)
              </div>
              <div className="mt-1 font-mono text-2xl font-semibold text-rose-300">
                {sim.stallCycles}
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
              <div className="text-xs text-slate-400">
                Cycles per instruction (CPI)
              </div>
              <div className="mt-1 font-mono text-2xl font-semibold text-sky-300">
                {sim.rows.length > 0 ? sim.cpi.toFixed(2) : '—'}
              </div>
            </div>
          </div>

          {sim.rows.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <table className="w-full border-collapse text-center font-mono text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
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
                <tbody className="divide-y divide-slate-800/70">
                  {sim.rows.map((row, idx) => (
                    <tr key={`${idx}-${row.raw}`}>
                      <td className="whitespace-nowrap py-2 pr-4 text-left font-semibold text-slate-200">
                        {idx + 1}. {row.raw}
                      </td>
                      {row.cells.map((stage, cIdx) => (
                        <td key={cIdx} className="px-0.5 py-1.5">
                          {stage ? (
                            <span
                              className={`inline-block w-full rounded border px-1.5 py-1 text-[11px] ${
                                STAGE_STYLES[stage] ?? 'border-slate-700 text-slate-300'
                              }`}
                            >
                              {stage}
                            </span>
                          ) : (
                            <span className="text-slate-700">·</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-lg border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs text-slate-400">
              Type one or more assembly instructions above (or pick a built-in example) to see the cycle-by-cycle pipeline.
            </p>
          )}
        </section>
      )}

      {/* Fixed Educational Assumptions */}
      <aside className="space-y-1.5 rounded-xl border border-amber-500/30 bg-amber-950/15 p-4 text-xs text-slate-300">
        <div className="font-semibold text-amber-200">
          Fixed Educational Pipeline Assumptions
        </div>
        <ul className="list-disc space-y-1 pl-5 text-slate-400">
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
