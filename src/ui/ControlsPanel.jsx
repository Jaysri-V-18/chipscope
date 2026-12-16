import React from 'react';
import coefficients from '../../data/coefficients.json';

function SliderRow({ id, label, jargon, value, displayValue, range, onChange, disabled = false, note = null }) {
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-slate-200">
          {label}{' '}
          {jargon && (
            <span className="text-xs font-normal text-slate-400">({jargon})</span>
          )}
        </label>
        <span className="font-mono text-sm text-sky-300">{displayValue}</span>
      </div>
      <input
        id={id}
        type="range"
        min={range.min}
        max={range.max}
        step={range.step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`w-full accent-sky-400 ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
      />
      {note && <p className="text-[11px] text-slate-400">{note}</p>}
    </div>
  );
}

/**
 * Controls for selecting presets, adjusting virtual chip parameters,
 * and toggling modeling options.
 */
export default function ControlsPanel({
  chipPresets,
  workloadPresets,
  selectedChipId,
  selectedWorkloadId,
  onSelectChipPreset,
  onSelectWorkloadPreset,
  chip,
  onChangeChipField,
  workload,
  options,
  onChangeOption,
}) {
  const { ranges } = coefficients;

  return (
    <section
      aria-label="Chip and workload controls"
      className="space-y-6 rounded-xl border border-slate-800 bg-slate-900/70 p-5"
    >
      <div className="space-y-4">
        <h2 className="text-base font-semibold text-white">
          1. Pick a Task &amp; Starting Chip
          <span className="ml-2 text-xs font-normal text-slate-400">
            (Illustrative presets)
          </span>
        </h2>

        <div className="space-y-1.5">
          <label
            htmlFor="workload-select"
            className="block text-sm font-medium text-slate-200"
          >
            Task to run{' '}
            <span className="text-xs font-normal text-slate-400">(workload preset)</span>
          </label>
          <select
            id="workload-select"
            value={selectedWorkloadId}
            onChange={(e) => onSelectWorkloadPreset(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
          >
            {workloadPresets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} — {w.shortLabel}
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-300">{workload.reason}</p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="chip-select"
            className="block text-sm font-medium text-slate-200"
          >
            Starting chip{' '}
            <span className="text-xs font-normal text-slate-400">(hardware preset)</span>
          </label>
          <select
            id="chip-select"
            value={selectedChipId}
            onChange={(e) => onSelectChipPreset(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
          >
            {chipPresets.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <hr className="border-slate-800" />

      <div className="space-y-4">
        <h2 className="text-base font-semibold text-white">
          2. Tune Virtual Chip
          <span className="ml-2 text-xs font-normal text-slate-400">
            (Illustrative values)
          </span>
        </h2>

        <SliderRow
          id="slider-cores"
          label="Worker units"
          jargon="cores"
          value={chip.cores}
          displayValue={`${chip.cores}`}
          range={ranges.cores}
          onChange={(v) => onChangeChipField('cores', v)}
        />
        <SliderRow
          id="slider-clock"
          label="Clock speed"
          jargon="clockGHz"
          value={chip.clockGHz}
          displayValue={`${chip.clockGHz.toFixed(1)} GHz`}
          range={ranges.clockGHz}
          onChange={(v) => onChangeChipField('clockGHz', v)}
        />
        <SliderRow
          id="slider-fpc"
          label="Math ops per tick per unit"
          jargon="flopsPerCycle"
          value={chip.flopsPerCycle}
          displayValue={`${chip.flopsPerCycle}`}
          range={ranges.flopsPerCycle}
          onChange={(v) => onChangeChipField('flopsPerCycle', v)}
        />
        <SliderRow
          id="slider-bw"
          label="Memory highway speed"
          jargon="bandwidthGBs"
          value={chip.bandwidthGBs}
          displayValue={`${chip.bandwidthGBs} GB/s`}
          range={ranges.bandwidthGBs}
          onChange={(v) => onChangeChipField('bandwidthGBs', v)}
        />
        <SliderRow
          id="slider-cache"
          label="Fast on-chip scratchpad"
          jargon="cacheKB"
          value={chip.cacheKB}
          displayValue={`${chip.cacheKB} KB`}
          range={ranges.cacheKB}
          onChange={(v) => onChangeChipField('cacheKB', v)}
        />
        <SliderRow
          id="slider-voltage"
          label="Operating voltage"
          jargon="voltage"
          value={chip.voltage}
          displayValue={
            options.voltageFollowsFrequency
              ? `${(coefficients.power.vBase + coefficients.power.vSlope * chip.clockGHz).toFixed(2)} V (DVFS)`
              : `${chip.voltage.toFixed(2)} V`
          }
          range={ranges.voltage}
          disabled={options.voltageFollowsFrequency}
          note={
            options.voltageFollowsFrequency
              ? 'Voltage automatically follows clock speed while DVFS is enabled.'
              : null
          }
          onChange={(v) => onChangeChipField('voltage', v)}
        />
        <SliderRow
          id="slider-activity"
          label="Active circuit share"
          jargon="activity"
          value={chip.activity}
          displayValue={`${Math.round(chip.activity * 100)}%`}
          range={ranges.activity}
          onChange={(v) => onChangeChipField('activity', v)}
        />
      </div>

      <hr className="border-slate-800" />

      <div className="space-y-4">
        <h2 className="text-base font-semibold text-white">
          3. Model Options
        </h2>

        <SliderRow
          id="slider-eta"
          label="Real-world math efficiency"
          jargon="eta — scheduling & vectorization"
          value={options.eta}
          displayValue={`${Math.round(options.eta * 100)}% (${options.eta.toFixed(2)})`}
          range={ranges.eta}
          onChange={(v) => onChangeOption('eta', v)}
        />

        <div className="space-y-1.5">
          <span className="block text-sm font-medium text-slate-200">
            Can math &amp; memory run at the same time?{' '}
            <span className="text-xs font-normal text-slate-400">(overlapMode)</span>
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChangeOption('overlapMode', 'ideal')}
              className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                options.overlapMode === 'ideal'
                  ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                  : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600'
              }`}
            >
              <div className="font-semibold">Overlap together</div>
              <div className="text-[11px] opacity-80">overlapMode: ideal</div>
            </button>
            <button
              type="button"
              onClick={() => onChangeOption('overlapMode', 'none')}
              className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                options.overlapMode === 'none'
                  ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                  : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600'
              }`}
            >
              <div className="font-semibold">Wait in turn</div>
              <div className="text-[11px] opacity-80">overlapMode: none</div>
            </button>
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
          <input
            type="checkbox"
            checked={options.useAmdahl}
            onChange={(e) => onChangeOption('useAmdahl', e.target.checked)}
            className="mt-1 h-4 w-4 accent-sky-400"
          />
          <div className="text-sm">
            <div className="font-medium text-slate-200">
              Account for unparallelizable steps
            </div>
            <div className="text-xs text-slate-400">
              useAmdahl: {options.useAmdahl ? 'on' : 'off'} (serial bottleneck applied once)
            </div>
          </div>
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
          <input
            type="checkbox"
            checked={options.voltageFollowsFrequency}
            onChange={(e) => onChangeOption('voltageFollowsFrequency', e.target.checked)}
            className="mt-1 h-4 w-4 accent-sky-400"
          />
          <div className="text-sm">
            <div className="font-medium text-slate-200">
              Voltage scales with clock speed
            </div>
            <div className="text-xs text-slate-400">
              DVFS (voltageFollowsFrequency: {options.voltageFollowsFrequency ? 'on' : 'off'})
            </div>
          </div>
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
          <input
            type="checkbox"
            checked={options.includeStatic}
            onChange={(e) => onChangeOption('includeStatic', e.target.checked)}
            className="mt-1 h-4 w-4 accent-sky-400"
          />
          <div className="text-sm">
            <div className="font-medium text-slate-200">
              Include idle leakage power
            </div>
            <div className="text-xs text-slate-400">
              includeStatic: {options.includeStatic ? 'on' : 'off'} (static leakage estimate)
            </div>
          </div>
        </label>
      </div>
    </section>
  );
}
