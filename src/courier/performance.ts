import { dijkstra, nearestNeighbourRoute } from './graph';
import { solveKnapsack } from './knapsack';
import type { AdjacencyEdge, Dataset, Parcel } from './models';
import { prioritiseParcels } from './sorting';

export const DEFAULT_SIZES = [50, 100, 200, 400, 800] as const;
export const BENCH_CAPACITY_KG = 300.0;
export const DEFAULT_REPEATS = 3;

export interface BenchmarkRow {
  size: number;
  selected_parcels: number;
  capacity_kg: number;
  sort_ms: number;
  knapsack_ms: number;
  dijkstra_ms: number;
  route_ms: number;
  total_ms: number;
  route_km: number;
}

/** Deterministic Mulberry32 PRNG */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function medianTime<T>(repeats: number, operation: () => T): { ms: number; result: T } {
  const samples: number[] = [];
  let result!: T;
  for (let i = 0; i < repeats; i++) {
    const tick = performance.now();
    result = operation();
    samples.push(performance.now() - tick);
  }
  return { ms: median(samples), result };
}

export function generateDataset(size: number, seed = 7, capacityKg = BENCH_CAPACITY_KG): Dataset {
  const rng = createRng(seed * 1000 + size);
  const depot = 'D0';
  const nodes = [
    depot,
    ...Array.from({ length: size }, (_, i) => `C${String(i + 1).padStart(4, '0')}`),
  ];
  const adjacency: Record<string, AdjacencyEdge[]> = {};
  for (const node of nodes) {
    adjacency[node] = [];
  }
  const edges: { from: string; to: string; km: number }[] = [];
  const existing = new Set<string>();

  function addEdge(u: string, v: string) {
    const key = u < v ? `${u}|${v}` : `${v}|${u}`;
    if (existing.has(key) || u === v) return;
    existing.add(key);
    const weight = Math.round((0.5 + rng() * 19.5) * 10) / 10;
    adjacency[u].push({ to: v, km: weight });
    adjacency[v].push({ to: u, km: weight });
    edges.push({ from: u, to: v, km: weight });
  }

  for (let i = 1; i < nodes.length; i++) {
    const targetIdx = Math.floor(rng() * i);
    addEdge(nodes[i], nodes[targetIdx]);
  }
  for (let i = 0; i < Math.floor(size / 2); i++) {
    const uIdx = Math.floor(rng() * nodes.length);
    let vIdx = Math.floor(rng() * (nodes.length - 1));
    if (vIdx >= uIdx) vIdx++;
    addEdge(nodes[uIdx], nodes[vIdx]);
  }

  for (const node of Object.keys(adjacency)) {
    adjacency[node].sort((a, b) => (a.to < b.to ? -1 : a.to > b.to ? 1 : a.km - b.km));
  }

  const deadlineChoices = [2, 4, 6, 8, 12, 24, 36, 48];
  const parcels: Parcel[] = [];
  for (let i = 1; i <= size; i++) {
    parcels.push({
      parcel_id: `P${String(i).padStart(5, '0')}`,
      customer_id: nodes[i],
      weight_kg: Math.round((0.5 + rng() * 7.5) * 10) / 10,
      priority: 1 + Math.floor(rng() * 5),
      deadline_hours: deadlineChoices[Math.floor(rng() * deadlineChoices.length)],
    });
  }

  const names: Record<string, string> = {};
  for (const node of nodes) {
    names[node] = node === depot ? 'Central Depot' : `Customer ${node}`;
  }

  return {
    depot_id: depot,
    capacity_kg: capacityKg,
    parcels,
    node_names: names,
    adjacency,
    edges,
    source: `<generated n=${size}, seed=${seed}>`,
  };
}

export function runBenchmark(
  sizes: readonly number[] = DEFAULT_SIZES,
  seed = 7,
  repeats = DEFAULT_REPEATS,
  capacityKg = BENCH_CAPACITY_KG
): BenchmarkRow[] {
  const rows: BenchmarkRow[] = [];

  for (const size of sizes) {
    const dataset = generateDataset(size, seed, capacityKg);

    const { ms: sortMs, result: sortedResult } = medianTime(repeats, () =>
      prioritiseParcels(dataset.parcels)
    );
    const { ms: knapsackMs, result: packed } = medianTime(repeats, () =>
      solveKnapsack(sortedResult.ordered, dataset.capacity_kg)
    );
    const { ms: dijkstraMs } = medianTime(repeats, () =>
      dijkstra(dataset.adjacency, dataset.depot_id)
    );

    const stops: string[] = [];
    const seen = new Set<string>();
    for (const parcel of packed.selected) {
      if (!seen.has(parcel.customer_id)) {
        seen.add(parcel.customer_id);
        stops.push(parcel.customer_id);
      }
    }

    const { ms: routeMs, result: route } = medianTime(repeats, () =>
      nearestNeighbourRoute(dataset.adjacency, dataset.depot_id, stops)
    );

    rows.push({
      size,
      selected_parcels: packed.selected.length,
      capacity_kg: dataset.capacity_kg,
      sort_ms: sortMs,
      knapsack_ms: knapsackMs,
      dijkstra_ms: dijkstraMs,
      route_ms: routeMs,
      total_ms: sortMs + knapsackMs + dijkstraMs + routeMs,
      route_km: Math.round(route.total_km * 10) / 10,
    });
  }

  return rows;
}

export function benchmarkToCsv(rows: readonly BenchmarkRow[]): string {
  const header =
    'size,selected_parcels,capacity_kg,sort_ms,knapsack_ms,dijkstra_ms,route_ms,total_ms,route_km';
  const lines = rows.map(
    (r) =>
      `${r.size},${r.selected_parcels},${r.capacity_kg.toFixed(1)},${r.sort_ms},${r.knapsack_ms},${r.dijkstra_ms},${r.route_ms},${r.total_ms},${r.route_km}`
  );
  return [header, ...lines].join('\n') + '\n';
}

export const BENCHMARK_SERIES = [
  { label: 'Sorting (merge sort)', key: 'sort_ms', colour: '#1f77b4' },
  { label: 'Knapsack DP', key: 'knapsack_ms', colour: '#d62728' },
  { label: 'Dijkstra', key: 'dijkstra_ms', colour: '#2ca02c' },
  { label: 'Nearest-neighbour route', key: 'route_ms', colour: '#9467bd' },
] as const;

export function renderBenchmarkSvg(rows: readonly BenchmarkRow[]): string {
  const width = 960;
  const height = 560;
  const left = 95;
  const right = 40;
  const top = 128;
  const bottom = 80;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;

  const values: number[] = [];
  for (const row of rows) {
    for (const s of BENCHMARK_SERIES) {
      const val = row[s.key];
      if (val > 0) values.push(val);
    }
  }
  const low = values.length ? Math.min(...values) : 0.01;
  const high = values.length ? Math.max(...values) : 10.0;
  const lowExp = Math.floor(Math.log10(Math.max(low, 0.001)));
  let highExp = Math.ceil(Math.log10(Math.max(high, 0.1)));
  if (highExp - lowExp < 1) {
    highExp = lowExp + 2;
  }

  const yOf = (value: number): number => {
    const clamped = Math.max(value, Math.pow(10, lowExp));
    const fraction = (Math.log10(clamped) - lowExp) / (highExp - lowExp);
    return top + plotHeight * (1.0 - fraction);
  };

  const xOf = (index: number): number => {
    if (rows.length <= 1) return left + plotWidth / 2;
    return left + (plotWidth * index) / (rows.length - 1);
  };

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" style="width:100%; max-width:960px; height:auto; display:block" font-family="system-ui, -apple-system, sans-serif">`
  );
  parts.push(`<rect width="${width}" height="${height}" fill="#ffffff"/>`);
  parts.push(
    `<text x="${width / 2}" y="38" text-anchor="middle" font-size="20" font-weight="bold" fill="#1a1a1a">Runtime of major steps vs input size (log scale)</text>`
  );
  parts.push(
    `<text x="${width / 2}" y="60" text-anchor="middle" font-size="12" fill="#555555">parcels = customers = n; vehicle capacity fixed at ${rows[0]?.capacity_kg ?? BENCH_CAPACITY_KG} kg; median of ${DEFAULT_REPEATS} runs per size</text>`
  );

  for (let exp = lowExp; exp <= highExp; exp++) {
    const val = Math.pow(10, exp);
    const y = yOf(val);
    parts.push(
      `<line x1="${left}" y1="${y.toFixed(1)}" x2="${left + plotWidth}" y2="${y.toFixed(1)}" stroke="#e3e3e3" stroke-width="1"/>`
    );
    parts.push(
      `<text x="${left - 12}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="#333333">${Number(val.toPrecision(4))}</text>`
    );
  }

  parts.push(
    `<text x="26" y="${top + plotHeight / 2}" font-size="13" fill="#333333" transform="rotate(-90 26 ${top + plotHeight / 2})" text-anchor="middle">Runtime (ms)</text>`
  );
  parts.push(
    `<line x1="${left}" y1="${top}" x2="${left}" y2="${top + plotHeight}" stroke="#333333" stroke-width="1.5"/>`
  );
  parts.push(
    `<line x1="${left}" y1="${top + plotHeight}" x2="${left + plotWidth}" y2="${top + plotHeight}" stroke="#333333" stroke-width="1.5"/>`
  );
  parts.push(
    `<text x="${left + plotWidth / 2}" y="${height - 38}" text-anchor="middle" font-size="13" fill="#333333">Input size n (parcels / customers)</text>`
  );

  rows.forEach((row, index) => {
    const x = xOf(index);
    parts.push(
      `<line x1="${x.toFixed(1)}" y1="${top + plotHeight}" x2="${x.toFixed(1)}" y2="${top + plotHeight + 6}" stroke="#333333"/>`
    );
    parts.push(
      `<text x="${x.toFixed(1)}" y="${top + plotHeight + 24}" text-anchor="middle" font-size="12" fill="#333333">${row.size}</text>`
    );
  });

  for (const series of BENCHMARK_SERIES) {
    const points = rows
      .map((row, i) => `${xOf(i).toFixed(1)},${yOf(row[series.key]).toFixed(1)}`)
      .join(' ');
    parts.push(
      `<polyline points="${points}" fill="none" stroke="${series.colour}" stroke-width="2.5"/>`
    );
    rows.forEach((row, i) => {
      parts.push(
        `<circle cx="${xOf(i).toFixed(1)}" cy="${yOf(row[series.key]).toFixed(1)}" r="4" fill="${series.colour}"><title>${series.label} @ n=${row.size}: ${row[series.key].toFixed(3)} ms</title></circle>`
      );
    });
  }

  const positions = [
    [left + 10, 88],
    [left + 430, 88],
    [left + 10, 110],
    [left + 430, 110],
  ];
  BENCHMARK_SERIES.forEach((series, idx) => {
    const [lx, ly] = positions[idx];
    parts.push(
      `<line x1="${lx}" y1="${ly - 4}" x2="${lx + 26}" y2="${ly - 4}" stroke="${series.colour}" stroke-width="3"/>`
    );
    parts.push(
      `<text x="${lx + 34}" y="${ly}" font-size="12" fill="#333333">${series.label}</text>`
    );
  });
  parts.push(
    `<text x="${width - right}" y="110" text-anchor="end" font-size="10.5" fill="#777777">performance.now(), median of runs</text>`
  );
  parts.push('</svg>');
  return parts.join('\n');
}
