import { reconstructPath } from './graph';
import { parcelValue, VALUE_PER_PRIORITY } from './knapsack';
import { getCustomerIds } from './models';
import type { Plan } from './planner';

function padLeft(str: string, width: number): string {
  return str.length >= width ? str : ' '.repeat(width - str.length) + str;
}

function padRight(str: string, width: number): string {
  return str.length >= width ? str : str + ' '.repeat(width - str.length);
}

export function formatPlanReport(plan: Plan): string {
  const { dataset } = plan;
  const depotName = dataset.node_names[dataset.depot_id] ?? dataset.depot_id;
  const lines: string[] = [];

  lines.push('MINI-COURIER PLANNER - DELIVERY PLAN');
  lines.push('='.repeat(74));
  lines.push(`Dataset          : ${dataset.source}`);
  lines.push(`Depot            : ${dataset.depot_id} (${depotName})`);
  lines.push(`Vehicle capacity : ${dataset.capacity_kg.toFixed(1)} kg`);
  lines.push(
    `Parcels          : ${dataset.parcels.length}    Delivery points: ${getCustomerIds(dataset).length}`
  );
  lines.push('');

  lines.push('STEP 1 - PARCEL PRIORITIZATION (merge sort, O(n log n))');
  lines.push('-'.repeat(74));
  lines.push(
    `${padLeft('Rank', 4)}  ${padRight('Parcel', 7)}  ${padRight('Customer', 9)}  ${padLeft('Weight', 8)}  ${padLeft('Priority', 8)}  ${padLeft('Deadline', 9)}`
  );
  plan.sort_result.ordered.forEach((parcel, idx) => {
    lines.push(
      `${padLeft(String(idx + 1), 4)}  ${padRight(parcel.parcel_id, 7)}  ${padRight(parcel.customer_id, 9)}  ${padLeft(parcel.weight_kg.toFixed(1), 7)}   ${padLeft(String(parcel.priority), 8)}  ${padLeft(parcel.deadline_hours.toFixed(1), 7)} h`
    );
  });
  lines.push(
    `Key: deadline ascending, then priority descending. Comparisons: ${plan.sort_result.comparisons}. Time: ${plan.timings_ms['merge sort'].toFixed(3)} ms`
  );
  lines.push('');

  const packing = plan.knapsack;
  const utilization = (100.0 * packing.selected_weight_kg) / packing.capacity_kg;
  lines.push('STEP 2 - PACKING PLAN (0/1 knapsack DP)');
  lines.push('-'.repeat(74));
  lines.push(
    `Capacity ${packing.capacity_kg.toFixed(1)} kg | selected ${packing.selected.length} of ${dataset.parcels.length} parcels | load ${packing.selected_weight_kg.toFixed(1)} kg (${utilization.toFixed(1)}%) | total value ${packing.selected_value}`
  );
  lines.push(`Value rule: value = priority x ${VALUE_PER_PRIORITY}; capacity unit = 0.1 kg`);
  lines.push(
    `${padRight('Parcel', 7)}  ${padRight('Customer', 9)}  ${padLeft('Weight', 8)}  ${padLeft('Priority', 8)}  ${padLeft('Deadline', 9)}  ${padLeft('Value', 5)}`
  );
  for (const parcel of packing.selected) {
    lines.push(
      `${padRight(parcel.parcel_id, 7)}  ${padRight(parcel.customer_id, 9)}  ${padLeft(parcel.weight_kg.toFixed(1), 7)}   ${padLeft(String(parcel.priority), 8)}  ${padLeft(parcel.deadline_hours.toFixed(1), 7)} h  ${padLeft(String(parcelValue(parcel)), 5)}`
    );
  }
  lines.push(`Time: ${plan.timings_ms['knapsack DP'].toFixed(3)} ms`);
  lines.push('');

  lines.push('STEP 3 - ROUTE MAKER AND GRAPH PROCESSING');
  lines.push('-'.repeat(74));
  lines.push('Dijkstra shortest paths from the depot:');
  lines.push(`${padRight('Node', 5)}  ${padRight('Name', 20)}  ${padLeft('Distance', 9)}  Path`);
  for (const node of getCustomerIds(dataset)) {
    const distance = plan.depot_distances[node];
    if (distance === undefined) {
      lines.push(`${padRight(node, 5)}  ${padRight(dataset.node_names[node] ?? node, 20)}  ${padLeft('unreachable', 9)}`);
      continue;
    }
    const path = reconstructPath(plan.depot_previous, dataset.depot_id, node).join(' -> ');
    lines.push(
      `${padRight(node, 5)}  ${padRight(dataset.node_names[node] ?? node, 20)}  ${padLeft(distance.toFixed(1), 6)} km  ${path}`
    );
  }
  lines.push('');

  const { route } = plan;
  lines.push(`Nearest-neighbour tour over ${plan.selected_customers.length} selected customer(s):`);
  lines.push('  ' + route.stop_order.join(' -> '));
  lines.push(`Total route length: ${route.total_km.toFixed(1)} km`);
  lines.push('Leg detail (each leg uses the Dijkstra shortest path):');
  route.legs.forEach((leg, idx) => {
    lines.push(
      `  ${padLeft(String(idx + 1), 2)}. ${leg.start} -> ${leg.end}  ${padLeft(leg.distance_km.toFixed(1), 5)} km   via ${leg.path.join(' -> ')}`
    );
  });
  lines.push(
    `Time: ${plan.timings_ms.dijkstra.toFixed(3)} ms (depot Dijkstra), ${plan.timings_ms['nn route'].toFixed(3)} ms (route incl. per-stop Dijkstra)`
  );
  lines.push('');

  lines.push('STEP 4 - RUNTIME OF MAJOR STEPS');
  lines.push('-'.repeat(74));
  for (const [name, ms] of Object.entries(plan.timings_ms)) {
    lines.push(`${padRight(name, 12)}: ${padLeft(ms.toFixed(3), 9)} ms`);
  }
  return lines.join('\n');
}

export function formatDpTableReport(plan: Plan): string {
  const table = plan.knapsack.dp_table;
  const parcels = plan.sort_result.ordered;
  if (!table) {
    return (
      `DP table omitted because the instance is large (${parcels.length} items x ${plan.knapsack.capacity_units + 1} capacity columns).\n` +
      `The selected parcel list and optimal value are reported by the planner.\n`
    );
  }
  const capacityUnits = table[0].length - 1;
  const selectedIds = new Set(plan.knapsack.selected.map((p) => p.parcel_id));
  const lines: string[] = [];

  lines.push('0/1 KNAPSACK DP TABLE');
  lines.push('Rows: parcels considered so far. Columns: capacity in 0.1 kg units.');
  lines.push(`Capacity: ${plan.knapsack.capacity_kg.toFixed(1)} kg (${capacityUnits} units)`);
  lines.push('');
  lines.push(
    padRight('Item', 26) +
      Array.from({ length: capacityUnits + 1 }, (_, c) => padLeft(String(c), 5)).join('')
  );
  lines.push(
    padRight('(no items)', 26) +
      Array.from({ length: capacityUnits + 1 }, () => padLeft('0', 5)).join('')
  );
  parcels.forEach((parcel, idx) => {
    const label = `${parcel.parcel_id} w=${parcel.weight_kg} v=${parcelValue(parcel)}`;
    lines.push(
      padRight(label, 26) + table[idx + 1].map((v) => padLeft(String(v), 5)).join('')
    );
  });
  lines.push('');
  lines.push('Selected parcels (backtracked from the final cell):');
  for (const parcel of plan.knapsack.selected) {
    const mark = selectedIds.has(parcel.parcel_id) ? 'selected' : '';
    lines.push(
      `  ${padRight(parcel.parcel_id, 7)} ${padRight(parcel.customer_id, 5)} ${padLeft(parcel.weight_kg.toFixed(1), 5)} kg  value ${padLeft(String(parcelValue(parcel)), 3)}  ${mark}`
    );
  }
  lines.push('');
  lines.push(
    `Optimal value: ${plan.knapsack.selected_value} | load: ${plan.knapsack.selected_weight_kg.toFixed(1)} kg of ${plan.knapsack.capacity_kg.toFixed(1)} kg`
  );
  return lines.join('\n') + '\n';
}
