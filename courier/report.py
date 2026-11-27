"""Human-readable evidence: plan report and the written-out DP table."""

from __future__ import annotations

from pathlib import Path
from typing import List, Optional

from .graph import reconstruct_path
from .knapsack import VALUE_PER_PRIORITY, parcel_value
from .planner import Plan


def format_plan(plan: Plan, dp_table_path: Optional[Path] = None) -> str:
    dataset = plan.dataset
    depot_name = dataset.node_names.get(dataset.depot_id, dataset.depot_id)
    lines: List[str] = []

    lines.append("MINI-COURIER PLANNER - DELIVERY PLAN")
    lines.append("=" * 74)
    lines.append(f"Dataset          : {dataset.source}")
    lines.append(f"Depot            : {dataset.depot_id} ({depot_name})")
    lines.append(f"Vehicle capacity : {dataset.capacity_kg:.1f} kg")
    lines.append(f"Parcels          : {len(dataset.parcels)}"
                 f"    Delivery points: {len(dataset.customer_ids())}")
    lines.append("")

    # ---- Phase 2a: sorting -------------------------------------------------
    lines.append("STEP 1 - PARCEL PRIORITIZATION (merge sort, O(n log n))")
    lines.append("-" * 74)
    lines.append(f"{'Rank':>4}  {'Parcel':<7}  {'Customer':<9}  {'Weight':>8}  "
                 f"{'Priority':>8}  {'Deadline':>9}")
    for rank, parcel in enumerate(plan.sort_result.ordered, start=1):
        lines.append(
            f"{rank:>4}  {parcel.parcel_id:<7}  {parcel.customer_id:<9}  "
            f"{parcel.weight_kg:>7.1f}  {parcel.priority:>8}  "
            f"{parcel.deadline_hours:>7.1f} h"
        )
    lines.append(f"Key: deadline ascending, then priority descending. "
                 f"Comparisons: {plan.sort_result.comparisons}. "
                 f"Time: {plan.timings_ms['merge sort']:.3f} ms")
    lines.append("")

    # ---- Phase 2b: knapsack -----------------------------------------------
    packing = plan.knapsack
    utilization = 100.0 * packing.selected_weight_kg / packing.capacity_kg
    lines.append("STEP 2 - PACKING PLAN (0/1 knapsack DP)")
    lines.append("-" * 74)
    lines.append(
        f"Capacity {packing.capacity_kg:.1f} kg | selected {len(packing.selected)} of "
        f"{len(dataset.parcels)} parcels | load {packing.selected_weight_kg:.1f} kg "
        f"({utilization:.1f}%) | total value {packing.selected_value}"
    )
    lines.append(f"Value rule: value = priority x {VALUE_PER_PRIORITY}; "
                 f"capacity unit = 0.1 kg")
    lines.append(f"{'Parcel':<7}  {'Customer':<9}  {'Weight':>8}  {'Priority':>8}  "
                 f"{'Deadline':>9}  {'Value':>5}")
    for parcel in packing.selected:
        lines.append(
            f"{parcel.parcel_id:<7}  {parcel.customer_id:<9}  {parcel.weight_kg:>7.1f}  "
            f"{parcel.priority:>8}  {parcel.deadline_hours:>7.1f} h  "
            f"{parcel_value(parcel):>5}"
        )
    if dp_table_path is not None:
        lines.append(f"DP table evidence: {dp_table_path}")
    lines.append(f"Time: {plan.timings_ms['knapsack DP']:.3f} ms")
    lines.append("")

    # ---- Phase 3: Dijkstra + route ----------------------------------------
    lines.append("STEP 3 - ROUTE MAKER AND GRAPH PROCESSING")
    lines.append("-" * 74)
    lines.append("Dijkstra shortest paths from the depot:")
    lines.append(f"{'Node':<5}  {'Name':<20}  {'Distance':>9}  Path")
    for node in dataset.customer_ids():
        distance = plan.depot_distances.get(node)
        if distance is None:
            lines.append(f"{node:<5}  {dataset.node_names[node]:<20}  {'unreachable':>9}")
            continue
        path = " -> ".join(reconstruct_path(plan.depot_previous, dataset.depot_id, node))
        lines.append(f"{node:<5}  {dataset.node_names[node]:<20}  "
                     f"{distance:>6.1f} km  {path}")
    lines.append("")

    route = plan.route
    lines.append(f"Nearest-neighbour tour over {len(plan.selected_customers)} "
                 f"selected customer(s):")
    lines.append("  " + " -> ".join(route.stop_order))
    lines.append(f"Total route length: {route.total_km:.1f} km")
    lines.append("Leg detail (each leg uses the Dijkstra shortest path):")
    for index, leg in enumerate(route.legs, start=1):
        lines.append(f"  {index:>2}. {leg.start} -> {leg.end}  {leg.distance_km:>5.1f} km"
                     f"   via " + " -> ".join(leg.path))
    lines.append(f"Time: {plan.timings_ms['dijkstra']:.3f} ms (depot Dijkstra), "
                 f"{plan.timings_ms['nn route']:.3f} ms (route incl. per-stop Dijkstra)")
    lines.append("")

    # ---- Phase 4: timing ---------------------------------------------------
    lines.append("STEP 4 - RUNTIME OF MAJOR STEPS")
    lines.append("-" * 74)
    for name, milliseconds in plan.timings_ms.items():
        lines.append(f"{name:<12}: {milliseconds:>9.3f} ms")
    return "\n".join(lines)


def write_dp_table(path: Path, plan: Plan) -> Optional[Path]:
    """Write the full DP table; skip it when it would be unreasonably large."""
    table = plan.knapsack.dp_table
    if table is None:
        return None
    parcels = plan.sort_result.ordered
    capacity_units = len(table[0]) - 1
    if capacity_units > 1500 or len(table) > 300:
        path.write_text(
            "DP table omitted because the instance is large "
            f"({len(parcels)} items x {capacity_units + 1} capacity columns).\n"
            "The selected parcel list and optimal value are reported by the planner.\n",
            encoding="utf-8",
        )
        return path

    selected_ids = {parcel.parcel_id for parcel in plan.knapsack.selected}
    lines = []
    lines.append("0/1 KNAPSACK DP TABLE")
    lines.append("Rows: parcels considered so far. Columns: capacity in 0.1 kg units.")
    lines.append(f"Capacity: {plan.knapsack.capacity_kg:.1f} kg ({capacity_units} units)")
    lines.append("")
    header = f"{'Item':<26}" + "".join(f"{c:>5}" for c in range(capacity_units + 1))
    lines.append(header)
    zero_row = f"{'(no items)':<26}" + "".join(f"{0:>5}" for _ in range(capacity_units + 1))
    lines.append(zero_row)
    for i, parcel in enumerate(parcels, start=1):
        label = f"{parcel.parcel_id} w={parcel.weight_kg:g} v={parcel_value(parcel)}"
        lines.append(f"{label:<26}" + "".join(f"{value:>5}" for value in table[i]))
    lines.append("")
    lines.append("Selected parcels (backtracked from the final cell):")
    for parcel in plan.knapsack.selected:
        mark = "selected" if parcel.parcel_id in selected_ids else ""
        lines.append(f"  {parcel.parcel_id:<7} {parcel.customer_id:<5} "
                     f"{parcel.weight_kg:>5.1f} kg  value {parcel_value(parcel):>3}  {mark}")
    lines.append("")
    lines.append(f"Optimal value: {plan.knapsack.selected_value} | "
                 f"load: {plan.knapsack.selected_weight_kg:.1f} kg of "
                 f"{plan.knapsack.capacity_kg:.1f} kg")
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return path