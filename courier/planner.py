"""Integrated pipeline: prioritise -> pack -> route, with per-step timing."""

from __future__ import annotations

from dataclasses import dataclass
from time import perf_counter
from typing import Dict, List, Optional

from .graph import RoutePlan, dijkstra, nearest_neighbour_route
from .knapsack import KnapsackResult, solve_knapsack
from .models import Dataset, Parcel
from .sorting import SortResult, prioritise_parcels


@dataclass
class Plan:
    dataset: Dataset
    sort_result: SortResult
    knapsack: KnapsackResult
    depot_distances: Dict[str, float]
    depot_previous: Dict[str, Optional[str]]
    selected_customers: List[str]
    route: RoutePlan
    timings_ms: Dict[str, float]


def _unique_in_order(values: List[str]) -> List[str]:
    seen = set()
    result = []
    for value in values:
        if value not in seen:
            seen.add(value)
            result.append(value)
    return result


def run_plan(dataset: Dataset, capture_dp_table: bool = False) -> Plan:
    """Run all algorithmic phases on one dataset and collect results + timings."""
    started = perf_counter()

    tick = perf_counter()
    sort_result = prioritise_parcels(dataset.parcels)
    sort_ms = (perf_counter() - tick) * 1000

    tick = perf_counter()
    knapsack = solve_knapsack(
        sort_result.ordered, dataset.capacity_kg, capture_table=capture_dp_table
    )
    knapsack_ms = (perf_counter() - tick) * 1000

    selected_customers = _unique_in_order(
        [parcel.customer_id for parcel in knapsack.selected]
    )

    tick = perf_counter()
    depot_distances, depot_previous = dijkstra(dataset.adjacency, dataset.depot_id)
    dijkstra_ms = (perf_counter() - tick) * 1000

    tick = perf_counter()
    route = nearest_neighbour_route(dataset.adjacency, dataset.depot_id, selected_customers)
    route_ms = (perf_counter() - tick) * 1000

    total_ms = (perf_counter() - started) * 1000
    return Plan(
        dataset=dataset,
        sort_result=sort_result,
        knapsack=knapsack,
        depot_distances=depot_distances,
        depot_previous=depot_previous,
        selected_customers=selected_customers,
        route=route,
        timings_ms={
            "merge sort": sort_ms,
            "knapsack DP": knapsack_ms,
            "dijkstra": dijkstra_ms,
            "nn route": route_ms,
            "total": total_ms,
        },
    )