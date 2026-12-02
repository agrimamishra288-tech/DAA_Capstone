import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  Shuffle,
  Upload,
  FileJson,
  Package,
  Network,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import type {
  GraphEdgeInput,
  GraphNode,
  RawGraphJson,
  RawParcelInput,
  RawParcelsJson,
} from '../courier/models';
import {
  COMPACT_PRESET,
  SAMPLE_PRESET,
  createDynamicRandomPreset,
} from '../data/presets';

interface DynamicInputPanelProps {
  parcelsJson: RawParcelsJson;
  graphJson: RawGraphJson;
  validationError: string | null;
  onChangeParcels: (next: RawParcelsJson) => void;
  onChangeGraph: (next: RawGraphJson) => void;
  onLoadBoth: (parcels: RawParcelsJson, graph: RawGraphJson, label: string) => void;
}

type InputTab = 'parcels' | 'graph' | 'json';

export const DynamicInputPanel: React.FC<DynamicInputPanelProps> = ({
  parcelsJson,
  graphJson,
  validationError,
  onChangeParcels,
  onChangeGraph,
  onLoadBoth,
}) => {
  const [activeTab, setActiveTab] = useState<InputTab>('parcels');

  // Quick add parcel state
  const [newParcelId, setNewParcelId] = useState('');
  const [newCustomer, setNewCustomer] = useState(
    graphJson.nodes.find((n) => n.id !== graphJson.depot)?.id ?? graphJson.depot
  );
  const [newWeight, setNewWeight] = useState('3.5');
  const [newPriority, setNewPriority] = useState('4');
  const [newDeadline, setNewDeadline] = useState('8');

  // Quick add node state
  const [newNodeId, setNewNodeId] = useState('');
  const [newNodeName, setNewNodeName] = useState('');

  // Quick add edge state
  const [newEdgeFrom, setNewEdgeFrom] = useState(graphJson.depot);
  const [newEdgeTo, setNewEdgeTo] = useState(
    graphJson.nodes.find((n) => n.id !== graphJson.depot)?.id ?? graphJson.depot
  );
  const [newEdgeKm, setNewEdgeKm] = useState('2.5');

  // Raw JSON editor state
  const [rawParcelsText, setRawParcelsText] = useState('');
  const [rawGraphText, setRawGraphText] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);

  // Randomize controls
  const [randNodes, setRandNodes] = useState(8);
  const [randParcels, setRandParcels] = useState(10);
  const [randCapacity, setRandCapacity] = useState(30);

  const switchToTab = (tab: InputTab) => {
    if (tab === 'json') {
      setRawParcelsText(JSON.stringify(parcelsJson, null, 2));
      setRawGraphText(JSON.stringify(graphJson, null, 2));
      setJsonError(null);
    }
    setActiveTab(tab);
  };

  const nextAutoParcelId = () => {
    const existing = new Set(parcelsJson.parcels.map((p) => p.parcel_id));
    let idx = parcelsJson.parcels.length + 1;
    while (existing.has(`P${String(idx).padStart(3, '0')}`)) {
      idx++;
    }
    return `P${String(idx).padStart(3, '0')}`;
  };

  const nextAutoNodeId = () => {
    const existing = new Set(graphJson.nodes.map((n) => n.id));
    let idx = graphJson.nodes.length;
    while (existing.has(`C${String(idx).padStart(2, '0')}`)) {
      idx++;
    }
    return `C${String(idx).padStart(2, '0')}`;
  };

  const handleCapacityChange = (val: number) => {
    onChangeParcels({
      ...parcelsJson,
      vehicle_capacity_kg: Number.isFinite(val) ? val : 0,
    });
  };

  const handleUpdateParcel = (
    index: number,
    patch: Partial<RawParcelInput>
  ) => {
    const updated = parcelsJson.parcels.map((p, i) =>
      i === index ? { ...p, ...patch } : p
    );
    onChangeParcels({ ...parcelsJson, parcels: updated });
  };

  const handleRemoveParcel = (index: number) => {
    onChangeParcels({
      ...parcelsJson,
      parcels: parcelsJson.parcels.filter((_, i) => i !== index),
    });
  };

  const handleAddParcel = (e: React.FormEvent) => {
    e.preventDefault();
    const id = newParcelId.trim() || nextAutoParcelId();
    const targetCustomer =
      graphJson.nodes.some((n) => n.id === newCustomer)
        ? newCustomer
        : graphJson.nodes.find((n) => n.id !== graphJson.depot)?.id ??
          graphJson.depot;
    const item: RawParcelInput = {
      parcel_id: id,
      customer: targetCustomer,
      weight_kg: parseFloat(newWeight) || 1.0,
      priority: Math.min(5, Math.max(1, parseInt(newPriority, 10) || 3)),
      deadline_hours: parseFloat(newDeadline) || 6,
    };
    onChangeParcels({
      ...parcelsJson,
      parcels: [...parcelsJson.parcels, item],
    });
    setNewParcelId('');
  };

  const handleAddRandomParcel = () => {
    const customers = graphJson.nodes.filter((n) => n.id !== graphJson.depot);
    const pool = customers.length > 0 ? customers : graphJson.nodes;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const deadlines = [2, 4, 6, 8, 10, 12, 24, 36];
    const item: RawParcelInput = {
      parcel_id: nextAutoParcelId(),
      customer: chosen.id,
      weight_kg: Math.round((1 + Math.random() * 8) * 10) / 10,
      priority: 1 + Math.floor(Math.random() * 5),
      deadline_hours: deadlines[Math.floor(Math.random() * deadlines.length)],
    };
    onChangeParcels({
      ...parcelsJson,
      parcels: [...parcelsJson.parcels, item],
    });
  };

  const handleAddNode = (e: React.FormEvent) => {
    e.preventDefault();
    const id = newNodeId.trim() || nextAutoNodeId();
    const name = newNodeName.trim() || `Stop ${id}`;
    if (graphJson.nodes.some((n) => n.id === id)) return;
    const updatedNodes: GraphNode[] = [...graphJson.nodes, { id, name }];
    // Also auto-connect to depot so it's immediately reachable unless user changes it
    const autoEdge: GraphEdgeInput = {
      from: graphJson.depot,
      to: id,
      km: 3.0,
    };
    onChangeGraph({
      ...graphJson,
      nodes: updatedNodes,
      edges: [...graphJson.edges, autoEdge],
    });
    setNewNodeId('');
    setNewNodeName('');
  };

  const handleUpdateNodeName = (id: string, name: string) => {
    onChangeGraph({
      ...graphJson,
      nodes: graphJson.nodes.map((n) => (n.id === id ? { ...n, name } : n)),
    });
  };

  const handleRemoveNode = (id: string) => {
    if (id === graphJson.depot) return;
    onChangeGraph({
      ...graphJson,
      nodes: graphJson.nodes.filter((n) => n.id !== id),
      edges: graphJson.edges.filter((e) => e.from !== id && e.to !== id),
    });
  };

  const handleAddEdge = (e: React.FormEvent) => {
    e.preventDefault();
    const km = parseFloat(newEdgeKm) || 1.0;
    onChangeGraph({
      ...graphJson,
      edges: [
        ...graphJson.edges,
        { from: newEdgeFrom, to: newEdgeTo, km },
      ],
    });
  };

  const handleUpdateEdge = (index: number, patch: Partial<GraphEdgeInput>) => {
    onChangeGraph({
      ...graphJson,
      edges: graphJson.edges.map((edge, idx) =>
        idx === index ? { ...edge, ...patch } : edge
      ),
    });
  };

  const handleRemoveEdge = (index: number) => {
    onChangeGraph({
      ...graphJson,
      edges: graphJson.edges.filter((_, idx) => idx !== index),
    });
  };

  const handleApplyRawJson = () => {
    try {
      const parsedParcels = JSON.parse(rawParcelsText) as RawParcelsJson;
      const parsedGraph = JSON.parse(rawGraphText) as RawGraphJson;
      setJsonError(null);
      onLoadBoth(parsedParcels, parsedGraph, 'custom-json');
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : 'Invalid JSON syntax');
    }
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'parcels' | 'graph'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result ?? '');
        const parsed = JSON.parse(text);
        if (kind === 'parcels') {
          setRawParcelsText(JSON.stringify(parsed, null, 2));
          onChangeParcels(parsed as RawParcelsJson);
        } else {
          setRawGraphText(JSON.stringify(parsed, null, 2));
          onChangeGraph(parsed as RawGraphJson);
        }
        setJsonError(null);
      } catch (err) {
        setJsonError(err instanceof Error ? err.message : 'Invalid JSON file');
      }
    };
    reader.readAsText(file);
  };

  const handleRandomGenerate = () => {
    const generated = createDynamicRandomPreset(
      randNodes,
      randParcels,
      randCapacity
    );
    onLoadBoth(generated.parcels, generated.graph, `random-${randParcels}p`);
    if (activeTab === 'json') {
      setRawParcelsText(JSON.stringify(generated.parcels, null, 2));
      setRawGraphText(JSON.stringify(generated.graph, null, 2));
    }
  };

  const totalParcelWeight = parcelsJson.parcels.reduce(
    (s, p) => s + (Number(p.weight_kg) || 0),
    0
  );

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
      {/* Header + Presets */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/70 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Dynamic Input Builder
            </h2>
            <p className="text-xs text-slate-500">
              Edit capacity, parcels, or road edges — results recalculate live.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onLoadBoth(SAMPLE_PRESET.parcels, SAMPLE_PRESET.graph, 'data/sample');
                if (activeTab === 'json') {
                  setRawParcelsText(JSON.stringify(SAMPLE_PRESET.parcels, null, 2));
                  setRawGraphText(JSON.stringify(SAMPLE_PRESET.graph, null, 2));
                }
              }}
              className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Sample (12)
            </button>
            <button
              type="button"
              onClick={() => {
                onLoadBoth(COMPACT_PRESET.parcels, COMPACT_PRESET.graph, 'compact-trace');
                if (activeTab === 'json') {
                  setRawParcelsText(JSON.stringify(COMPACT_PRESET.parcels, null, 2));
                  setRawGraphText(JSON.stringify(COMPACT_PRESET.graph, null, 2));
                }
              }}
              className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Compact (5)
            </button>
          </div>
        </div>

        {/* Quick Random Generator Strip */}
        <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg bg-white border border-slate-200 text-xs">
          <span className="font-medium text-slate-700 flex items-center gap-1">
            <Shuffle className="w-3.5 h-3.5 text-indigo-600" />
            Quick Generate:
          </span>
          <label className="flex items-center gap-1 text-slate-600">
            Stops
            <input
              type="number"
              min={2}
              max={40}
              value={randNodes}
              onChange={(e) => setRandNodes(Math.max(2, Math.min(40, Number(e.target.value) || 2)))}
              className="w-13 px-1.5 py-1 border border-slate-300 rounded text-slate-900"
            />
          </label>
          <label className="flex items-center gap-1 text-slate-600">
            Parcels
            <input
              type="number"
              min={1}
              max={60}
              value={randParcels}
              onChange={(e) => setRandParcels(Math.max(1, Math.min(60, Number(e.target.value) || 1)))}
              className="w-13 px-1.5 py-1 border border-slate-300 rounded text-slate-900"
            />
          </label>
          <label className="flex items-center gap-1 text-slate-600">
            Cap (kg)
            <input
              type="number"
              min={5}
              max={500}
              step={1}
              value={randCapacity}
              onChange={(e) => setRandCapacity(Math.max(1, Number(e.target.value) || 10))}
              className="w-15 px-1.5 py-1 border border-slate-300 rounded text-slate-900"
            />
          </label>
          <button
            type="button"
            onClick={handleRandomGenerate}
            className="ml-auto px-2.5 py-1 rounded-md bg-indigo-600 text-white font-medium hover:bg-indigo-700 cursor-pointer"
          >
            Generate
          </button>
        </div>

        {/* Vehicle Capacity & Depot Control */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="p-2.5 rounded-lg bg-white border border-slate-200">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-medium text-slate-700">
                Vehicle Capacity (kg)
              </span>
              <span className="text-slate-500">
                Batch total: {totalParcelWeight.toFixed(1)} kg
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={5}
                max={Math.max(100, Math.ceil(totalParcelWeight * 1.2))}
                step={0.5}
                value={parcelsJson.vehicle_capacity_kg}
                onChange={(e) => handleCapacityChange(parseFloat(e.target.value))}
                className="flex-1 accent-indigo-600"
              />
              <input
                type="number"
                min={0.5}
                step={0.5}
                value={parcelsJson.vehicle_capacity_kg}
                onChange={(e) => handleCapacityChange(parseFloat(e.target.value))}
                className="w-20 px-2 py-1 text-xs font-semibold border border-slate-300 rounded-md text-right"
              />
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-white border border-slate-200 flex flex-col justify-between">
            <label className="text-xs font-medium text-slate-700 mb-1">
              Depot Node
            </label>
            <select
              value={graphJson.depot}
              onChange={(e) =>
                onChangeGraph({ ...graphJson, depot: e.target.value })
              }
              className="w-full px-2 py-1 text-xs border border-slate-300 rounded-md bg-white"
            >
              {graphJson.nodes.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.id} — {node.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Validation Status */}
      {validationError ? (
        <div className="px-4 py-2.5 bg-red-50 border-b border-red-200 flex items-start gap-2 text-xs text-red-800">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{validationError}</span>
        </div>
      ) : (
        <div className="px-4 py-2 bg-emerald-50/70 border-b border-emerald-200/70 flex items-center gap-2 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Valid dataset: {parcelsJson.parcels.length} parcels across{' '}
            {graphJson.nodes.length} nodes ({graphJson.edges.length} roads), connected via BFS.
          </span>
        </div>
      )}

      {/* Sub-navigation tabs */}
      <div className="flex border-b border-slate-200 bg-slate-50 px-2 pt-2 gap-1">
        <button
          type="button"
          onClick={() => switchToTab('parcels')}
          className={`px-3 py-2 text-xs font-medium rounded-t-md inline-flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'parcels'
              ? 'bg-white text-indigo-700 border border-b-white border-slate-200 -mb-px'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          Parcels ({parcelsJson.parcels.length})
        </button>
        <button
          type="button"
          onClick={() => switchToTab('graph')}
          className={`px-3 py-2 text-xs font-medium rounded-t-md inline-flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'graph'
              ? 'bg-white text-indigo-700 border border-b-white border-slate-200 -mb-px'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Network className="w-3.5 h-3.5" />
          Road Network ({graphJson.nodes.length}N / {graphJson.edges.length}E)
        </button>
        <button
          type="button"
          onClick={() => switchToTab('json')}
          className={`px-3 py-2 text-xs font-medium rounded-t-md inline-flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'json'
              ? 'bg-white text-indigo-700 border border-b-white border-slate-200 -mb-px'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileJson className="w-3.5 h-3.5" />
          JSON / Upload
        </button>
      </div>

      {/* Tab Body */}
      <div className="p-4 overflow-y-auto max-h-[600px]">
        {activeTab === 'parcels' && (
          <div className="space-y-3">
            {/* Inline Quick-Add Parcel Form */}
            <form
              onSubmit={handleAddParcel}
              className="grid grid-cols-6 gap-1.5 p-2.5 rounded-lg bg-slate-50 border border-slate-200 items-end"
            >
              <div>
                <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                  ID
                </label>
                <input
                  type="text"
                  placeholder={nextAutoParcelId()}
                  value={newParcelId}
                  onChange={(e) => setNewParcelId(e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                  Customer
                </label>
                <select
                  value={newCustomer}
                  onChange={(e) => setNewCustomer(e.target.value)}
                  className="w-full px-1.5 py-1 text-xs border border-slate-300 rounded bg-white"
                >
                  {graphJson.nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.id}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                  Wt (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={newWeight}
                  onChange={(e) => setNewWeight(e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                  Prio (1-5)
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                  Deadl (h)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                />
              </div>
              <button
                type="submit"
                className="px-2 py-1 text-xs font-medium rounded bg-indigo-600 text-white hover:bg-indigo-700 inline-flex items-center justify-center gap-1 cursor-pointer h-[26px]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </form>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleAddRandomParcel}
                className="text-xs text-indigo-600 hover:text-indigo-800 font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <Shuffle className="w-3 h-3" />
                + Add Random Parcel
              </button>
            </div>

            {/* Editable Parcels Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-2 font-medium">Parcel</th>
                    <th className="py-2 px-2 font-medium">Customer</th>
                    <th className="py-2 px-2 font-medium">Weight (kg)</th>
                    <th className="py-2 px-2 font-medium">Priority</th>
                    <th className="py-2 px-2 font-medium">Deadline (h)</th>
                    <th className="py-2 px-2 w-8"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parcelsJson.parcels.map((parcel, idx) => (
                    <tr key={`${parcel.parcel_id}-${idx}`} className="hover:bg-slate-50/60">
                      <td className="p-1.5">
                        <input
                          type="text"
                          value={parcel.parcel_id}
                          onChange={(e) =>
                            handleUpdateParcel(idx, { parcel_id: e.target.value })
                          }
                          className="w-16 px-1.5 py-1 border border-slate-200 rounded font-mono text-xs"
                        />
                      </td>
                      <td className="p-1.5">
                        <select
                          value={parcel.customer}
                          onChange={(e) =>
                            handleUpdateParcel(idx, { customer: e.target.value })
                          }
                          className="w-20 px-1.5 py-1 border border-slate-200 rounded bg-white text-xs"
                        >
                          {!graphJson.nodes.some((n) => n.id === parcel.customer) && (
                            <option value={parcel.customer}>{parcel.customer} (?)</option>
                          )}
                          {graphJson.nodes.map((n) => (
                            <option key={n.id} value={n.id}>
                              {n.id}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-1.5">
                        <input
                          type="number"
                          step="0.1"
                          min="0.1"
                          value={parcel.weight_kg}
                          onChange={(e) =>
                            handleUpdateParcel(idx, {
                              weight_kg: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="w-16 px-1.5 py-1 border border-slate-200 rounded text-right text-xs"
                        />
                      </td>
                      <td className="p-1.5">
                        <select
                          value={parcel.priority}
                          onChange={(e) =>
                            handleUpdateParcel(idx, {
                              priority: parseInt(e.target.value, 10),
                            })
                          }
                          className="w-14 px-1.5 py-1 border border-slate-200 rounded bg-white text-xs"
                        >
                          {[1, 2, 3, 4, 5].map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-1.5">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          value={parcel.deadline_hours}
                          onChange={(e) =>
                            handleUpdateParcel(idx, {
                              deadline_hours: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="w-16 px-1.5 py-1 border border-slate-200 rounded text-right text-xs"
                        />
                      </td>
                      <td className="p-1.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveParcel(idx)}
                          title="Remove parcel"
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'graph' && (
          <div className="space-y-4">
            {/* Nodes Section */}
            <div>
              <h3 className="text-xs font-semibold text-slate-800 mb-2">
                Delivery Nodes ({graphJson.nodes.length})
              </h3>
              <form
                onSubmit={handleAddNode}
                className="flex gap-1.5 mb-2 p-2 rounded-lg bg-slate-50 border border-slate-200"
              >
                <input
                  type="text"
                  placeholder={nextAutoNodeId()}
                  value={newNodeId}
                  onChange={(e) => setNewNodeId(e.target.value)}
                  className="w-20 px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                />
                <input
                  type="text"
                  placeholder="Location Name"
                  value={newNodeName}
                  onChange={(e) => setNewNodeName(e.target.value)}
                  className="flex-1 px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 text-xs font-medium rounded bg-indigo-600 text-white hover:bg-indigo-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Node
                </button>
              </form>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto">
                {graphJson.nodes.map((node) => (
                  <div
                    key={node.id}
                    className="flex items-center gap-1.5 p-1.5 rounded border border-slate-200 bg-white text-xs"
                  >
                    <span
                      className={`px-1.5 py-0.5 rounded font-mono font-semibold text-[11px] ${
                        node.id === graphJson.depot
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {node.id}
                    </span>
                    <input
                      type="text"
                      value={node.name}
                      onChange={(e) =>
                        handleUpdateNodeName(node.id, e.target.value)
                      }
                      className="flex-1 min-w-0 px-1.5 py-0.5 border border-transparent hover:border-slate-200 focus:border-indigo-400 rounded text-xs outline-none"
                    />
                    {node.id !== graphJson.depot && (
                      <button
                        type="button"
                        onClick={() => handleRemoveNode(node.id)}
                        className="p-0.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Edges Section */}
            <div>
              <h3 className="text-xs font-semibold text-slate-800 mb-2">
                Undirected Road Edges ({graphJson.edges.length})
              </h3>
              <form
                onSubmit={handleAddEdge}
                className="grid grid-cols-4 gap-1.5 mb-2 p-2 rounded-lg bg-slate-50 border border-slate-200 items-center"
              >
                <select
                  value={newEdgeFrom}
                  onChange={(e) => setNewEdgeFrom(e.target.value)}
                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                >
                  {graphJson.nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.id}
                    </option>
                  ))}
                </select>
                <select
                  value={newEdgeTo}
                  onChange={(e) => setNewEdgeTo(e.target.value)}
                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                >
                  {graphJson.nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.id}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={newEdgeKm}
                  onChange={(e) => setNewEdgeKm(e.target.value)}
                  placeholder="km"
                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                />
                <button
                  type="submit"
                  className="px-2 py-1 text-xs font-medium rounded bg-indigo-600 text-white hover:bg-indigo-700 inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Edge
                </button>
              </form>

              <div className="overflow-x-auto border border-slate-200 rounded-lg max-h-60 overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="py-1.5 px-2 font-medium">From</th>
                      <th className="py-1.5 px-2 font-medium">To</th>
                      <th className="py-1.5 px-2 font-medium">Distance (km)</th>
                      <th className="py-1.5 px-2 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {graphJson.edges.map((edge, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/60">
                        <td className="p-1.5">
                          <select
                            value={edge.from}
                            onChange={(e) =>
                              handleUpdateEdge(idx, { from: e.target.value })
                            }
                            className="w-full px-1.5 py-1 border border-slate-200 rounded bg-white text-xs"
                          >
                            {graphJson.nodes.map((n) => (
                              <option key={n.id} value={n.id}>
                                {n.id}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-1.5">
                          <select
                            value={edge.to}
                            onChange={(e) =>
                              handleUpdateEdge(idx, { to: e.target.value })
                            }
                            className="w-full px-1.5 py-1 border border-slate-200 rounded bg-white text-xs"
                          >
                            {graphJson.nodes.map((n) => (
                              <option key={n.id} value={n.id}>
                                {n.id}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-1.5">
                          <input
                            type="number"
                            step="0.1"
                            min="0.1"
                            value={edge.km}
                            onChange={(e) =>
                              handleUpdateEdge(idx, {
                                km: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-20 px-1.5 py-1 border border-slate-200 rounded text-right text-xs"
                          />
                        </td>
                        <td className="p-1.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveEdge(idx)}
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'json' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload parcels.json
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => handleFileUpload(e, 'parcels')}
                  className="hidden"
                />
              </label>
              <label className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload graph.json
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => handleFileUpload(e, 'graph')}
                  className="hidden"
                />
              </label>
            </div>

            {jsonError && (
              <div className="p-2 rounded bg-red-50 border border-red-200 text-xs text-red-700">
                JSON Parse Error: {jsonError}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                parcels.json
              </label>
              <textarea
                rows={7}
                value={rawParcelsText}
                onChange={(e) => setRawParcelsText(e.target.value)}
                className="w-full p-2 text-xs font-mono border border-slate-300 rounded-lg bg-slate-50 focus:bg-white outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                graph.json
              </label>
              <textarea
                rows={7}
                value={rawGraphText}
                onChange={(e) => setRawGraphText(e.target.value)}
                className="w-full p-2 text-xs font-mono border border-slate-300 rounded-lg bg-slate-50 focus:bg-white outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="button"
              onClick={handleApplyRawJson}
              className="w-full py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
            >
              Apply JSON Inputs
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
