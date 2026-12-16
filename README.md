# ChipScope

**ChipScope** is an interactive educational web application where you pick a workload and chip constraints (power and silicon area), and the app finds, compares, and explains virtual chip configurations—plus lets you explore roofline ceilings, power/area scaling, wafer yield & chiplet costs, cache traversal behavior, GPU warp divergence, and a 5-stage instruction pipeline.

> **Disclaimer:** ChipScope is a **simplified educational model**, not a real chip-design or hardware signoff tool. Every coefficient, preset, and cost figure in `data/` is illustrative.

---

## Screenshots (Placeholder)

- **Home Screen (10-second winner summary):** `[Add screenshot of HomeScreen here]`
- **Roofline Chart & Upgrade Advisor:** `[Add screenshot of RooflineChart + AdvisorPanel here]`
- **Yield & Chiplet Cost Lab:** `[Add screenshot of CostLab here]`
- **Cache, GPU Warp, & Pipeline Explorers:** `[Add screenshot of CacheView / WarpView / PipelineView here]`

---

## How to Run

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

---

## How to Run Tests & Build

Run the Vitest unit test suite:

```bash
npm test
```

Create a production build in `dist/`:

```bash
npm run build
```

---

## Real-Machine Validation

ChipScope includes a local Python/NumPy benchmark script (`validation/benchmark.py`) that shares workload definitions with the web app via `data/workloads.json` and writes results to `data/measured.json`.

> **Warning:** Close other heavy programs (browsers, video calls, background builds, games) while running the benchmark so timings stay consistent.

```bash
pip install numpy
python validation/benchmark.py
```

After running, open **Details → Validation** in the web app to see:
- Calibration of sustained peak GFLOP/s (from 2048×2048 matrix multiply) and memory bandwidth GB/s (from 256 MB memory copy).
- Predictions from `evaluate()` compared against measured median times with honest percentage errors.
- Measured vs. `predictedSlowdownRatio()` row-vs-column cache traversal ratio.

---

## Model Assumptions

- **Single Roofline Engine (`evaluate()`):** Performance upper bound is `min(peakGFLOPS, arithmeticIntensity * bandwidthGBs)`.
- **Overlap Modes:** `"ideal"` assumes compute and memory transfer overlap completely (`max(computeTime, memoryTime)`); `"none"` assumes they run back-to-back (`computeTime + memoryTime`). Real hardware falls in between.
- **Amdahl's Law Applied Once:** Serial fraction limits compute speed (`S = 1 / ((1 - P) + P / cores)`) inside `computeTime` only; `eta` captures scheduling/vectorization overhead separately.
- **Illustrative Coefficients:** Power, silicon area, wafer yield, packaging cost, cache timing, and design-grid values all live in `data/coefficients.json` and are illustrative, not vendor data.
- **5-Stage Pipeline:** In-order single-issue fetch; first-half WB / second-half ID register access; RAW hazards only; ALU forwarding after EX and load forwarding after MEM (1-cycle load-use stall).

---

## Limitations

- **Not a hardware simulator or EDA tool:** Does not model RTL timing, cycle-accurate memory controllers, coherence traffic, thermal throttling, or voltage-rail droop.
- **Yield & Cost Exclusions:** Does **not** model parametric yield (bins missing speed/power targets), systematic layout-sensitive defects, or core/cache redundancy (fusing off bad units).
- **Chiplet Partitioning:** Equal splitting of compute silicon area across `n` chiplets is a simplification.
- **Validation Discrepancies:** Small matrices fit in CPU caches and pay fixed Python/BLAS dispatch overhead, and NumPy uses multithreaded BLAS and CPU boost clocks, so simple minimum-bytes-moved roofline predictions can have large percentage errors.
- **GPU Warp Divergence:** Real GPUs use more complex scheduling (e.g., independent thread scheduling) that can sometimes reduce divergence cost compared to strict 32-lane lockstep serialization.
