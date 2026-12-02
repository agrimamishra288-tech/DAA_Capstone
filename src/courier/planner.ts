import { dijkstra, nearestNeighbourRoute, type RoutePlan } from './graph';
import { solveKnapsack, type KnapsackResult } from './knapsack';
import type { Dataset } from './models';
import { prioritiseParcels, type SortResult } from './sorting';

export interface Plan {
  dataset: Dataset;
  sort_result: SortResult;
  knapsack: KnapsackResult;
  depot_distances: Record<string, number>;
  depot_previous: Record<string, string | null>;
  selected_customers: string[];
  route: RoutePlan;
  timings_ms: {
    'merge sort': number;
    'knapsack DP': number;
    dijkstra: number;
    'nn route': number;
    total: number;
  };
}

function uniqueInOrder(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    if (!seen.has(value)) {
      seen.add(value);
      result.push(value);
    }
  }
  return result;
}

export function runPlan(dataset: Dataset, captureDpTable = false): Plan {
  const started = performance.now();

  let tick = performance.now();
  const sortResult = prioritiseParcels(dataset.parcels);
  const sortMs = performance.now() - tick;

  tick = performance.now();
  const knapsack = solveKnapsack(sortResult.ordered, dataset.capacity_kg, captureDpTable);
  const knapsackMs = performance.now() - tick;

  const selectedCustomers = uniqueInOrder(
    knapsack.selected.map((parcel) => parcel.customer_id)
  );

  tick = performance.now();
  const { distances: depotDistances, previous: depotPrevious } = dijkstra(
    dataset.adjacency,
    dataset.depot_id
  );
  const dijkstraMs = performance.now() - tick;

  tick = performance.now();
  const route = nearestNeighbourRoute(
    dataset.adjacency,
    dataset.depot_id,
    selectedCustomers
  );
  const routeMs = performance.now() - tick;

  const totalMs = performance.now() - started;

  return {
    dataset,
    sort_result: sortResult,
    knapsack,
    depot_distances: depotDistances,
    depot_previous: depotPrevious,
    selected_customers: selectedCustomers,
    route,
    timings_ms: {
      'merge sort': sortMs,
      'knapsack DP': knapsackMs,
      dijkstra: dijkstraMs,
      'nn route': routeMs,
      total: totalMs,
    },
  };
}
