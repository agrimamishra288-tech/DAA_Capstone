"""Correctness tests used as Phase 4 evidence.

Run with:  py -m unittest discover -s tests -v
"""

from __future__ import annotations

import json
import random
import sys
import tempfile
import unittest
from itertools import combinations
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from courier.graph import dijkstra, nearest_neighbour_route, reconstruct_path
from courier.knapsack import parcel_value, solve_knapsack
from courier.models import DatasetError, Parcel, load_dataset
from courier.planner import run_plan
from courier.sorting import merge_sort, parcel_sort_key, prioritise_parcels

SAMPLE = ROOT / "data" / "sample"


def brute_force_knapsack(parcels, capacity_kg):
    capacity = int(round(capacity_kg * 10))
    best = 0
    for size in range(len(parcels) + 1):
        for combo in combinations(parcels, size):
            weight = sum(int(round(p.weight_kg * 10)) for p in combo)
            if weight <= capacity:
                best = max(best, sum(parcel_value(p) for p in combo))
    return best


class SortingTests(unittest.TestCase):
    def test_orders_by_deadline_then_priority(self):
        parcels = [
            Parcel("P1", "C1", 1.0, 1, 10),
            Parcel("P2", "C1", 1.0, 5, 5),
            Parcel("P3", "C1", 1.0, 3, 10),
            Parcel("P4", "C1", 1.0, 4, 5),
        ]
        ordered, comparisons = merge_sort(parcels, parcel_sort_key)
        self.assertEqual([p.parcel_id for p in ordered], ["P2", "P4", "P3", "P1"])
        self.assertGreater(comparisons, 0)

    def test_is_stable_for_equal_keys(self):
        parcels = [Parcel(f"P{i}", "C1", 1.0, 3, 5) for i in range(6)]
        ordered, _ = merge_sort(parcels, parcel_sort_key)
        self.assertEqual([p.parcel_id for p in ordered], [p.parcel_id for p in parcels])

    def test_count_matches_dataset_size(self):
        result = prioritise_parcels(load_dataset(SAMPLE).parcels)
        self.assertEqual(len(result.ordered), 12)


class KnapsackTests(unittest.TestCase):
    def test_sample_matches_brute_force(self):
        dataset = load_dataset(SAMPLE)
        result = solve_knapsack(dataset.parcels, dataset.capacity_kg)
        self.assertEqual(result.selected_value, brute_force_knapsack(
            dataset.parcels, dataset.capacity_kg))
        self.assertLessEqual(result.selected_weight_kg, dataset.capacity_kg)

    def test_random_instances_match_brute_force(self):
        rng = random.Random(42)
        for trial in range(5):
            parcels = [
                Parcel(f"P{i}", "C1", round(rng.uniform(0.5, 5.0), 1),
                       rng.randint(1, 5), rng.uniform(1, 24))
                for i in range(9)
            ]
            result = solve_knapsack(parcels, 18.0)
            expected = brute_force_knapsack(parcels, 18.0)
            self.assertEqual(result.selected_value, expected,
                             msg=f"trial {trial}: DP != brute force")
            self.assertLessEqual(result.selected_weight_kg, 18.0)

    def test_dp_table_last_cell_matches_result(self):
        dataset = load_dataset(SAMPLE)
        result = solve_knapsack(dataset.parcels, dataset.capacity_kg, capture_table=True)
        self.assertIsNotNone(result.dp_table)
        self.assertEqual(result.dp_table[-1][-1], result.selected_value)


class GraphTests(unittest.TestCase):
    def test_dijkstra_known_graph(self):
        graph = {
            "S": [("A", 1.0), ("B", 4.0)],
            "A": [("S", 1.0), ("B", 2.0), ("C", 5.0)],
            "B": [("S", 4.0), ("A", 2.0), ("C", 1.0)],
            "C": [("A", 5.0), ("B", 1.0)],
        }
        distances, previous = dijkstra(graph, "S")
        self.assertEqual(distances["C"], 4.0)
        self.assertEqual(reconstruct_path(previous, "S", "C"), ["S", "A", "B", "C"])

    def test_route_covers_all_selected_customers(self):
        dataset = load_dataset(SAMPLE)
        plan = run_plan(dataset)
        route = plan.route
        self.assertEqual(route.stop_order[0], dataset.depot_id)
        self.assertEqual(route.stop_order[-1], dataset.depot_id)
        self.assertEqual(set(route.stop_order[1:-1]), set(plan.selected_customers))
        self.assertAlmostEqual(
            route.total_km, sum(leg.distance_km for leg in route.legs), places=6)
        for leg in route.legs:
            self.assertEqual(leg.path[0], leg.start)
            self.assertEqual(leg.path[-1], leg.end)


class DatasetTests(unittest.TestCase):
    def test_sample_loads(self):
        dataset = load_dataset(SAMPLE)
        self.assertEqual(len(dataset.parcels), 12)
        self.assertEqual(len(dataset.customer_ids()), 12)

    def test_missing_folder_raises(self):
        with self.assertRaises(DatasetError):
            load_dataset(ROOT / "data" / "does-not-exist")

    def test_disconnected_graph_is_rejected(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)
            (path / "graph.json").write_text(json.dumps({
                "depot": "D0",
                "nodes": [{"id": "D0"}, {"id": "C1"}, {"id": "C2"}],
                "edges": [{"from": "D0", "to": "C1", "km": 2}],
            }), encoding="utf-8")
            (path / "parcels.json").write_text(json.dumps({
                "vehicle_capacity_kg": 10,
                "parcels": [{"parcel_id": "P1", "customer": "C1", "weight_kg": 1,
                             "priority": 3, "deadline_hours": 5}],
            }), encoding="utf-8")
            with self.assertRaises(DatasetError):
                load_dataset(path)


if __name__ == "__main__":
    unittest.main()