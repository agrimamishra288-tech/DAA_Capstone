import type { Parcel } from './models';

export interface SortResult {
  ordered: Parcel[];
  comparisons: number;
}

/**
 * Earliest deadline first, then highest priority first.
 * Returns <= 0 when `a` should appear before or equal to `b`.
 */
export function compareParcelPriority(a: Parcel, b: Parcel): number {
  if (a.deadline_hours !== b.deadline_hours) {
    return a.deadline_hours - b.deadline_hours;
  }
  // Higher priority comes first (equivalent to -priority ascending)
  return b.priority - a.priority;
}

/**
 * Stable top-down merge sort; returns the sorted list and comparison count.
 */
export function mergeSort<T>(
  items: readonly T[],
  compareFn: (a: T, b: T) => number
): { ordered: T[]; comparisons: number } {
  let comparisons = 0;

  function sort(sequence: T[]): T[] {
    if (sequence.length <= 1) {
      return sequence;
    }
    const middle = Math.floor(sequence.length / 2);
    const left = sort(sequence.slice(0, middle));
    const right = sort(sequence.slice(middle));
    const merged: T[] = [];
    let i = 0;
    let j = 0;

    while (i < left.length && j < right.length) {
      comparisons += 1;
      if (compareFn(left[i], right[j]) <= 0) {
        merged.push(left[i]);
        i += 1;
      } else {
        merged.push(right[j]);
        j += 1;
      }
    }
    while (i < left.length) {
      merged.push(left[i++]);
    }
    while (j < right.length) {
      merged.push(right[j++]);
    }
    return merged;
  }

  return {
    ordered: sort([...items]),
    comparisons,
  };
}

export function prioritiseParcels(parcels: readonly Parcel[]): SortResult {
  return mergeSort(parcels, compareParcelPriority);
}
