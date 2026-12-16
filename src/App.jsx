import React, { useEffect, useMemo, useState } from 'react';
import presets from '../data/presets.json';
import coefficients from '../data/coefficients.json';
import { evaluate } from './model/roofline.js';
import { powerEstimate } from './model/power.js';
import { areaEstimate } from './model/area.js';
import { ThemeProvider } from './ui/ThemeContext.jsx';
import Sidebar from './ui/Sidebar.jsx';
import HomeScreen from './ui/HomeScreen.jsx';
import ControlsPanel from './ui/ControlsPanel.jsx';
import ResultsPanel from './ui/ResultsPanel.jsx';
import RooflineChart from './ui/RooflineChart.jsx';
import AdvisorPanel from './ui/AdvisorPanel.jsx';
import PowerAreaCard from './ui/PowerAreaCard.jsx';
import AssumptionsPanel from './ui/AssumptionsPanel.jsx';
import CostLab from './ui/CostLab.jsx';
import Explorer from './ui/Explorer.jsx';
import CacheView from './ui/CacheView.jsx';
import ValidationView from './ui/ValidationView.jsx';
import WarpView from './ui/WarpView.jsx';
import PipelineView from './ui/PipelineView.jsx';
import DemoBanner from './ui/DemoBanner.jsx';

const DEMO_STEPS = [
  {
    id: 'hook',
    view: 'home',
    title: "Hook: Why doesn't doubling the cores double the speed?",
    caption:
      'When a task waits for memory or hits serial steps, extra cores sit idle. For AI text generation, ChipScope picks fast memory over raw core count.',
  },
  {
    id: 'explore-llm',
    view: 'pareto',
    title: 'Explorer winner for AI text generation',
    caption:
      'In the Design Explorer, AI text generation spends its power and area budget on high memory bandwidth, beating other designs on the Pareto curve.',
  },
  {
    id: 'explore-matmul',
    view: 'pareto',
    title: 'Switch to a compute-heavy workload',
    caption:
      'For dense matrix multiply, math dominates instead of memory—so the winning chip immediately flips to more cores and higher clock speed.',
  },
  {
    id: 'roofline',
    view: 'roofline',
    title: 'Roofline view and busy breakdown',
    caption:
      'A typical laptop chip running AI text generation sits under the sloped memory roof, and the busy bars confirm memory is 100% busy while the calculating units wait.',
  },
  {
    id: 'cost-lab',
    view: 'cost',
    title: 'Cost Lab: Small monolithic die vs. large chiplet package',
    caption:
      'At 120 mm², monolithic packaging is cheaper because packaging overhead outweighs yield loss. Toggle to 800 mm² to watch chiplets win.',
  },
  {
    id: 'validation',
    view: 'validation',
    title: 'Real-Machine Validation',
    caption:
      'Calibrated on the largest matmul and memory copy, the model predicts other sizes honestly: small matrices (like 256×256) suffer dispatch and startup overhead, causing large percentage errors.',
  },
  {
    id: 'pipeline',
    view: 'pipeline',
    title: 'Pipeline: Watching a stall disappear with forwarding',
    caption:
      'With data forwarding OFF, SUB stalls 2 cycles waiting for ADD. Toggle forwarding ON to pass the result straight from EX to EX and erase the stalls.',
  },
];

export default function App() {
  const [activeView, setActiveView] = useState('home');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [theme, setTheme] = useState(() => {
    const initial =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark';
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('theme-light', initial === 'light');
    }
    return initial;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('theme-light', theme === 'light');
  }, [theme]);

  const handleToggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('theme-light', next === 'light');
    }
    setTheme(next);
  };

  const [demoActive, setDemoActive] = useState(false);
  const [demoStep, setDemoStep] = useState(0);
  const [demoCostLarge, setDemoCostLarge] = useState(false);
  const [demoForwarding, setDemoForwarding] = useState(false);

  const [homeDemoPreset, setHomeDemoPreset] = useState(null);
  const [explorerDemoPreset, setExplorerDemoPreset] = useState(null);
  const [costDemoPreset, setCostDemoPreset] = useState(null);
  const [pipelineDemoPreset, setPipelineDemoPreset] = useState(null);

  const [selectedChipId, setSelectedChipId] = useState(presets.chips[0].id);
  const [selectedWorkloadId, setSelectedWorkloadId] = useState(presets.workloads[0].id);

  const [chip, setChip] = useState(() => {
    const initial = presets.chips[0];
    return {
      cores: initial.cores,
      clockGHz: initial.clockGHz,
      flopsPerCycle: initial.flopsPerCycle,
      bandwidthGBs: initial.bandwidthGBs,
      cacheKB: initial.cacheKB,
      voltage: initial.voltage,
      activity: initial.activity,
    };
  });

  const [options, setOptions] = useState(() => ({
    ...coefficients.defaultOptions,
  }));

  const workload = useMemo(
    () =>
      presets.workloads.find((w) => w.id === selectedWorkloadId) ??
      presets.workloads[0],
    [selectedWorkloadId]
  );

  const handleSelectChipPreset = (chipId) => {
    setSelectedChipId(chipId);
    const preset = presets.chips.find((c) => c.id === chipId);
    if (preset) {
      setChip({
        cores: preset.cores,
        clockGHz: preset.clockGHz,
        flopsPerCycle: preset.flopsPerCycle,
        bandwidthGBs: preset.bandwidthGBs,
        cacheKB: preset.cacheKB,
        voltage: preset.voltage,
        activity: preset.activity,
      });
    }
  };

  const applyDemoStep = (index, costLargeOverride = false, forwardingOverride = false) => {
    const step = DEMO_STEPS[index];
    if (!step) return;
    setActiveView(step.view);

    if (step.id === 'hook') {
      setHomeDemoPreset({
        key: `hook-${Date.now()}`,
        workloadId: 'llm-text-gen',
        maxWatts: coefficients.explore.defaultConstraints.maxWatts,
        maxMm2: coefficients.explore.defaultConstraints.maxMm2,
        objective: 'time',
      });
    } else if (step.id === 'explore-llm') {
      setExplorerDemoPreset({
        key: `explore-llm-${Date.now()}`,
        workloadId: 'llm-text-gen',
        maxWatts: coefficients.explore.defaultConstraints.maxWatts,
        maxMm2: coefficients.explore.defaultConstraints.maxMm2,
        objective: 'time',
      });
    } else if (step.id === 'explore-matmul') {
      setExplorerDemoPreset({
        key: `explore-matmul-${Date.now()}`,
        workloadId: 'dense-matmul',
        maxWatts: coefficients.explore.defaultConstraints.maxWatts,
        maxMm2: coefficients.explore.defaultConstraints.maxMm2,
        objective: 'time',
      });
    } else if (step.id === 'roofline') {
      handleSelectChipPreset('laptop-cpu');
      setSelectedWorkloadId('llm-text-gen');
    } else if (step.id === 'cost-lab') {
      const target = costLargeOverride
        ? coefficients.demo.costLargeDie
        : coefficients.demo.costSmallDie;
      setCostDemoPreset({
        key: `cost-${costLargeOverride ? 'large' : 'small'}-${Date.now()}`,
        ...target,
      });
    } else if (step.id === 'pipeline') {
      setPipelineDemoPreset({
        key: `pipeline-${forwardingOverride ? 'on' : 'off'}-${Date.now()}`,
        code: coefficients.demo.pipelineCode,
        forwarding: forwardingOverride,
        branchMode: coefficients.pipeline.defaults.branchMode,
      });
    }
  };

  const handleStartDemo = () => {
    setDemoActive(true);
    setDemoStep(0);
    setDemoCostLarge(false);
    setDemoForwarding(false);
    applyDemoStep(0, false, false);
  };

  const handleDemoNext = () => {
    const next = Math.min(DEMO_STEPS.length - 1, demoStep + 1);
    setDemoStep(next);
    setDemoCostLarge(false);
    setDemoForwarding(false);
    applyDemoStep(next, false, false);
  };

  const handleDemoBack = () => {
    const prev = Math.max(0, demoStep - 1);
    setDemoStep(prev);
    setDemoCostLarge(false);
    setDemoForwarding(false);
    applyDemoStep(prev, false, false);
  };

  const handleDemoExit = () => {
    setDemoActive(false);
  };

  const handleChangeChipField = (field, value) => {
    setChip((prev) => ({ ...prev, [field]: value }));
  };

  const handleChangeOption = (field, value) => {
    setOptions((prev) => ({ ...prev, [field]: value }));
  };

  const result = useMemo(
    () => evaluate(chip, workload, options),
    [chip, workload, options]
  );

  const power = useMemo(
    () =>
      powerEstimate(chip, {
        includeStatic: options.includeStatic,
        voltageFollowsFrequency: options.voltageFollowsFrequency,
      }),
    [chip, options.includeStatic, options.voltageFollowsFrequency]
  );

  const area = useMemo(() => areaEstimate(chip), [chip]);

  const currentDemoMeta = DEMO_STEPS[demoStep];
  let demoActionLabel = null;
  let onDemoAction = null;

  if (demoActive && currentDemoMeta?.id === 'cost-lab') {
    demoActionLabel = demoCostLarge
      ? 'Switch to 120 mm² small die'
      : 'Switch to 800 mm² large die';
    onDemoAction = () => {
      const next = !demoCostLarge;
      setDemoCostLarge(next);
      applyDemoStep(demoStep, next, demoForwarding);
    };
  } else if (demoActive && currentDemoMeta?.id === 'pipeline') {
    demoActionLabel = demoForwarding
      ? 'Turn forwarding OFF'
      : 'Turn forwarding ON';
    onDemoAction = () => {
      const next = !demoForwarding;
      setDemoForwarding(next);
      applyDemoStep(demoStep, demoCostLarge, next);
    };
  }

  return (
    <ThemeProvider theme={theme}>
      <div className="flex min-h-screen flex-col bg-si-bg text-si-text md:flex-row">
        <Sidebar
          activeView={activeView}
          onSelectView={setActiveView}
          onStartDemo={handleStartDemo}
          demoActive={demoActive}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
          theme={theme}
          onToggleTheme={handleToggleTheme}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile top bar (< 768px) with hamburger button */}
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-si-border bg-si-surface px-4 py-3 md:hidden">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileNavOpen}
              className="flex items-center gap-2 rounded-lg border border-si-border bg-si-bg px-3 py-1.5 text-sm font-medium text-si-text"
            >
              <span aria-hidden="true" className="text-base leading-none">
                ☰
              </span>
              <span>Menu</span>
            </button>
            <span className="text-base font-bold tracking-tight text-si-text">
              ChipScope
            </span>
          </header>

          <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6">
            {demoActive && currentDemoMeta && (
              <DemoBanner
                stepIndex={demoStep}
                totalSteps={DEMO_STEPS.length}
                title={currentDemoMeta.title}
                caption={currentDemoMeta.caption}
                actionLabel={demoActionLabel}
                onAction={onDemoAction}
                onBack={handleDemoBack}
                onNext={handleDemoNext}
                onExit={handleDemoExit}
              />
            )}

            {activeView === 'home' && <HomeScreen demoPreset={homeDemoPreset} />}

            {activeView === 'roofline' && (
              <div className="space-y-6">
                <AssumptionsPanel />
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="lg:col-span-5">
                    <ControlsPanel
                      chipPresets={presets.chips}
                      workloadPresets={presets.workloads}
                      selectedChipId={selectedChipId}
                      selectedWorkloadId={selectedWorkloadId}
                      onSelectChipPreset={handleSelectChipPreset}
                      onSelectWorkloadPreset={setSelectedWorkloadId}
                      chip={chip}
                      onChangeChipField={handleChangeChipField}
                      workload={workload}
                      options={options}
                      onChangeOption={handleChangeOption}
                    />
                  </div>

                  <div className="space-y-6 lg:col-span-7">
                    <RooflineChart
                      chip={chip}
                      workload={workload}
                      options={options}
                      result={result}
                    />
                    <AdvisorPanel
                      chip={chip}
                      workload={workload}
                      options={options}
                    />
                    <ResultsPanel
                      result={result}
                      workload={workload}
                      overlapMode={options.overlapMode}
                    />
                    <PowerAreaCard
                      power={power}
                      area={area}
                      includeStatic={options.includeStatic}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeView === 'pareto' && <Explorer demoPreset={explorerDemoPreset} />}

            {activeView === 'cost' && <CostLab demoPreset={costDemoPreset} />}

            {activeView === 'validation' && <ValidationView />}

            {activeView === 'cache' && <CacheView />}

            {activeView === 'gpu' && <WarpView />}

            {activeView === 'pipeline' && (
              <PipelineView demoPreset={pipelineDemoPreset} />
            )}

            {activeView === 'assumptions' && (
              <div className="mx-auto max-w-3xl space-y-4">
                <AssumptionsPanel />
              </div>
            )}
          </main>

          <footer className="border-t border-si-border bg-si-surface">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-si-muted sm:px-6">
              <span>Simplified educational model. Values are illustrative.</span>
              <span>ChipScope · Frontend-only educational tool</span>
            </div>
          </footer>
        </div>
      </div>
    </ThemeProvider>
  );
}
