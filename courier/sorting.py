"""Phase 2: parcel prioritisation with merge sort.

Parcels are ordered by earliest deadline first; when two deadlines are equal the
higher-priority parcel goes first. Merge sort is used because it guarantees
O(n log n) time in the worst case and is stable, so equal keys keep their
original order. A comparison counter is returned as evidence for the report.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Callable, List, Tuple, TypeVar

from .models import Parcel

T = TypeVar("T")


@dataclass
class SortResult:
    ordered: List[Parcel]
    comparisons: int


def parcel_sort_key(parcel: Parcel) -> Tuple[float, int]:
    """Earliest deadline first, then highest priority first."""
    return (parcel.deadline_hours, -parcel.priority)


def merge_sort(items: List[T], key: Callable[[T], Tuple]) -> Tuple[List[T], int]:
    """Stable top-down merge sort; returns the sorted list and comparison count."""
    comparisons = 0

    def _sort(sequence: List[T]) -> List[T]:
        nonlocal comparisons
        if len(sequence) <= 1:
            return sequence
        middle = len(sequence) // 2
        left = _sort(sequence[:middle])
        right = _sort(sequence[middle:])
        merged: List[T] = []
        i = j = 0
        while i < len(left) and j < len(right):
            comparisons += 1
            if key(left[i]) <= key(right[j]):
                merged.append(left[i])
                i += 1
            else:
                merged.append(right[j])
                j += 1
        merged.extend(left[i:])
        merged.extend(right[j:])
        return merged

    return _sort(list(items)), comparisons


def prioritise_parcels(parcels: List[Parcel]) -> SortResult:
    ordered, comparisons = merge_sort(parcels, parcel_sort_key)
    return SortResult(ordered=ordered, comparisons=comparisons)