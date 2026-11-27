"""Data models, dataset loading and validation for the Mini-Courier Planner.

A dataset is a folder with two files:
  * graph.json   - depot, delivery points (nodes) and road distances (edges)
  * parcels.json - vehicle capacity and the parcels waiting to be delivered
"""

from __future__ import annotations

import json
from collections import deque
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Tuple


class DatasetError(ValueError):
    """Raised when a dataset folder is missing, malformed or inconsistent."""


@dataclass(frozen=True)
class Parcel:
    parcel_id: str
    customer_id: str
    weight_kg: float
    priority: int          # 1 = lowest, 5 = highest
    deadline_hours: float  # hours from dispatch


@dataclass
class Dataset:
    depot_id: str
    capacity_kg: float
    parcels: List[Parcel]
    node_names: Dict[str, str]
    adjacency: Dict[str, List[Tuple[str, float]]]
    source: Path

    def customer_ids(self) -> List[str]:
        return sorted(node for node in self.adjacency if node != self.depot_id)


def _load_json(path: Path):
    if not path.is_file():
        raise DatasetError(f"Missing dataset file: {path}")
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise DatasetError(f"Invalid JSON in {path.name}: {exc}") from exc


def load_dataset(folder: str | Path) -> Dataset:
    """Load and validate a dataset folder, raising DatasetError on any defect."""
    folder = Path(folder)
    parcel_data = _load_json(folder / "parcels.json")
    graph_data = _load_json(folder / "graph.json")

    try:
        depot_id = str(graph_data["depot"])
        nodes = {str(node["id"]): str(node.get("name", node["id"]))
                 for node in graph_data["nodes"]}
        raw_edges = graph_data["edges"]
        capacity_kg = float(parcel_data["vehicle_capacity_kg"])
        raw_parcels = parcel_data["parcels"]
    except (KeyError, TypeError) as exc:
        raise DatasetError(f"Dataset is missing a required field: {exc}") from exc

    if depot_id not in nodes:
        raise DatasetError(f"Depot '{depot_id}' is not one of the graph nodes")
    if capacity_kg <= 0:
        raise DatasetError("vehicle_capacity_kg must be greater than zero")

    adjacency: Dict[str, List[Tuple[str, float]]] = {node: [] for node in nodes}
    for index, edge in enumerate(raw_edges, start=1):
        try:
            u, v = str(edge["from"]), str(edge["to"])
            km = float(edge["km"])
        except (KeyError, TypeError) as exc:
            raise DatasetError(f"Edge #{index} is malformed: {exc}") from exc
        if u not in nodes or v not in nodes:
            raise DatasetError(f"Edge #{index} references an unknown node ({u} or {v})")
        if u == v:
            raise DatasetError(f"Edge #{index} is a self-loop on '{u}'")
        if km <= 0:
            raise DatasetError(f"Edge #{index} has a non-positive distance")
        adjacency[u].append((v, km))
        adjacency[v].append((u, km))
    for node in adjacency:
        adjacency[node].sort()

    parcels: List[Parcel] = []
    seen_ids = set()
    for index, item in enumerate(raw_parcels, start=1):
        try:
            parcel = Parcel(
                parcel_id=str(item["parcel_id"]),
                customer_id=str(item["customer"]),
                weight_kg=float(item["weight_kg"]),
                priority=int(item["priority"]),
                deadline_hours=float(item["deadline_hours"]),
            )
        except (KeyError, TypeError, ValueError) as exc:
            raise DatasetError(f"Parcel #{index} is malformed: {exc}") from exc
        if parcel.parcel_id in seen_ids:
            raise DatasetError(f"Duplicate parcel id '{parcel.parcel_id}'")
        seen_ids.add(parcel.parcel_id)
        if parcel.weight_kg <= 0:
            raise DatasetError(f"Parcel {parcel.parcel_id} has non-positive weight")
        if not 1 <= parcel.priority <= 5:
            raise DatasetError(f"Parcel {parcel.parcel_id} priority must be between 1 and 5")
        if parcel.deadline_hours < 0:
            raise DatasetError(f"Parcel {parcel.parcel_id} has a negative deadline")
        if parcel.customer_id not in nodes:
            raise DatasetError(f"Parcel {parcel.parcel_id} targets unknown node '{parcel.customer_id}'")
        parcels.append(parcel)

    if not parcels:
        raise DatasetError("The dataset contains no parcels")

    _assert_connected(adjacency, depot_id)
    return Dataset(depot_id, capacity_kg, parcels, nodes, adjacency, folder)


def _assert_connected(adjacency: Dict[str, List[Tuple[str, float]]], depot_id: str) -> None:
    """Every delivery point must be reachable from the depot for routing to work."""
    seen = {depot_id}
    queue = deque([depot_id])
    while queue:
        node = queue.popleft()
        for neighbour, _ in adjacency[node]:
            if neighbour not in seen:
                seen.add(neighbour)
                queue.append(neighbour)
    unreachable = sorted(set(adjacency) - seen)
    if unreachable:
        raise DatasetError("Graph is disconnected; unreachable from depot: " + ", ".join(unreachable))