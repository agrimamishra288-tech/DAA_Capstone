import React, { useMemo, useState } from 'react';
import {
  Route,
  ArrowUpDown,
  Grid3X3,
  BarChart3,
  FileText,
  Download,
  Copy,
  Check,
  Play,
} from 'lucide-react';
import type { Plan } from '../courier/planner';
import { parcelValue } from '../courier/knapsack';
import { reconstructPath } from '../courier/graph';
import { getCustomerIds } from '../courier/models';
import { formatDpTableReport, formatPlanReport } from '../courier/report';
import {
  BENCH_CAPACITY_KG,
  DEFAULT_SIZES,
  benchmarkToCsv,
  renderBenchmarkSvg,
  runBenchmark,
  type BenchmarkRow,
} from '../courier/performance';
import { NetworkGraphSvg } from './NetworkGraphSvg';

interface PlanResultsPanelProps {
  plan: Plan;
}

type ResultTab =
  | 'overview'
  | 'sorting'
  | 'knapsack'
  | 'routing'
  | 'benchmark'
  | 'report';

function downloadTextFile(filename: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const PlanResultsPanel: React.FC<PlanResultsPanelProps> = ({ plan }) => {
  const [activeTab, setActiveTab] = useState<ResultTab>('overview');
  const [highlightedLeg, setHighlightedLeg] = useState<number | null>(null);
  const [copiedReport, setCopiedReport] = useState(false);

  // Benchmark state
  const [sizesInput, setSizesInput] = useState(DEFAULT_SIZES.join(', '));
  const [benchCapacity, setBenchCapacity] = useState(BENCH_CAPACITY_KG);
  const [benchRows, setBenchRows] = useState<BenchmarkRow[] | null>(null);
  const [benchError, setBenchError] = useState<string | null>(null);

  const selectedIdSet = useMemo(
    () => new Set(plan.knapsack.selected.map((p) => p.parcel_id)),
    [plan.knapsack.selected]
  );

  const utilization =
    (100 * plan.knapsack.selected_weight_kg) / plan.knapsack.capacity_kg;

  const planReportText = useMemo(() => formatPlanReport(plan), [plan]);
  const dpTableText = useMemo(() => formatDpTableReport(plan), [plan]);

  const handleRunBenchmark = () => {
    const parsed = Array.from(
      new Set(
        sizesInput
          .split(',')
          .map((s) => parseInt(s.trim(), 10))
          .filter((n) => !Number.isNaN(n))
      )
    ).sort((a, b) => a - b);

    if (parsed.length < 2 || parsed[0] < 10) {
      setBenchError('Provide at least two sizes, each 10 or larger (e.g. 50, 100, 200, 400, 800).');
      return;
    }
    if (parsed[parsed.length - 1] > 2000) {
      setBenchError('Maximum benchmark size in browser is 2000 for responsive execution.');
      return;
    }
    setBenchError(null);
    const rows = runBenchmark(parsed, 7, 3, benchCapacity);
    setBenchRows(rows);
  };

  const benchmarkSvg = useMemo(
    () => (benchRows ? renderBenchmarkSvg(benchRows) : ''),
    [benchRows]
  );

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(planReportText);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 1800);
    } catch {
      // Clipboard blocked in some iframes; fallback ignored
    }
  };

  return (
    <div className="space-y-4">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Packed Parcels</div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">
            {plan.knapsack.selected.length}{' '}
            <span className="text-sm font-normal text-slate-500">
              / {plan.dataset.parcels.length}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {plan.selected_customers.length} delivery stops
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Vehicle Load</div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">
            {plan.knapsack.selected_weight_kg.toFixed(1)}{' '}
            <span className="text-sm font-normal text-slate-500">
              / {plan.knapsack.capacity_kg.toFixed(1)} kg
            </span>
          </div>
          <div className="text-[11px] text-emerald-700 font-medium mt-0.5">
            {utilization.toFixed(1)}% capacity utilized
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Optimal Value</div>
          <div className="text-xl font-bold text-indigo-700 mt-0.5">
            {plan.knapsack.selected_value}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            0/1 Knapsack DP (0.1 kg unit)
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Total Route</div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">
            {plan.route.total_km.toFixed(1)}{' '}
            <span className="text-sm font-normal text-slate-500">km</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Total pipeline: {plan.timings_ms.total.toFixed(2)} ms
          </div>
        </div>
      </div>

      {/* Main Results Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Tabs */}
        <div className="flex flex-wrap border-b border-slate-200 bg-slate-50 px-3 pt-2 gap-1">
          {[
            { id: 'overview', label: 'Route & Map', icon: Route },
            { id: 'sorting', label: '1. Merge Sort', icon: ArrowUpDown },
            { id: 'knapsack', label: '2. Knapsack DP', icon: Grid3X3 },
            { id: 'routing', label: '3. Dijkstra & Tour', icon: Route },
            { id: 'benchmark', label: '4. Benchmark', icon: BarChart3 },
            { id: 'report', label: 'Evidence Trace', icon: FileText },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as ResultTab)}
                className={`px-3 py-2 text-xs font-medium rounded-t-md inline-flex items-center gap-1.5 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white text-indigo-700 border border-b-white border-slate-200 -mb-px'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="p-4">
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <NetworkGraphSvg
                plan={plan}
                highlightedLegIndex={highlightedLeg}
              />

              {/* Tour Sequence Bar */}
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-slate-800">
                    Delivery Tour Sequence ({plan.selected_customers.length} stops,{' '}
                    {plan.route.total_km.toFixed(1)} km)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Hover a leg below to highlight its Dijkstra shortest path on the map
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
                  {plan.route.stop_order.map((stop, idx) => (
                    <React.Fragment key={`${stop}-${idx}`}>
                      <span
                        className={`px-2 py-0.5 rounded font-semibold ${
                          stop === plan.dataset.depot_id
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-indigo-100 text-indigo-900'
                        }`}
                      >
                        {stop}
                      </span>
                      {idx < plan.route.stop_order.length - 1 && (
                        <span className="text-slate-400">→</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              {/* Leg detail cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {plan.route.legs.map((leg, idx) => (
                  <div
                    key={`${leg.start}-${leg.end}-${idx}`}
                    onMouseEnter={() => setHighlightedLeg(idx)}
                    onMouseLeave={() => setHighlightedLeg(null)}
                    className={`p-2.5 rounded-lg border text-xs transition-colors cursor-default ${
                      highlightedLeg === idx
                        ? 'border-orange-400 bg-orange-50'
                        : 'border-slate-200 bg-white hover:border-indigo-300'
                    }`}
                  >
                    <div className="flex items-center justify-between font-semibold text-slate-900">
                      <span>
                        {idx + 1}. {leg.start} → {leg.end}
                      </span>
                      <span className="text-indigo-700">
                        {leg.distance_km.toFixed(1)} km
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono mt-1">
                      via {leg.path.join(' → ')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'sorting' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span>
                  <strong>Key:</strong> deadline ascending, then priority descending (stable top-down Merge Sort, O(n log n))
                </span>
                <span>
                  <strong>Comparisons:</strong> {plan.sort_result.comparisons} |{' '}
                  <strong>Time:</strong> {plan.timings_ms['merge sort'].toFixed(3)} ms
                </span>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Rank</th>
                      <th className="py-2 px-3">Parcel</th>
                      <th className="py-2 px-3">Customer</th>
                      <th className="py-2 px-3 text-right">Weight (kg)</th>
                      <th className="py-2 px-3 text-right">Priority</th>
                      <th className="py-2 px-3 text-right">Deadline</th>
                      <th className="py-2 px-3 text-center">Packed?</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {plan.sort_result.ordered.map((parcel, idx) => {
                      const packed = selectedIdSet.has(parcel.parcel_id);
                      return (
                        <tr key={parcel.parcel_id} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono text-slate-500">
                            #{idx + 1}
                          </td>
                          <td className="py-2 px-3 font-mono font-semibold text-slate-900">
                            {parcel.parcel_id}
                          </td>
                          <td className="py-2 px-3">
                            {parcel.customer_id}{' '}
                            <span className="text-slate-400">
                              ({plan.dataset.node_names[parcel.customer_id]})
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right font-mono">
                            {parcel.weight_kg.toFixed(1)}
                          </td>
                          <td className="py-2 px-3 text-right font-semibold">
                            {parcel.priority}
                          </td>
                          <td className="py-2 px-3 text-right font-mono">
                            {parcel.deadline_hours.toFixed(1)} h
                          </td>
                          <td className="py-2 px-3 text-center">
                            {packed ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-medium text-[11px]">
                                Selected
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 text-[11px]">
                                Deferred
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'knapsack' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span>
                  <strong>Value Rule:</strong> priority × 10 |{' '}
                  <strong>Capacity Unit:</strong> 0.1 kg ({plan.knapsack.capacity_units} units)
                </span>
                <span>
                  <strong>Time:</strong> {plan.timings_ms['knapsack DP'].toFixed(3)} ms
                </span>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Selected Parcel</th>
                      <th className="py-2 px-3">Customer</th>
                      <th className="py-2 px-3 text-right">Weight (kg)</th>
                      <th className="py-2 px-3 text-right">Priority</th>
                      <th className="py-2 px-3 text-right">Deadline</th>
                      <th className="py-2 px-3 text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {plan.knapsack.selected.map((parcel) => (
                      <tr key={parcel.parcel_id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono font-semibold text-indigo-700">
                          {parcel.parcel_id}
                        </td>
                        <td className="py-2 px-3">{parcel.customer_id}</td>
                        <td className="py-2 px-3 text-right font-mono">
                          {parcel.weight_kg.toFixed(1)}
                        </td>
                        <td className="py-2 px-3 text-right">{parcel.priority}</td>
                        <td className="py-2 px-3 text-right font-mono">
                          {parcel.deadline_hours.toFixed(1)} h
                        </td>
                        <td className="py-2 px-3 text-right font-semibold text-slate-900">
                          {parcelValue(parcel)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-50 border-t border-slate-200 font-semibold">
                    <tr>
                      <td colSpan={2} className="py-2 px-3">
                        Total ({plan.knapsack.selected.length} parcels)
                      </td>
                      <td className="py-2 px-3 text-right font-mono">
                        {plan.knapsack.selected_weight_kg.toFixed(1)} /{' '}
                        {plan.knapsack.capacity_kg.toFixed(1)} kg
                      </td>
                      <td colSpan={2}></td>
                      <td className="py-2 px-3 text-right text-indigo-700">
                        {plan.knapsack.selected_value}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* DP Table Preview */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border-b border-slate-200">
                  <span className="text-xs font-semibold text-slate-800">
                    0/1 Knapsack DP Table ({plan.sort_result.ordered.length + 1} rows ×{' '}
                    {plan.knapsack.capacity_units + 1} cols)
                  </span>
                  <button
                    type="button"
                    onClick={() => downloadTextFile('dp_table.txt', dpTableText)}
                    className="px-2 py-1 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    dp_table.txt
                  </button>
                </div>

                {plan.knapsack.dp_table ? (
                  <div className="overflow-x-auto max-h-80">
                    <table className="text-[11px] font-mono border-collapse">
                      <thead className="bg-slate-100 sticky top-0">
                        <tr>
                          <th className="py-1.5 px-2 text-left border-b border-r border-slate-200 bg-slate-100 sticky left-0">
                            Item (0.1 kg unit)
                          </th>
                          {plan.knapsack.dp_table[0].map((_, c) => (
                            <th
                              key={c}
                              className="py-1.5 px-1.5 text-right border-b border-slate-200 min-w-[34px]"
                            >
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="bg-white">
                          <td className="py-1 px-2 border-b border-r border-slate-200 bg-slate-50 sticky left-0 whitespace-nowrap">
                            (no items)
                          </td>
                          {plan.knapsack.dp_table[0].map((v, c) => (
                            <td
                              key={c}
                              className="py-1 px-1.5 text-right border-b border-slate-100 text-slate-400"
                            >
                              {v}
                            </td>
                          ))}
                        </tr>
                        {plan.sort_result.ordered.map((parcel, idx) => {
                          const row = plan.knapsack.dp_table![idx + 1];
                          const isSelected = selectedIdSet.has(parcel.parcel_id);
                          return (
                            <tr
                              key={parcel.parcel_id}
                              className={isSelected ? 'bg-indigo-50/40' : 'bg-white'}
                            >
                              <td className="py-1 px-2 border-b border-r border-slate-200 bg-slate-50 sticky left-0 whitespace-nowrap font-medium text-slate-800">
                                {parcel.parcel_id} (w={parcel.weight_kg}, v=
                                {parcelValue(parcel)})
                              </td>
                              {row.map((val, c) => (
                                <td
                                  key={c}
                                  className={`py-1 px-1.5 text-right border-b border-slate-100 ${
                                    idx === plan.sort_result.ordered.length - 1 &&
                                    c === row.length - 1
                                      ? 'bg-indigo-600 text-white font-bold'
                                      : 'text-slate-700'
                                  }`}
                                >
                                  {val}
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-4 text-xs text-slate-500">
                    Full DP table preview is omitted for large instances (capacity units &gt; 1500 or items &gt; 300). The optimal packing plan above is still computed using the O(C) rolling DP array.
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'routing' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span>
                  <strong>Depot Dijkstra:</strong> {plan.timings_ms.dijkstra.toFixed(3)} ms
                </span>
                <span>
                  <strong>Nearest-Neighbour Route (incl. per-stop Dijkstra):</strong>{' '}
                  {plan.timings_ms['nn route'].toFixed(3)} ms
                </span>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-800 mb-2">
                  Dijkstra Shortest Paths from Depot ({plan.dataset.depot_id})
                </h3>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3">Node</th>
                        <th className="py-2 px-3">Name</th>
                        <th className="py-2 px-3 text-right">Distance</th>
                        <th className="py-2 px-3">Shortest Path</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {getCustomerIds(plan.dataset).map((node) => {
                        const dist = plan.depot_distances[node];
                        const path =
                          dist !== undefined
                            ? reconstructPath(
                                plan.depot_previous,
                                plan.dataset.depot_id,
                                node
                              ).join(' → ')
                            : 'unreachable';
                        return (
                          <tr key={node} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-mono font-semibold">
                              {node}
                            </td>
                            <td className="py-2 px-3">
                              {plan.dataset.node_names[node]}
                            </td>
                            <td className="py-2 px-3 text-right font-mono">
                              {dist !== undefined ? `${dist.toFixed(1)} km` : '—'}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-600">
                              {path}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'benchmark' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Dataset Sizes (comma-separated n)
                  </label>
                  <input
                    type="text"
                    value={sizesInput}
                    onChange={(e) => setSizesInput(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  />
                </div>
                <div className="w-32">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Capacity (kg)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={1000}
                    value={benchCapacity}
                    onChange={(e) => setBenchCapacity(Number(e.target.value) || 300)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleRunBenchmark}
                  className="px-4 py-1.5 rounded-md bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 inline-flex items-center gap-1.5 cursor-pointer h-[30px]"
                >
                  <Play className="w-3.5 h-3.5" />
                  Run Benchmark
                </button>
              </div>

              {benchError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {benchError}
                </div>
              )}

              {!benchRows ? (
                <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg">
                  Click <strong>Run Benchmark</strong> to time Merge Sort, 0/1 Knapsack DP, Dijkstra, and Nearest-Neighbour TSP across increasing input sizes (median of 3 runs).
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          'performance_results.csv',
                          benchmarkToCsv(benchRows),
                          'text/csv'
                        )
                      }
                      className="px-2.5 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download CSV
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          'runtime_chart.svg',
                          benchmarkSvg,
                          'image/svg+xml'
                        )
                      }
                      className="px-2.5 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download SVG Chart
                    </button>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-xs text-right">
                      <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="py-2 px-3 text-left">Size (n)</th>
                          <th className="py-2 px-3">Selected</th>
                          <th className="py-2 px-3">Merge Sort</th>
                          <th className="py-2 px-3">Knapsack DP</th>
                          <th className="py-2 px-3">Dijkstra</th>
                          <th className="py-2 px-3">NN Route</th>
                          <th className="py-2 px-3">Total</th>
                          <th className="py-2 px-3">Route km</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {benchRows.map((row) => (
                          <tr key={row.size} className="hover:bg-slate-50">
                            <td className="py-2 px-3 text-left font-semibold">
                              {row.size}
                            </td>
                            <td className="py-2 px-3">{row.selected_parcels}</td>
                            <td className="py-2 px-3">{row.sort_ms.toFixed(3)} ms</td>
                            <td className="py-2 px-3">{row.knapsack_ms.toFixed(3)} ms</td>
                            <td className="py-2 px-3">{row.dijkstra_ms.toFixed(3)} ms</td>
                            <td className="py-2 px-3">{row.route_ms.toFixed(3)} ms</td>
                            <td className="py-2 px-3 font-semibold">
                              {row.total_ms.toFixed(3)} ms
                            </td>
                            <td className="py-2 px-3">{row.route_km.toFixed(1)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div
                    className="border border-slate-200 rounded-lg overflow-hidden bg-white p-2"
                    dangerouslySetInnerHTML={{ __html: benchmarkSvg }}
                  />
                </div>
              )}
            </div>
          )}

          {activeTab === 'report' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600">
                  Capstone Execution Trace (equivalent to outputs/sample_run.txt)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyReport}
                    className="px-2.5 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedReport ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadTextFile('plan_run.txt', planReportText)}
                    className="px-2.5 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download .txt
                  </button>
                </div>
              </div>
              <pre className="p-4 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
                {planReportText}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
