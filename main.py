"""Mini-Courier Planner - entry point.

Usage:
    py main.py                          interactive menu
    py main.py --demo                   run the bundled sample dataset
    py main.py --dataset path/to/data   run a custom dataset folder
    py main.py --performance            run the runtime benchmark
    py main.py --performance --sizes 50,100,200,400,800
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import List

from courier.models import DatasetError, load_dataset
from courier.performance import (
    DEFAULT_SIZES,
    format_benchmark_table,
    run_benchmark,
    write_csv,
    write_svg_chart,
)
from courier.planner import run_plan
from courier.report import format_plan, write_dp_table

ROOT = Path(__file__).resolve().parent
SAMPLE_DATASET = ROOT / "data" / "sample"
DEFAULT_OUTPUTS = ROOT / "outputs"


def run_dataset(folder: Path, tag: str, outputs: Path = DEFAULT_OUTPUTS) -> None:
    dataset = load_dataset(folder)
    plan = run_plan(dataset, capture_dp_table=True)

    outputs.mkdir(parents=True, exist_ok=True)
    dp_path = write_dp_table(outputs / f"dp_table_{tag}.txt", plan)
    report = format_plan(plan, dp_path)
    log_path = outputs / f"{tag}_run.txt"
    log_path.write_text(report + "\n", encoding="utf-8")

    print(report)
    print()
    print(f"Saved trace : {log_path}")
    if dp_path is not None:
        print(f"Saved DP    : {dp_path}")


def run_performance(outputs: Path = DEFAULT_OUTPUTS,
                    sizes: List[int] | None = None) -> None:
    sizes = sizes or list(DEFAULT_SIZES)
    print("PERFORMANCE TEST - datasets of increasing size")
    print(f"Sizes: {', '.join(str(size) for size in sizes)}")
    print()
    rows = run_benchmark(sizes)
    print(format_benchmark_table(rows))

    outputs.mkdir(parents=True, exist_ok=True)
    csv_path = outputs / "performance_results.csv"
    svg_path = outputs / "runtime_chart.svg"
    write_csv(rows, csv_path)
    write_svg_chart(rows, svg_path)
    print()
    print(f"Saved results: {csv_path}")
    print(f"Saved chart  : {svg_path}")


def _parse_sizes(raw: str) -> List[int]:
    try:
        sizes = sorted({int(part.strip()) for part in raw.split(",") if part.strip()})
    except ValueError as exc:
        raise SystemExit(f"Invalid --sizes value '{raw}'; use e.g. 50,100,200") from exc
    if len(sizes) < 2 or sizes[0] < 10:
        raise SystemExit("Provide at least two sizes, each 10 or larger")
    return sizes


def interactive(outputs: Path = DEFAULT_OUTPUTS) -> None:
    while True:
        print()
        print("MINI-COURIER PLANNER - Capstone Demonstration")
        print("=" * 46)
        print("1. Run the bundled sample dataset")
        print("2. Run a custom dataset folder")
        print("3. Run the performance benchmark")
        print("4. Exit")
        choice = input("Select an option [1-4]: ").strip()
        if choice == "1":
            _guard(run_dataset, SAMPLE_DATASET, "sample", outputs)
        elif choice == "2":
            folder = input("Dataset folder path: ").strip().strip('"')
            _guard(run_dataset, Path(folder), "custom", outputs)
        elif choice == "3":
            raw = input(f"Sizes [{','.join(map(str, DEFAULT_SIZES))}]: ").strip()
            sizes = _parse_sizes(raw) if raw else list(DEFAULT_SIZES)
            _guard(run_performance, outputs, sizes)
        elif choice == "4":
            print("Goodbye.")
            return
        else:
            print("Invalid option; enter 1-4.")


def _guard(function, *args) -> None:
    try:
        function(*args)
    except (DatasetError, OSError, RuntimeError) as exc:
        print(f"Error: {exc}", file=sys.stderr)


def main(argv: List[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Mini-Courier Planner (DAA capstone)")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--demo", action="store_true", help="run the bundled sample dataset")
    group.add_argument("--performance", action="store_true", help="run the runtime benchmark")
    group.add_argument("--dataset", type=Path, help="run a custom dataset folder")
    parser.add_argument("--sizes", help="comma-separated sizes for --performance")
    parser.add_argument("--outputs", type=Path, default=DEFAULT_OUTPUTS,
                        help="folder for generated reports and charts")
    args = parser.parse_args(argv)

    try:
        if args.demo:
            run_dataset(SAMPLE_DATASET, "sample", args.outputs)
        elif args.performance:
            sizes = _parse_sizes(args.sizes) if args.sizes else list(DEFAULT_SIZES)
            run_performance(args.outputs, sizes)
        elif args.dataset:
            run_dataset(args.dataset, "custom", args.outputs)
        else:
            interactive(args.outputs)
    except DatasetError as exc:
        print(f"Dataset error: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())