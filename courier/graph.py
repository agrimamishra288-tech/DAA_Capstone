"""Phase 3: graph processing.

Dijkstra answers "what is the shortest road distance from the depot (and later
from each stop) to every customer". The nearest-neighbour heuristic then builds
the delivery tour over the selected customers, using those shortest-path
distances as the edge cost.
"""

from __future__ import annotations

import heapq
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple

Graph = Dict[str, List[Tuple[str, float]]]


class RouteError(RuntimeError):
    """Raised when a delivery tour cannot be completed."""


@dataclass
class Leg:
    start: str
    end: str
    distance_km: float
    path: List[str]


@dataclass
class RoutePlan:
    stop_order: List[str]
    legs: List[Leg]
    total_km: float


def dijkstra(graph: Graph, source: str) -> Tuple[Dict[str, float], Dict[str, Optional[str]]]:
    """Shortest distances and predecessor map from source (heap-based)."""
    distances: Dict[str, float] = {source: 0.0}
    previous: Dict[str, Optional[str]] = {source: None}
    heap: List[Tuple[float, str]] = [(0.0, source)]
    while heap:
        distance, node = heapq.heappop(heap)
        if distance > distances.get(node, float("inf")):
            continue
        for neighbour, weight in graph[node]:
            candidate = distance + weight
            if candidate < distances.get(neighbour, float("inf")):
                distances[neighbour] = candidate
                previous[neighbour] = node
                heapq.heappush(heap, (candidate, neighbour))
    return distances, previous


def reconstruct_path(previous: Dict[str, Optional[str]], source: str, target: str) -> List[str]:
    if target not in previous:
        raise RouteError(f"No path from {source} to {target}")
    path = [target]
    while path[-1] != source:
        parent = previous[path[-1]]
        if parent is None:
            raise RouteError(f"No path from {source} to {target}")
        path.append(parent)
    path.reverse()
    return path


def nearest_neighbour_route(graph: Graph, depot: str, stops: List[str]) -> RoutePlan:
    """Visit all stops by always moving to the nearest unvisited one, then return.

    Distances come from Dijkstra runs that are cached per starting node, so the
    tour never assumes a direct road between two customers.
    """
    unvisited = set(stops)
    if len(unvisited) != len(stops):
        raise RouteError("Stop list contains duplicates")
    if depot in unvisited:
        raise RouteError("The depot cannot also be a delivery stop")

    cache: Dict[str, Tuple[Dict[str, float], Dict[str, Optional[str]]]] = {}

    def shortest_from(node: str):
        if node not in cache:
            cache[node] = dijkstra(graph, node)
        return cache[node]

    stop_order = [depot]
    legs: List[Leg] = []
    total = 0.0
    current = depot

    while unvisited:
        distances, previous = shortest_from(current)
        candidates = [(distances[s], s) for s in unvisited if s in distances]
        if not candidates:
            raise RouteError(f"Stops unreachable from {current}")
        distance, next_stop = min(candidates)
        legs.append(
            Leg(current, next_stop, distance, reconstruct_path(previous, current, next_stop))
        )
        total += distance
        stop_order.append(next_stop)
        unvisited.remove(next_stop)
        current = next_stop

    distances, previous = shortest_from(current)
    if depot not in distances:
        raise RouteError(f"Cannot return to the depot from {current}")
    legs.append(
        Leg(current, depot, distances[depot], reconstruct_path(previous, current, depot))
    )
    total += distances[depot]
    stop_order.append(depot)
    return RoutePlan(stop_order=stop_order, legs=legs, total_km=total)