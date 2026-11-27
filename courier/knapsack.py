"""Phase 2: 0/1 knapsack DP that chooses the parcels packed into one trip.

Item weight is the parcel weight; item value is a delivery value derived from
priority (priority x VALUE_PER_PRIORITY). The DP runs on integer units of
100 g so that fractional kilogram weights stay exact.

Recurrence (classic 0/1 knapsack):
    dp[i][c] = max(dp[i-1][c], dp[i-1][c - weight_i] + value_i)
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import List, Optional

from .models import Parcel

VALUE_PER_PRIORITY = 10
WEIGHT_SCALE = 10  # one DP capacity unit = 0.1 kg


@dataclass
class KnapsackResult:
    selected: List[Parcel]
    selected_value: int
    selected_weight_kg: float
    capacity_kg: float
    capacity_units: int
    dp_table: Optional[List[List[int]]] = field(default=None, repr=False)


def parcel_value(parcel: Parcel) -> int:
    return parcel.priority * VALUE_PER_PRIORITY


def _weights_and_values(parcels: List[Parcel]):
    weights = [int(round(p.weight_kg * WEIGHT_SCALE)) for p in parcels]
    values = [parcel_value(p) for p in parcels]
    return weights, values


def solve_knapsack(parcels: List[Parcel], capacity_kg: float,
                   capture_table: bool = False) -> KnapsackResult:
    """Return the optimal parcel set for one trip.

    A one-dimensional DP keeps memory at O(capacity). A per-item byte row
    records whether that item was taken at each capacity, which is enough to
    reconstruct the chosen set after the table is full.
    """
    capacity_units = int(round(capacity_kg * WEIGHT_SCALE))
    weights, values = _weights_and_values(parcels)
    count = len(parcels)

    dp = [0] * (capacity_units + 1)
    decisions = [bytearray(capacity_units + 1) for _ in range(count)]

    for i in range(count):
        weight, value = weights[i], values[i]
        row = decisions[i]
        for capacity in range(capacity_units, weight - 1, -1):
            candidate = dp[capacity - weight] + value
            if candidate > dp[capacity]:
                dp[capacity] = candidate
                row[capacity] = 1

    selected_indexes: List[int] = []
    capacity = capacity_units
    for i in range(count - 1, -1, -1):
        if decisions[i][capacity]:
            selected_indexes.append(i)
            capacity -= weights[i]
    selected_indexes.reverse()

    selected = [parcels[i] for i in selected_indexes]
    table = build_dp_table(parcels, capacity_kg) if capture_table else None
    return KnapsackResult(
        selected=selected,
        selected_value=dp[capacity_units],
        selected_weight_kg=sum(p.weight_kg for p in selected),
        capacity_kg=capacity_kg,
        capacity_units=capacity_units,
        dp_table=table,
    )


def build_dp_table(parcels: List[Parcel], capacity_kg: float) -> List[List[int]]:
    """Full (items+1) x (capacity+1) DP table used as written evidence."""
    capacity_units = int(round(capacity_kg * WEIGHT_SCALE))
    weights, values = _weights_and_values(parcels)
    table = [[0] * (capacity_units + 1) for _ in range(len(parcels) + 1)]
    for i in range(1, len(parcels) + 1):
        weight, value = weights[i - 1], values[i - 1]
        previous, current = table[i - 1], table[i]
        for capacity in range(capacity_units + 1):
            current[capacity] = previous[capacity]
            if capacity >= weight:
                take = previous[capacity - weight] + value
                if take > current[capacity]:
                    current[capacity] = take
    return table