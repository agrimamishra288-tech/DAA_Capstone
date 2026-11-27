"""Phase 4: performance testing on datasets of increasing size.

Times the four major steps (merge sort, knapsack DP, Dijkstra, nearest-neighbour
tour), writes a CSV and renders a runtime chart as SVG with no third-party
libraries.
"""

from __future__ import annotations

import csv
import math
import random
import statistics
from pathlib import Path
from time import perf_counter
from typing import Callable, Dict, List, Optional, Sequence, Tuple, TypeVar

T = TypeVar("T")

from .graph import dijkstra, nearest_neighbour_route
from .knapsack import solve_knapsack
from .models import Dataset, Parcel
from .sorting import prioritise_parcels

DEFAULT_SIZES = (50, 100, 200, 400, 800)
BENCH_CAPACITY_KG = 300.0
REPEATS = 3


def _median_time(repeats: int, operation: Callable[[], T]) -> Tuple[float, T]:
    """Run an operation several times and return (median ms, last result)."""
    samples: List[float] = []
    result: T = None  # type: ignore[assignment]
    for _ in range(repeats):
        tick = perf_counter()
        result = operation()
        samples.append((perf_counter() - tick) * 1000)
    return statistics.median(samples), result


def generate_dataset(size: int, seed: int = 7) -> Dataset:
    """Create a connected random road network and one parcel per customer."""
    rng = random.Random(seed * 1000 + size)
    depot = "D0"
    nodes = [depot] + [f"C{index:04d}" for index in range(1, size + 1)]
    adjacency = {node: [] for node in nodes}
    existing = set()

    def add_edge(u: str, v: str) -> None:
        key = tuple(sorted((u, v)))
        if key in existing:
            return
        existing.add(key)
        weight = round(rng.uniform(0.5, 20.0), 1)
        adjacency[u].append((v, weight))
        adjacency[v].append((u, weight))

    for index in range(1, len(nodes)):
        add_edge(nodes[index], nodes[rng.randrange(index)])
    for _ in range(size // 2):
        u, v = rng.sample(nodes, 2)
        add_edge(u, v)
    for node in adjacency:
        adjacency[node].sort()

    parcels = []
    for index in range(1, size + 1):
        parcels.append(Parcel(
            parcel_id=f"P{index:05d}",
            customer_id=nodes[index],
            weight_kg=round(rng.uniform(0.5, 8.0), 1),
            priority=rng.randint(1, 5),
            deadline_hours=float(rng.choice([2, 4, 6, 8, 12, 24, 36, 48])),
        ))
    names = {node: node for node in nodes}
    return Dataset(depot, BENCH_CAPACITY_KG, parcels, names, adjacency, Path("<generated>"))


def run_benchmark(sizes: Sequence[int] = DEFAULT_SIZES, seed: int = 7,
                  repeats: int = REPEATS) -> List[Dict[str, float]]:
    rows: List[Dict[str, float]] = []
    for size in sizes:
        dataset = generate_dataset(size, seed)

        sort_ms, sorted_result = _median_time(
            repeats, lambda: prioritise_parcels(dataset.parcels))
        knapsack_ms, packed = _median_time(
            repeats,
            lambda: solve_knapsack(sorted_result.ordered, dataset.capacity_kg))
        dijkstra_ms, _ = _median_time(
            repeats, lambda: dijkstra(dataset.adjacency, dataset.depot_id))

        stops = []
        seen = set()
        for parcel in packed.selected:
            if parcel.customer_id not in seen:
                seen.add(parcel.customer_id)
                stops.append(parcel.customer_id)

        route_ms, route = _median_time(
            repeats,
            lambda: nearest_neighbour_route(dataset.adjacency, dataset.depot_id, stops))

        rows.append({
            "size": size,
            "selected_parcels": len(packed.selected),
            "capacity_kg": dataset.capacity_kg,
            "sort_ms": sort_ms,
            "knapsack_ms": knapsack_ms,
            "dijkstra_ms": dijkstra_ms,
            "route_ms": route_ms,
            "total_ms": sort_ms + knapsack_ms + dijkstra_ms + route_ms,
            "route_km": round(route.total_km, 1),
        })
    return rows


CSV_HEADER = [
    "size", "selected_parcels", "capacity_kg",
    "sort_ms", "knapsack_ms", "dijkstra_ms", "route_ms", "total_ms", "route_km",
]


def write_csv(rows: List[Dict[str, float]], path: Path) -> None:
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=CSV_HEADER)
        writer.writeheader()
        for row in rows:
            writer.writerow({key: row[key] for key in CSV_HEADER})


SERIES = (
    ("Sorting (merge sort)", "sort_ms", "#1f77b4"),
    ("Knapsack DP", "knapsack_ms", "#d62728"),
    ("Dijkstra", "dijkstra_ms", "#2ca02c"),
    ("Nearest-neighbour route", "route_ms", "#9467bd"),
)


def write_svg_chart(rows: List[Dict[str, float]], path: Path) -> None:
    """Render runtime vs input size on a log-scale y axis."""
    width, height = 960, 560
    left, right, top, bottom = 95, 40, 128, 80
    plot_width = width - left - right
    plot_height = height - top - bottom

    values = [row[key] for row in rows for _, key, _ in SERIES]
    values = [value for value in values if value > 0]
    low = min(values) if values else 1.0
    high = max(values) if values else 10.0
    low_exp = math.floor(math.log10(low))
    high_exp = math.ceil(math.log10(high))
    if high_exp - low_exp < 1:
        high_exp = low_exp + 2

    def y_of(value: float) -> float:
        value = max(value, 10 ** low_exp)
        fraction = (math.log10(value) - low_exp) / (high_exp - low_exp)
        return top + plot_height * (1.0 - fraction)

    def x_of(index: int) -> float:
        if len(rows) == 1:
            return left + plot_width / 2
        return left + plot_width * index / (len(rows) - 1)

    parts: List[str] = []
    parts.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" '
                 f'preserveAspectRatio="xMidYMid meet" '
                 f'style="width:100%; max-width:960px; height:auto; display:block" '
                 f'font-family="Segoe UI, Arial, sans-serif">')
    parts.append(f'<rect width="{width}" height="{height}" fill="#ffffff"/>')
    parts.append(f'<text x="{width/2}" y="38" text-anchor="middle" font-size="20" '
                 f'font-weight="bold" fill="#1a1a1a">Runtime of major steps vs input size '
                 f'(log scale)</text>')
    parts.append(f'<text x="{width/2}" y="60" text-anchor="middle" font-size="12" '
                 f'fill="#555555">parcels = customers = n; vehicle capacity fixed at '
                 f'{BENCH_CAPACITY_KG:g} kg; median of {REPEATS} runs per size</text>')

    # horizontal grid + y ticks
    for exponent in range(low_exp, high_exp + 1):
        value = 10 ** exponent
        y = y_of(value)
        parts.append(f'<line x1="{left}" y1="{y:.1f}" x2="{left + plot_width}" '
                     f'y2="{y:.1f}" stroke="#e3e3e3" stroke-width="1"/>')
        parts.append(f'<text x="{left - 12}" y="{y + 4:.1f}" text-anchor="end" '
                     f'font-size="12" fill="#333333">{value:g}</text>')
    parts.append(f'<text x="26" y="{top + plot_height/2}" font-size="13" fill="#333333" '
                 f'transform="rotate(-90 26 {top + plot_height/2})" text-anchor="middle">'
                 f'Runtime (ms)</text>')

    # axes
    parts.append(f'<line x1="{left}" y1="{top}" x2="{left}" y2="{top + plot_height}" '
                 f'stroke="#333333" stroke-width="1.5"/>')
    parts.append(f'<line x1="{left}" y1="{top + plot_height}" x2="{left + plot_width}" '
                 f'y2="{top + plot_height}" stroke="#333333" stroke-width="1.5"/>')
    parts.append(f'<text x="{left + plot_width/2}" y="{height - 38}" text-anchor="middle" '
                 f'font-size="13" fill="#333333">Input size n (parcels / customers)</text>')

    # x ticks
    for index, row in enumerate(rows):
        x = x_of(index)
        parts.append(f'<line x1="{x:.1f}" y1="{top + plot_height}" x2="{x:.1f}" '
                     f'y2="{top + plot_height + 6}" stroke="#333333"/>')
        parts.append(f'<text x="{x:.1f}" y="{top + plot_height + 24}" text-anchor="middle" '
                     f'font-size="12" fill="#333333">{int(row["size"])}</text>')

    # series
    for label, key, colour in SERIES:
        points = " ".join(f'{x_of(i):.1f},{y_of(row[key]):.1f}'
                          for i, row in enumerate(rows))
        parts.append(f'<polyline points="{points}" fill="none" stroke="{colour}" '
                     f'stroke-width="2.5"/>')
        for i, row in enumerate(rows):
            parts.append(f'<circle cx="{x_of(i):.1f}" cy="{y_of(row[key]):.1f}" r="4" '
                         f'fill="{colour}"><title>{label} @ n={int(row["size"])}: '
                         f'{row[key]:.3f} ms</title></circle>')

    # legend: two columns above the plot so nothing can be clipped
    positions = [(left + 10, 88), (left + 430, 88), (left + 10, 110), (left + 430, 110)]
    for (legend_x, legend_y), (label, _, colour) in zip(positions, SERIES):
        parts.append(f'<line x1="{legend_x}" y1="{legend_y - 4}" x2="{legend_x + 26}" '
                     f'y2="{legend_y - 4}" stroke="{colour}" stroke-width="3"/>')
        parts.append(f'<text x="{legend_x + 34}" y="{legend_y}" font-size="12" '
                     f'fill="#333333">{label}</text>')
    parts.append(f'<text x="{width - right}" y="110" text-anchor="end" font-size="10.5" '
                 f'fill="#777777">time.perf_counter(), median of runs</text>')

    parts.append("</svg>")
    path.write_text("\n".join(parts) + "\n", encoding="utf-8")


def format_benchmark_table(rows: List[Dict[str, float]]) -> str:
    lines = [
        f"{'n':>6}  {'selected':>8}  {'sort':>10}  {'knapsack':>10}  "
        f"{'dijkstra':>10}  {'route':>10}  {'total':>10}  {'km':>8}",
        "-" * 90,
    ]
    for row in rows:
        lines.append(
            f"{int(row['size']):>6}  {int(row['selected_parcels']):>8}  "
            f"{row['sort_ms']:>8.3f}ms  {row['knapsack_ms']:>8.3f}ms  "
            f"{row['dijkstra_ms']:>8.3f}ms  {row['route_ms']:>8.3f}ms  "
            f"{row['total_ms']:>8.3f}ms  {row['route_km']:>8.1f}"
        )
    return "\n".join(lines)