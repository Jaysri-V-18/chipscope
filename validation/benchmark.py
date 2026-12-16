"""
ChipScope Real-Machine Benchmark Script

Reads shared workload definitions from data/workloads.json,
runs 2 warm-up iterations and at least 7 timed iterations per benchmark,
records median times and machine metadata, and writes data/measured.json.
"""

import json
import os
import platform
import statistics
import time
from datetime import datetime, timezone
from pathlib import Path

import numpy as np


ROOT = Path(__file__).resolve().parent.parent
WORKLOADS_PATH = ROOT / "data" / "workloads.json"
MEASURED_PATH = ROOT / "data" / "measured.json"


def detect_cpu_name():
    name = platform.processor()
    if name:
        return name
    return platform.machine() or "Unknown CPU"


def detect_blas_threads():
    """Attempt to detect BLAS thread count via threadpoolctl or env vars."""
    try:
        from threadpoolctl import threadpool_info  # type: ignore

        pools = threadpool_info()
        for pool in pools:
            if pool.get("user_api") == "blas" and pool.get("num_threads"):
                return int(pool["num_threads"])
    except Exception:
        pass

    for env_key in ("OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "OMP_NUM_THREADS"):
        val = os.environ.get(env_key)
        if val and val.isdigit():
            return int(val)

    return None


def time_fn(fn, warmup_runs, timed_runs):
    for _ in range(warmup_runs):
        fn()

    samples = []
    for _ in range(timed_runs):
        t0 = time.perf_counter()
        fn()
        t1 = time.perf_counter()
        samples.append(t1 - t0)

    return {
        "samplesSeconds": samples,
        "medianSeconds": statistics.median(samples),
    }


def run_benchmarks():
    with WORKLOADS_PATH.open("r", encoding="utf-8") as f:
        workloads = json.load(f)

    protocol = workloads.get("protocol", {})
    warmup_runs = max(2, int(protocol.get("warmupRuns", 2)))
    timed_runs = max(7, int(protocol.get("timedRuns", 7)))

    rng = np.random.default_rng(42)
    results = {
        "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
        "protocol": {
            "warmupRuns": warmup_runs,
            "timedRuns": timed_runs,
            "statistic": "median",
        },
        "machine": {
            "cpu": detect_cpu_name(),
            "os": platform.platform(),
            "logicalCores": os.cpu_count(),
            "numpyVersion": np.__version__,
            "blasThreads": detect_blas_threads(),
            "blasNote": (
                "NumPy matrix multiplication uses multithreaded BLAS by default "
                "(when linked against OpenBLAS, MKL, or Accelerate)."
            ),
        },
        "matmuls": [],
        "triad": None,
        "cache": None,
    }

    print("Running matmul benchmarks...")
    for item in workloads["matmuls"]:
        n = int(item["n"])
        a = rng.standard_normal((n, n), dtype=np.float32)
        b = rng.standard_normal((n, n), dtype=np.float32)
        c = np.empty((n, n), dtype=np.float32)

        timing = time_fn(lambda: np.matmul(a, b, out=c), warmup_runs, timed_runs)
        gflops = item["flops"] / (timing["medianSeconds"] * 1e9)
        print(f"  {item['name']}: median {timing['medianSeconds']*1000:.2f} ms ({gflops:.1f} GFLOP/s)")
        results["matmuls"].append(
            {
                "id": item["id"],
                "name": item["name"],
                "n": n,
                "medianSeconds": timing["medianSeconds"],
                "samplesSeconds": timing["samplesSeconds"],
                "achievedGFLOPS": gflops,
            }
        )

    print("Running memory copy benchmark...")
    triad_cfg = workloads["triad"]
    elements = int(triad_cfg["elements"])
    src = rng.standard_normal(elements, dtype=np.float64)
    dst = np.empty_like(src)

    triad_timing = time_fn(lambda: np.copyto(dst, src), warmup_runs, timed_runs)
    bw_gbs = triad_cfg["bytesMoved"] / (triad_timing["medianSeconds"] * 1e9)
    print(f"  {triad_cfg['name']}: median {triad_timing['medianSeconds']*1000:.2f} ms ({bw_gbs:.1f} GB/s)")
    results["triad"] = {
        "id": triad_cfg["id"],
        "name": triad_cfg["name"],
        "medianSeconds": triad_timing["medianSeconds"],
        "samplesSeconds": triad_timing["samplesSeconds"],
        "achievedBandwidthGBs": bw_gbs,
    }

    print("Running cache row-vs-column traversal benchmark...")
    cache_cfg = workloads["cache"]
    rows = int(cache_cfg["rows"])
    cols = int(cache_cfg["cols"])
    grid = rng.standard_normal((rows, cols)).astype(np.float64)

    def row_sum():
        total = 0.0
        for r in range(rows):
            total += float(grid[r, :].sum())
        return total

    def col_sum():
        total = 0.0
        for c in range(cols):
            total += float(grid[:, c].sum())
        return total

    row_timing = time_fn(row_sum, warmup_runs, timed_runs)
    col_timing = time_fn(col_sum, warmup_runs, timed_runs)
    slowdown = col_timing["medianSeconds"] / row_timing["medianSeconds"]
    print(
        f"  Row median: {row_timing['medianSeconds']*1000:.2f} ms | "
        f"Col median: {col_timing['medianSeconds']*1000:.2f} ms | "
        f"Ratio: {slowdown:.2f}x"
    )
    results["cache"] = {
        "id": cache_cfg["id"],
        "name": cache_cfg["name"],
        "rowMedianSeconds": row_timing["medianSeconds"],
        "colMedianSeconds": col_timing["medianSeconds"],
        "rowSamplesSeconds": row_timing["samplesSeconds"],
        "colSamplesSeconds": col_timing["samplesSeconds"],
        "slowdownRatio": slowdown,
    }

    with MEASURED_PATH.open("w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)
    print(f"\nSaved measured results to {MEASURED_PATH}")


if __name__ == "__main__":
    run_benchmarks()
