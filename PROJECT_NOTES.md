# ChipScope — Project Notes

## Project Description

**ChipScope** is an interactive educational web application where a user sets a workload and design constraints, and the app finds, compares, and explains virtual chip configurations.

> **Disclaimer:** ChipScope is a **SIMPLIFIED EDUCATIONAL MODEL**, not a real chip-design tool. Every number, preset, and coefficient is illustrative.

**Tech Stack:** React + Vite + Tailwind CSS + Chart.js (`react-chartjs-2`) + Vitest. Plain JavaScript. Frontend only, no backend.

---

## Planned Folder Structure

```text
chipscope/
├── src/
│   ├── model/
│   │   ├── roofline.js      # Single performance engine: evaluate()
│   │   ├── power.js
│   │   ├── area.js
│   │   ├── bottleneck.js
│   │   ├── yield.js
│   │   ├── chiplet.js
│   │   ├── explore.js
│   │   ├── cache.js
│   │   └── pipeline.js
│   ├── ui/                  # React components
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── data/
│   ├── presets.json         # Illustrative chip & workload presets
│   ├── coefficients.json    # Illustrative model coefficients & defaults
│   ├── workloads.json
│   └── measured.json
├── validation/
│   └── benchmark.py
├── tests/                   # Vitest unit tests
├── PROJECT_NOTES.md
├── index.html
├── package.json
└── vite.config.js
```

---

## Non-Negotiable Rules

Every future step MUST follow these rules:

1. **Pure Model Layer:** Files in `src/model/` are pure functions with no UI code.
2. **Single Performance Engine:** There is **ONE** performance engine, `evaluate()` in `src/model/roofline.js`. No other file may re-implement its formulas.
3. **Externalized Coefficients:** All illustrative coefficients live in `data/coefficients.json`, never hardcoded.
4. **Clear Labelling:** Every result shown in the UI is labelled as a simplified estimate.
5. **Plain English First:** Plain English first, jargon second (e.g., *"waiting for memory"* with *"memory-bound"* in small text).
6. **Living Documentation:** Update `PROJECT_NOTES.md` after every step.

---

## Progress Log

- **Step 1 (Done):** Initialized Vite + React + Tailwind CSS + Chart.js + Vitest project structure and created `PROJECT_NOTES.md` with project rules.
- **Step 2 (Done):** Implemented `evaluate(chip, workload, options)` in `src/model/roofline.js` as the single pure performance engine.
- **Step 3 (Done):** Added illustrative chip and workload presets in `data/presets.json` and default options, slider bounds, and assumptions in `data/coefficients.json`.
- **Step 4 (Done):** Built the initial interactive UI (`src/App.jsx`, `src/ui/ControlsPanel.jsx`, `src/ui/ResultsPanel.jsx`, `src/ui/AssumptionsPanel.jsx`) with plain-English-first labels and simplified-estimate labelling.
- **Step 5 (Done):** Added Vitest tests in `tests/roofline.test.js` (5/5 passing) and verified production build with `vite build`.
- **Step 6 (Done):** Added `src/model/power.js` (`powerEstimate`) and `src/model/area.js` (`areaEstimate`) with all illustrative coefficients and `"notes"` in `data/coefficients.json`, added the "Power and area" card (`src/ui/PowerAreaCard.jsx`) and DVFS/static power toggles to the UI, and added unit tests in `tests/powerArea.test.js` (11/11 total tests passing).
- **Step 7 (Done):** Added Chart.js log-log `src/ui/RooflineChart.jsx` (calling `evaluate()` for the upper bound, Amdahl ceiling, achieved dot, and single-assumption gap breakdown), `src/model/bottleneck.js` (`analyzeUpgrades`, `explainPerformanceGap`, using `cacheDoublingBytesFactor` from `data/coefficients.json`), `src/ui/AdvisorPanel.jsx`, updated the "Where the time goes" bar in `src/ui/ResultsPanel.jsx`, and added tests in `tests/bottleneck.test.js` (15/15 tests passing).
- **Step 8 (Done):** Added `src/model/yield.js` (`dieYield`, `diesPerWafer`, `rawDieCost`), `src/model/chiplet.js` (`packageCost`, `buildChipletDieAreas`, `compareMonolithicVsChiplet`, `sweepCostComparison`), illustrative cost/defect coefficients in `data/coefficients.json`, `src/ui/CostLab.jsx` (yield vs area & monolithic vs chiplet crossover charts, KGD & yield model toggles, non-modelled exclusions note), tab navigation in `src/App.jsx`, and unit tests in `tests/yieldChiplet.test.js`.
- **Step 9 (Done):** Added `src/model/explore.js` (`explore()` reusing `evaluate`, `powerEstimate`, `areaEstimate`, `packageCost`, `rawDieCost`, and `analyzeUpgrades`) and `src/ui/Explorer.jsx` (basic design explorer with clickable Pareto chart, winner summary, rejected list with reasons, robustness check, and counterfactual line), added explore grid & defaults to `data/coefficients.json`, wired into `src/App.jsx`, and added unit tests in `tests/explore.test.js` (26/26 tests passing).
- **Step 10 (Done):** Built the default 10-second `src/ui/HomeScreen.jsx` (three top inputs, `"More options"` expander, animated Winner Card, `"Where the time goes"` bar + delivery-truck analogy, `"Try another workload"` row, `"Show assumptions"` toggle) and `src/ui/ComingSoon.jsx`, added plain-English text helpers in `src/ui/designText.js`, updated `src/App.jsx` with the `"Details"` dropdown menu (`Roofline and Advisor`, `Rejected designs and Pareto chart`, `Cost Lab`, `Validation`, `Cache`, `GPU`, `Pipeline`) without changing any model code, and added unit tests for text helpers in `tests/designText.test.js`.
- **Step 11 (Done):** Added `src/model/cache.js` (set-associative LRU simulator `simulate`, `simulateWithTrace`, `averageMemoryAccessTime`, `traversalAddresses`, `predictedSlowdownRatio`), illustrative timing constants and defaults in `data/coefficients.json`, animated 16×16 row-major vs column-major `src/ui/CacheView.jsx`, enabled `Cache` in the `Details` menu in `src/App.jsx`, and added tests in `tests/cache.test.js`.
- **Step 12 (Done):** Added shared workload definitions in `data/workloads.json`, Python/NumPy benchmark `validation/benchmark.py` (2 warm-up + 7 timed median runs, machine & BLAS metadata), `src/ui/validationReport.js` + `src/ui/ValidationView.jsx` (graceful missing `data/measured.json` handling, largest-matmul + copy calibration, `evaluate()` predictions & honest percentage error table/bars, cache slowdown ratio comparison via `predictedSlowdownRatio()`), enabled `Validation` in `src/App.jsx`, added `README.md`, and added tests in `tests/validation.test.js`.
- **Step 13 (Done):** Added `src/model/warp.js` (`simulateWarp()` 32-lane SIMT lockstep divergence model with defaults in `data/coefficients.json`), animated 32-lane `src/ui/WarpView.jsx`, enabled `GPU` in the `Details` menu in `src/App.jsx`, and added unit tests in `tests/warp.test.js`.
- **Step 14 (Done):** Added `src/model/pipeline.js` (classic 5-stage pipeline simulator supporting `ADD`, `SUB`, `LW`, `SW`, `BEQ` with forwarding and branch-mode toggles), defaults and 3 built-in examples in `data/coefficients.json`, `src/ui/PipelineView.jsx` (assembly editor, cycle-by-cycle stage/stall table, CPI/total/stall metrics, fixed assumptions panel), enabled `Pipeline` in the `Details` menu in `src/App.jsx`, and added hand-computed tests in `tests/pipeline.test.js`.
- **Step 15 (Done):** Added the 7-step guided walkthrough (`Start demo` on Home screen + non-overlapping `src/ui/DemoBanner.jsx` with Next/Back/Exit and demo presets in `data/coefficients.json`), polished focus-visible outlines (`src/index.css`), empty states, persistent footer disclaimer (`Simplified educational model. Values are illustrative.`), updated `README.md` (overview, screenshot placeholders, run/test/validation instructions, assumptions, limitations), and optimized Vite chunking in `vite.config.js` without modifying any `src/model/` code.
- **Step 16 (Done):** Added `computeBusy` and `memoryBusy` (`computeTime / timeSeconds`, `memoryTime / timeSeconds`) to `evaluate()` in `src/model/roofline.js` without changing existing fields, updated `src/model/explore.js` `buildExplanation()` to remove `"unoverlapped"` in ideal mode, updated `src/ui/HomeScreen.jsx` and `src/ui/ResultsPanel.jsx` (plus `src/App.jsx`) to render **"How busy each part is"** (`Calculating units busy X%`, `Memory busy Y%`) in `"ideal"` mode and **"Where the time goes"** (`if compute and memory do not overlap`) in `"none"` mode, and added `computeBusy`/`memoryBusy` tests in `tests/roofline.test.js`.
- **Step 17 (Done):** Updated `src/ui/ValidationView.jsx` explanation text (accurately noting the model predicts a shorter time than measured on small matrices and listing causes in order without changing model code or numbers) and marked the `2048×2048` bar as `"calibration point"` with distinct color and label.
- **Step 18 (Done):** Moved navigation into a ~220 px left sidebar (`src/ui/Sidebar.jsx`) with `"ChipScope"`, `"Start demo"`, `"Home"`, `"For engineers"` section (`Roofline and Advisor`, `Rejected designs and Pareto`, `Cost Lab`, `Validation`, `Cache`, `GPU Warp`, `Pipeline`), and `"Assumptions"`, collapsing into a hamburger drawer on `< 768 px` screens; removed the `"Details"` dropdown and nav links from Home (`src/ui/HomeScreen.jsx`); added light/dark theme contrast support (`src/ui/ThemeContext.jsx`, `src/index.css`, and Chart.js theme colors) without modifying `src/model/` or any numbers.
- **Step 19 (Done):** Applied the **"Silicon"** dark and light color themes via CSS variables (`src/index.css` `@theme inline` tokens and `.si-tint-*` surfaces) across all UI components (`src/App.jsx`, `src/ui/*`) with React state-only theme switching matching system preference, sun/moon toggle icon in `src/ui/Sidebar.jsx`, consistent memory (blue) vs. calculating (orange) colors across busy bars, Roofline chart, Advisor cards, and legends, Chart.js canvas updates via `getChartThemeColors()` on theme toggle, semantic Cache/Warp/Pipeline state colors, primary-accent focus outlines, and WCAG AA contrast, without altering `src/model/`, numbers, text, or layout structure.
