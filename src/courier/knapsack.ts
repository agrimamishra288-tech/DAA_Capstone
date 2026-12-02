import type { Parcel } from './models';

export const VALUE_PER_PRIORITY = 10;
export const WEIGHT_SCALE = 10; // one DP capacity unit = 0.1 kg

export interface KnapsackResult {
  selected: Parcel[];
  selected_value: number;
  selected_weight_kg: number;
  capacity_kg: number;
  capacity_units: number;
  dp_table: number[][] | null;
}

export function parcelValue(parcel: Parcel): number {
  return parcel.priority * VALUE_PER_PRIORITY;
}

function weightsAndValues(parcels: readonly Parcel[]): { weights: number[]; values: number[] } {
  const weights = parcels.map((p) => Math.round(p.weight_kg * WEIGHT_SCALE));
  const values = parcels.map((p) => parcelValue(p));
  return { weights, values };
}

/**
 * Full (items + 1) x (capacity + 1) DP table used as written evidence.
 */
export function buildDpTable(parcels: readonly Parcel[], capacityKg: number): number[][] {
  const capacityUnits = Math.round(capacityKg * WEIGHT_SCALE);
  const { weights, values } = weightsAndValues(parcels);
  const table: number[][] = Array.from({ length: parcels.length + 1 }, () =>
    new Array<number>(capacityUnits + 1).fill(0)
  );

  for (let i = 1; i <= parcels.length; i++) {
    const weight = weights[i - 1];
    const value = values[i - 1];
    const previous = table[i - 1];
    const current = table[i];
    for (let capacity = 0; capacity <= capacityUnits; capacity++) {
      current[capacity] = previous[capacity];
      if (capacity >= weight) {
        const take = previous[capacity - weight] + value;
        if (take > current[capacity]) {
          current[capacity] = take;
        }
      }
    }
  }
  return table;
}

/**
 * Return the optimal parcel set for one trip using 0/1 Knapsack DP.
 */
export function solveKnapsack(
  parcels: readonly Parcel[],
  capacityKg: number,
  captureTable = false
): KnapsackResult {
  const capacityUnits = Math.round(capacityKg * WEIGHT_SCALE);
  const { weights, values } = weightsAndValues(parcels);
  const count = parcels.length;

  const dp = new Int32Array(capacityUnits + 1);
  const decisions: Uint8Array[] = Array.from(
    { length: count },
    () => new Uint8Array(capacityUnits + 1)
  );

  for (let i = 0; i < count; i++) {
    const weight = weights[i];
    const value = values[i];
    const row = decisions[i];
    for (let capacity = capacityUnits; capacity >= weight; capacity--) {
      const candidate = dp[capacity - weight] + value;
      if (candidate > dp[capacity]) {
        dp[capacity] = candidate;
        row[capacity] = 1;
      }
    }
  }

  const selectedIndexes: number[] = [];
  let capacity = capacityUnits;
  for (let i = count - 1; i >= 0; i--) {
    if (decisions[i][capacity]) {
      selectedIndexes.push(i);
      capacity -= weights[i];
    }
  }
  selectedIndexes.reverse();

  const selected = selectedIndexes.map((idx) => parcels[idx]);
  const selectedWeight =
    Math.round(selected.reduce((sum, p) => sum + p.weight_kg, 0) * 1000) / 1000;

  const dpTable =
    captureTable && capacityUnits <= 1500 && count + 1 <= 300
      ? buildDpTable(parcels, capacityKg)
      : null;

  return {
    selected,
    selected_value: dp[capacityUnits],
    selected_weight_kg: selectedWeight,
    capacity_kg: capacityKg,
    capacity_units: capacityUnits,
    dp_table: dpTable,
  };
}
