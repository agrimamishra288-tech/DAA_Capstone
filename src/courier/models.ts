export class DatasetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatasetError';
  }
}

export interface Parcel {
  parcel_id: string;
  customer_id: string;
  weight_kg: number;
  priority: number; // 1 = lowest, 5 = highest
  deadline_hours: number;
}

export interface GraphNode {
  id: string;
  name: string;
}

export interface GraphEdgeInput {
  from: string;
  to: string;
  km: number;
}

export interface RawParcelInput {
  parcel_id: string;
  customer: string;
  weight_kg: number;
  priority: number;
  deadline_hours: number;
}

export interface RawParcelsJson {
  description?: string;
  vehicle_capacity_kg: number;
  parcels: RawParcelInput[];
}

export interface RawGraphJson {
  depot: string;
  nodes: GraphNode[];
  edges: GraphEdgeInput[];
}

export interface AdjacencyEdge {
  to: string;
  km: number;
}

export interface Dataset {
  depot_id: string;
  capacity_kg: number;
  parcels: Parcel[];
  node_names: Record<string, string>;
  adjacency: Record<string, AdjacencyEdge[]>;
  edges: GraphEdgeInput[];
  source: string;
}

export function getCustomerIds(dataset: Dataset): string[] {
  return Object.keys(dataset.adjacency)
    .filter((node) => node !== dataset.depot_id)
    .sort();
}

export function assertConnected(
  adjacency: Record<string, AdjacencyEdge[]>,
  depotId: string
): void {
  const seen = new Set<string>([depotId]);
  const queue: string[] = [depotId];
  let head = 0;

  while (head < queue.length) {
    const node = queue[head++];
    for (const edge of adjacency[node] ?? []) {
      if (!seen.has(edge.to)) {
        seen.add(edge.to);
        queue.push(edge.to);
      }
    }
  }

  const unreachable = Object.keys(adjacency)
    .filter((node) => !seen.has(node))
    .sort();

  if (unreachable.length > 0) {
    throw new DatasetError(
      `Graph is disconnected; unreachable from depot: ${unreachable.join(', ')}`
    );
  }
}

export function loadDatasetFromObjects(
  parcelData: RawParcelsJson,
  graphData: RawGraphJson,
  sourceName = 'dynamic-input'
): Dataset {
  if (!graphData || typeof graphData !== 'object') {
    throw new DatasetError('graph.json must be a JSON object');
  }
  if (!parcelData || typeof parcelData !== 'object') {
    throw new DatasetError('parcels.json must be a JSON object');
  }

  if (graphData.depot === undefined || graphData.depot === null || String(graphData.depot).trim() === '') {
    throw new DatasetError('Dataset is missing a required field: depot');
  }
  if (!Array.isArray(graphData.nodes)) {
    throw new DatasetError('Dataset is missing a required field: nodes');
  }
  if (!Array.isArray(graphData.edges)) {
    throw new DatasetError('Dataset is missing a required field: edges');
  }
  if (typeof parcelData.vehicle_capacity_kg !== 'number' || Number.isNaN(parcelData.vehicle_capacity_kg)) {
    throw new DatasetError('Dataset is missing a valid vehicle_capacity_kg');
  }
  if (!Array.isArray(parcelData.parcels)) {
    throw new DatasetError('Dataset is missing a required field: parcels');
  }

  const depotId = String(graphData.depot).trim();
  const capacityKg = Number(parcelData.vehicle_capacity_kg);

  const nodes: Record<string, string> = {};
  for (const node of graphData.nodes) {
    if (!node || !node.id || String(node.id).trim() === '') {
      throw new DatasetError('Every graph node must have a non-empty id');
    }
    const id = String(node.id).trim();
    if (id in nodes) {
      throw new DatasetError(`Duplicate graph node id '${id}'`);
    }
    nodes[id] = node.name ? String(node.name).trim() : id;
  }

  if (!(depotId in nodes)) {
    throw new DatasetError(`Depot '${depotId}' is not one of the graph nodes`);
  }
  if (capacityKg <= 0) {
    throw new DatasetError('vehicle_capacity_kg must be greater than zero');
  }

  const adjacency: Record<string, AdjacencyEdge[]> = {};
  for (const nodeId of Object.keys(nodes)) {
    adjacency[nodeId] = [];
  }

  const normalizedEdges: GraphEdgeInput[] = [];
  graphData.edges.forEach((edge, idx) => {
    const edgeNum = idx + 1;
    if (!edge || edge.from === undefined || edge.to === undefined || edge.km === undefined) {
      throw new DatasetError(`Edge #${edgeNum} is malformed`);
    }
    const u = String(edge.from).trim();
    const v = String(edge.to).trim();
    const km = Number(edge.km);

    if (!(u in nodes) || !(v in nodes)) {
      throw new DatasetError(`Edge #${edgeNum} references an unknown node (${u} or ${v})`);
    }
    if (u === v) {
      throw new DatasetError(`Edge #${edgeNum} is a self-loop on '${u}'`);
    }
    if (!Number.isFinite(km) || km <= 0) {
      throw new DatasetError(`Edge #${edgeNum} has a non-positive distance`);
    }
    adjacency[u].push({ to: v, km });
    adjacency[v].push({ to: u, km });
    normalizedEdges.push({ from: u, to: v, km });
  });

  for (const nodeId of Object.keys(adjacency)) {
    adjacency[nodeId].sort((a, b) => (a.to < b.to ? -1 : a.to > b.to ? 1 : a.km - b.km));
  }

  const parcels: Parcel[] = [];
  const seenIds = new Set<string>();
  parcelData.parcels.forEach((item, idx) => {
    const num = idx + 1;
    if (
      !item ||
      item.parcel_id === undefined ||
      item.customer === undefined ||
      item.weight_kg === undefined ||
      item.priority === undefined ||
      item.deadline_hours === undefined
    ) {
      throw new DatasetError(`Parcel #${num} is malformed`);
    }
    const parcel: Parcel = {
      parcel_id: String(item.parcel_id).trim(),
      customer_id: String(item.customer).trim(),
      weight_kg: Number(item.weight_kg),
      priority: Math.trunc(Number(item.priority)),
      deadline_hours: Number(item.deadline_hours),
    };

    if (!parcel.parcel_id) {
      throw new DatasetError(`Parcel #${num} has an empty parcel_id`);
    }
    if (seenIds.has(parcel.parcel_id)) {
      throw new DatasetError(`Duplicate parcel id '${parcel.parcel_id}'`);
    }
    seenIds.add(parcel.parcel_id);

    if (!Number.isFinite(parcel.weight_kg) || parcel.weight_kg <= 0) {
      throw new DatasetError(`Parcel ${parcel.parcel_id} has non-positive weight`);
    }
    if (!Number.isInteger(Number(item.priority)) || parcel.priority < 1 || parcel.priority > 5) {
      throw new DatasetError(`Parcel ${parcel.parcel_id} priority must be between 1 and 5`);
    }
    if (!Number.isFinite(parcel.deadline_hours) || parcel.deadline_hours < 0) {
      throw new DatasetError(`Parcel ${parcel.parcel_id} has a negative deadline`);
    }
    if (!(parcel.customer_id in nodes)) {
      throw new DatasetError(`Parcel ${parcel.parcel_id} targets unknown node '${parcel.customer_id}'`);
    }
    parcels.push(parcel);
  });

  if (parcels.length === 0) {
    throw new DatasetError('The dataset contains no parcels');
  }

  assertConnected(adjacency, depotId);

  return {
    depot_id: depotId,
    capacity_kg: capacityKg,
    parcels,
    node_names: nodes,
    adjacency,
    edges: normalizedEdges,
    source: sourceName,
  };
}
