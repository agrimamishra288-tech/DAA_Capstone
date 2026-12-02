import type { AdjacencyEdge } from './models';

export type Graph = Record<string, AdjacencyEdge[]>;

export class RouteError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RouteError';
  }
}

export interface Leg {
  start: string;
  end: string;
  distance_km: number;
  path: string[];
}

export interface RoutePlan {
  stop_order: string[];
  legs: Leg[];
  total_km: number;
}

interface HeapItem {
  distance: number;
  node: string;
}

class MinHeap {
  private data: HeapItem[] = [];

  get length(): number {
    return this.data.length;
  }

  push(item: HeapItem): void {
    this.data.push(item);
    this.bubbleUp(this.data.length - 1);
  }

  pop(): HeapItem | undefined {
    if (this.data.length === 0) return undefined;
    const top = this.data[0];
    const last = this.data.pop()!;
    if (this.data.length > 0) {
      this.data[0] = last;
      this.sinkDown(0);
    }
    return top;
  }

  private compare(a: HeapItem, b: HeapItem): number {
    if (a.distance !== b.distance) return a.distance - b.distance;
    return a.node < b.node ? -1 : a.node > b.node ? 1 : 0;
  }

  private bubbleUp(idx: number): void {
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (this.compare(this.data[idx], this.data[parent]) < 0) {
        [this.data[idx], this.data[parent]] = [this.data[parent], this.data[idx]];
        idx = parent;
      } else {
        break;
      }
    }
  }

  private sinkDown(idx: number): void {
    const n = this.data.length;
    while (true) {
      let smallest = idx;
      const left = 2 * idx + 1;
      const right = 2 * idx + 2;
      if (left < n && this.compare(this.data[left], this.data[smallest]) < 0) {
        smallest = left;
      }
      if (right < n && this.compare(this.data[right], this.data[smallest]) < 0) {
        smallest = right;
      }
      if (smallest !== idx) {
        [this.data[idx], this.data[smallest]] = [this.data[smallest], this.data[idx]];
        idx = smallest;
      } else {
        break;
      }
    }
  }
}

export function dijkstra(
  graph: Graph,
  source: string
): { distances: Record<string, number>; previous: Record<string, string | null> } {
  const distances: Record<string, number> = { [source]: 0.0 };
  const previous: Record<string, string | null> = { [source]: null };
  const heap = new MinHeap();
  heap.push({ distance: 0.0, node: source });

  while (heap.length > 0) {
    const item = heap.pop()!;
    const { distance, node } = item;
    if (distance > (distances[node] ?? Infinity)) {
      continue;
    }
    for (const edge of graph[node] ?? []) {
      const candidate = distance + edge.km;
      if (candidate < (distances[edge.to] ?? Infinity)) {
        distances[edge.to] = candidate;
        previous[edge.to] = node;
        heap.push({ distance: candidate, node: edge.to });
      }
    }
  }

  return { distances, previous };
}

export function reconstructPath(
  previous: Record<string, string | null>,
  source: string,
  target: string
): string[] {
  if (!(target in previous)) {
    throw new RouteError(`No path from ${source} to ${target}`);
  }
  const path: string[] = [target];
  while (path[path.length - 1] !== source) {
    const parent = previous[path[path.length - 1]];
    if (parent === null || parent === undefined) {
      throw new RouteError(`No path from ${source} to ${target}`);
    }
    path.push(parent);
  }
  path.reverse();
  return path;
}

export function nearestNeighbourRoute(
  graph: Graph,
  depot: string,
  stops: readonly string[]
): RoutePlan {
  const unvisited = new Set<string>(stops);
  if (unvisited.size !== stops.length) {
    throw new RouteError('Stop list contains duplicates');
  }
  if (unvisited.has(depot)) {
    throw new RouteError('The depot cannot also be a delivery stop');
  }

  const cache = new Map<
    string,
    { distances: Record<string, number>; previous: Record<string, string | null> }
  >();

  function shortestFrom(node: string) {
    let entry = cache.get(node);
    if (!entry) {
      entry = dijkstra(graph, node);
      cache.set(node, entry);
    }
    return entry;
  }

  const stopOrder: string[] = [depot];
  const legs: Leg[] = [];
  let total = 0.0;
  let current = depot;

  while (unvisited.size > 0) {
    const { distances, previous } = shortestFrom(current);
    let bestStop: string | null = null;
    let bestDist = Infinity;

    for (const s of unvisited) {
      if (s in distances) {
        const d = distances[s];
        if (
          d < bestDist ||
          (d === bestDist && bestStop !== null && s < bestStop)
        ) {
          bestDist = d;
          bestStop = s;
        }
      }
    }

    if (bestStop === null) {
      throw new RouteError(`Stops unreachable from ${current}`);
    }

    legs.push({
      start: current,
      end: bestStop,
      distance_km: Math.round(bestDist * 1000) / 1000,
      path: reconstructPath(previous, current, bestStop),
    });
    total += bestDist;
    stopOrder.push(bestStop);
    unvisited.delete(bestStop);
    current = bestStop;
  }

  const { distances, previous } = shortestFrom(current);
  if (!(depot in distances)) {
    throw new RouteError(`Cannot return to the depot from ${current}`);
  }
  const returnDist = distances[depot];
  legs.push({
    start: current,
    end: depot,
    distance_km: Math.round(returnDist * 1000) / 1000,
    path: reconstructPath(previous, current, depot),
  });
  total += returnDist;
  stopOrder.push(depot);

  return {
    stop_order: stopOrder,
    legs,
    total_km: Math.round(total * 1000) / 1000,
  };
}
