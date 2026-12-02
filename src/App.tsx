import React, { useMemo, useState } from 'react';
import { Truck } from 'lucide-react';
import {
  DatasetError,
  loadDatasetFromObjects,
  type RawGraphJson,
  type RawParcelsJson,
} from './courier/models';
import { runPlan, type Plan } from './courier/planner';
import { SAMPLE_PRESET } from './data/presets';
import { DynamicInputPanel } from './components/DynamicInputPanel';
import { PlanResultsPanel } from './components/PlanResultsPanel';

export const App: React.FC = () => {
  const [parcelsJson, setParcelsJson] = useState<RawParcelsJson>(
    SAMPLE_PRESET.parcels
  );
  const [graphJson, setGraphJson] = useState<RawGraphJson>(SAMPLE_PRESET.graph);
  const [sourceLabel, setSourceLabel] = useState<string>('data/sample');

  const [lastValidPlan, setLastValidPlan] = useState<Plan>(() => {
    const dataset = loadDatasetFromObjects(
      SAMPLE_PRESET.parcels,
      SAMPLE_PRESET.graph,
      'data/sample'
    );
    return runPlan(dataset, true);
  });

  const { plan, error } = useMemo(() => {
    try {
      const dataset = loadDatasetFromObjects(parcelsJson, graphJson, sourceLabel);
      const computed = runPlan(dataset, true);
      return { plan: computed, error: null as string | null };
    } catch (err) {
      const message =
        err instanceof DatasetError
          ? err.message
          : err instanceof Error
          ? err.message
          : 'Invalid dataset configuration';
      return { plan: null as Plan | null, error: message };
    }
  }, [parcelsJson, graphJson, sourceLabel]);

  // Update lastValidPlan whenever computation succeeds
  React.useEffect(() => {
    if (plan) {
      setLastValidPlan(plan);
    }
  }, [plan]);

  const handleLoadBoth = (
    nextParcels: RawParcelsJson,
    nextGraph: RawGraphJson,
    label: string
  ) => {
    setParcelsJson(nextParcels);
    setGraphJson(nextGraph);
    setSourceLabel(label);
  };

  return (
    <div className="min-h-screen bg-slate-100/80 text-slate-900 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 leading-tight">
                Mini-Courier Planner
              </h1>
              <p className="text-xs text-slate-500">
                Dynamic DAA Workbench — Merge Sort • 0/1 Knapsack DP • Dijkstra • Nearest-Neighbour TSP
              </p>
            </div>
          </div>

          <div className="text-xs text-slate-500 font-mono bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200">
            Active: {sourceLabel}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 flex-1">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left: Dynamic Input Panel */}
          <div className="xl:col-span-5">
            <DynamicInputPanel
              parcelsJson={parcelsJson}
              graphJson={graphJson}
              validationError={error}
              onChangeParcels={setParcelsJson}
              onChangeGraph={setGraphJson}
              onLoadBoth={handleLoadBoth}
            />
          </div>

          {/* Right: Live Algorithmic Results */}
          <div className="xl:col-span-7">
            <PlanResultsPanel plan={plan ?? lastValidPlan} />
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;
