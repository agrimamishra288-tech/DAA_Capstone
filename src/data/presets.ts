import type { RawGraphJson, RawParcelsJson } from '../courier/models';

export interface PresetDataset {
  id: string;
  label: string;
  description: string;
  parcels: RawParcelsJson;
  graph: RawGraphJson;
}

export const SAMPLE_PRESET: PresetDataset = {
  id: 'sample',
  label: 'Sample Capstone Dataset (12 Parcels)',
  description: 'Original Gurugram road network (13 nodes, 24 edges) & 12-parcel dispatch batch (40.0 kg capacity).',
  parcels: {
    description: 'Sample one-day dispatch batch for the Mini-Courier Planner.',
    vehicle_capacity_kg: 40.0,
    parcels: [
      { parcel_id: 'P001', customer: 'C01', weight_kg: 4.5, priority: 5, deadline_hours: 4 },
      { parcel_id: 'P002', customer: 'C02', weight_kg: 7.0, priority: 4, deadline_hours: 10 },
      { parcel_id: 'P003', customer: 'C03', weight_kg: 2.0, priority: 3, deadline_hours: 24 },
      { parcel_id: 'P004', customer: 'C04', weight_kg: 9.5, priority: 5, deadline_hours: 6 },
      { parcel_id: 'P005', customer: 'C05', weight_kg: 5.5, priority: 2, deadline_hours: 36 },
      { parcel_id: 'P006', customer: 'C06', weight_kg: 12.0, priority: 3, deadline_hours: 12 },
      { parcel_id: 'P007', customer: 'C07', weight_kg: 3.0, priority: 4, deadline_hours: 8 },
      { parcel_id: 'P008', customer: 'C08', weight_kg: 6.5, priority: 1, deadline_hours: 48 },
      { parcel_id: 'P009', customer: 'C09', weight_kg: 8.0, priority: 5, deadline_hours: 5 },
      { parcel_id: 'P010', customer: 'C10', weight_kg: 1.5, priority: 2, deadline_hours: 30 },
      { parcel_id: 'P011', customer: 'C11', weight_kg: 10.0, priority: 3, deadline_hours: 20 },
      { parcel_id: 'P012', customer: 'C12', weight_kg: 4.0, priority: 4, deadline_hours: 7 },
    ],
  },
  graph: {
    depot: 'D0',
    nodes: [
      { id: 'D0', name: 'Central Depot' },
      { id: 'C01', name: 'Sector 14 Market' },
      { id: 'C02', name: 'Civil Lines' },
      { id: 'C03', name: 'Rajendra Park' },
      { id: 'C04', name: 'Gurgaon Village' },
      { id: 'C05', name: 'Sector 5' },
      { id: 'C06', name: 'Sector 9' },
      { id: 'C07', name: 'Sadar Bazaar' },
      { id: 'C08', name: 'DLF Phase 1' },
      { id: 'C09', name: 'Sector 22' },
      { id: 'C10', name: 'Sector 23' },
      { id: 'C11', name: 'Palam Vihar' },
      { id: 'C12', name: 'Sushant Lok' },
    ],
    edges: [
      { from: 'D0', to: 'C01', km: 2.4 },
      { from: 'D0', to: 'C02', km: 3.1 },
      { from: 'D0', to: 'C03', km: 5.0 },
      { from: 'D0', to: 'C04', km: 6.2 },
      { from: 'C01', to: 'C02', km: 1.8 },
      { from: 'C01', to: 'C03', km: 2.6 },
      { from: 'C01', to: 'C05', km: 3.4 },
      { from: 'C02', to: 'C04', km: 2.2 },
      { from: 'C02', to: 'C06', km: 3.0 },
      { from: 'C03', to: 'C04', km: 2.0 },
      { from: 'C03', to: 'C07', km: 4.1 },
      { from: 'C04', to: 'C05', km: 2.5 },
      { from: 'C04', to: 'C08', km: 3.6 },
      { from: 'C05', to: 'C06', km: 1.9 },
      { from: 'C05', to: 'C09', km: 4.2 },
      { from: 'C06', to: 'C07', km: 2.8 },
      { from: 'C06', to: 'C10', km: 3.9 },
      { from: 'C07', to: 'C08', km: 2.1 },
      { from: 'C07', to: 'C11', km: 3.2 },
      { from: 'C08', to: 'C09', km: 2.7 },
      { from: 'C08', to: 'C12', km: 4.4 },
      { from: 'C09', to: 'C10', km: 1.6 },
      { from: 'C10', to: 'C11', km: 2.3 },
      { from: 'C11', to: 'C12', km: 2.9 },
    ],
  },
};

export const COMPACT_PRESET: PresetDataset = {
  id: 'compact',
  label: 'Quick Compact Trace (5 Parcels)',
  description: 'Small 5-node network with 10.0 kg capacity — ideal for reading the full 0/1 Knapsack DP table at a glance.',
  parcels: {
    description: 'Compact dispatch batch for rapid hand-trace verification.',
    vehicle_capacity_kg: 10.0,
    parcels: [
      { parcel_id: 'P01', customer: 'C01', weight_kg: 3.0, priority: 5, deadline_hours: 2 },
      { parcel_id: 'P02', customer: 'C02', weight_kg: 4.5, priority: 4, deadline_hours: 4 },
      { parcel_id: 'P03', customer: 'C03', weight_kg: 2.5, priority: 3, deadline_hours: 6 },
      { parcel_id: 'P04', customer: 'C04', weight_kg: 5.0, priority: 5, deadline_hours: 8 },
      { parcel_id: 'P05', customer: 'C02', weight_kg: 2.0, priority: 2, deadline_hours: 12 },
    ],
  },
  graph: {
    depot: 'D0',
    nodes: [
      { id: 'D0', name: 'Main Hub' },
      { id: 'C01', name: 'North Plaza' },
      { id: 'C02', name: 'Tech Park' },
      { id: 'C03', name: 'East Market' },
      { id: 'C04', name: 'South Avenue' },
    ],
    edges: [
      { from: 'D0', to: 'C01', km: 2.0 },
      { from: 'D0', to: 'C02', km: 4.5 },
      { from: 'C01', to: 'C02', km: 1.5 },
      { from: 'C01', to: 'C03', km: 3.2 },
      { from: 'C02', to: 'C04', km: 2.8 },
      { from: 'C03', to: 'C04', km: 1.9 },
    ],
  },
};

export function createDynamicRandomPreset(
  nodeCount: number,
  parcelCount: number,
  capacityKg: number
): { parcels: RawParcelsJson; graph: RawGraphJson } {
  const nodes = [
    { id: 'D0', name: 'Central Depot' },
    ...Array.from({ length: nodeCount }, (_, i) => ({
      id: `C${String(i + 1).padStart(2, '0')}`,
      name: `Zone ${i + 1}`,
    })),
  ];

  const edges: { from: string; to: string; km: number }[] = [];
  const seen = new Set<string>();
  const addEdge = (u: string, v: string) => {
    const key = u < v ? `${u}|${v}` : `${v}|${u}`;
    if (u === v || seen.has(key)) return;
    seen.add(key);
    const km = Math.round((1.0 + Math.random() * 6.5) * 10) / 10;
    edges.push({ from: u, to: v, km });
  };

  for (let i = 1; i < nodes.length; i++) {
    const target = Math.floor(Math.random() * i);
    addEdge(nodes[i].id, nodes[target].id);
  }
  for (let i = 0; i < Math.ceil(nodeCount * 0.75); i++) {
    const a = Math.floor(Math.random() * nodes.length);
    const b = Math.floor(Math.random() * nodes.length);
    addEdge(nodes[a].id, nodes[b].id);
  }

  const deadlines = [2, 4, 6, 8, 12, 16, 24, 36];
  const parcels = Array.from({ length: parcelCount }, (_, i) => ({
    parcel_id: `P${String(i + 1).padStart(3, '0')}`,
    customer: nodes[1 + Math.floor(Math.random() * nodeCount)].id,
    weight_kg: Math.round((1.0 + Math.random() * 8.5) * 10) / 10,
    priority: 1 + Math.floor(Math.random() * 5),
    deadline_hours: deadlines[Math.floor(Math.random() * deadlines.length)],
  }));

  return {
    parcels: {
      description: `Randomly generated batch (${parcelCount} parcels, ${nodeCount} stops)`,
      vehicle_capacity_kg: capacityKg,
      parcels,
    },
    graph: {
      depot: 'D0',
      nodes,
      edges,
    },
  };
}
