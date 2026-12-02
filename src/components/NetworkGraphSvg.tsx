import React, { useMemo } from 'react';
import type { Plan } from '../courier/planner';

interface NetworkGraphSvgProps {
  plan: Plan;
  highlightedLegIndex: number | null;
}

interface Point {
  x: number;
  y: number;
}

export const NetworkGraphSvg: React.FC<NetworkGraphSvgProps> = ({
  plan,
  highlightedLegIndex,
}) => {
  const { dataset, route, selected_customers } = plan;
  const nodeIds = useMemo(
    () => Object.keys(dataset.node_names).sort((a, b) => (a === dataset.depot_id ? -1 : b === dataset.depot_id ? 1 : a.localeCompare(b))),
    [dataset.node_names, dataset.depot_id]
  );

  // Deterministic force-directed + radial layout so any dynamic graph looks clean
  const positions = useMemo(() => {
    const width = 760;
    const height = 430;
    const cx = width / 2;
    const cy = height / 2;

    const coords: Record<string, Point> = {};
    const customers = nodeIds.filter((id) => id !== dataset.depot_id);
    coords[dataset.depot_id] = { x: cx, y: cy };

    const rx = 260;
    const ry = 155;
    customers.forEach((id, idx) => {
      const angle = (2 * Math.PI * idx) / Math.max(1, customers.length) - Math.PI / 2;
      // Alternate rings slightly for larger graphs
      const ringScale = customers.length > 10 && idx % 2 === 1 ? 0.68 : 1.0;
      coords[id] = {
        x: cx + rx * ringScale * Math.cos(angle),
        y: cy + ry * ringScale * Math.sin(angle),
      };
    });

    // Run lightweight Fruchterman-Reingold relaxation on non-depot nodes
    const iterations = 60;
    const k = Math.sqrt((width * height) / Math.max(2, nodeIds.length)) * 0.72;
    for (let iter = 0; iter < iterations; iter++) {
      const disp: Record<string, Point> = {};
      for (const id of nodeIds) disp[id] = { x: 0, y: 0 };

      // Repulsion between all pairs
      for (let i = 0; i < nodeIds.length; i++) {
        for (let j = i + 1; j < nodeIds.length; j++) {
          const u = nodeIds[i];
          const v = nodeIds[j];
          const dx = coords[u].x - coords[v].x;
          const dy = coords[u].y - coords[v].y;
          const dist = Math.max(12, Math.hypot(dx, dy));
          const force = (k * k) / dist;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          disp[u].x += fx;
          disp[u].y += fy;
          disp[v].x -= fx;
          disp[v].y -= fy;
        }
      }

      // Attraction along edges
      for (const edge of dataset.edges) {
        const dx = coords[edge.from].x - coords[edge.to].x;
        const dy = coords[edge.from].y - coords[edge.to].y;
        const dist = Math.max(12, Math.hypot(dx, dy));
        const force = (dist * dist) / k;
        const fx = (dx / dist) * force * 0.35;
        const fy = (dy / dist) * force * 0.35;
        disp[edge.from].x -= fx;
        disp[edge.from].y -= fy;
        disp[edge.to].x += fx;
        disp[edge.to].y += fy;
      }

      const temp = 18 * (1 - iter / iterations);
      for (const id of customers) {
        const d = Math.hypot(disp[id].x, disp[id].y);
        if (d > 0) {
          coords[id].x += (disp[id].x / d) * Math.min(d, temp);
          coords[id].y += (disp[id].y / d) * Math.min(d, temp);
        }
        coords[id].x = Math.max(52, Math.min(width - 52, coords[id].x));
        coords[id].y = Math.max(42, Math.min(height - 42, coords[id].y));
      }
    }

    return coords;
  }, [nodeIds, dataset.depot_id, dataset.edges]);

  const selectedSet = useMemo(() => new Set(selected_customers), [selected_customers]);

  // Build set of road segments traversed in route (or highlighted leg)
  const routeEdgeSegments = useMemo(() => {
    const map = new Map<string, number[]>();
    route.legs.forEach((leg, legIdx) => {
      for (let i = 0; i < leg.path.length - 1; i++) {
        const a = leg.path[i];
        const b = leg.path[i + 1];
        const key = a < b ? `${a}|${b}` : `${b}|${a}`;
        const list = map.get(key) ?? [];
        list.push(legIdx + 1);
        map.set(key, list);
      }
    });
    return map;
  }, [route.legs]);

  const highlightedSegments = useMemo(() => {
    const set = new Set<string>();
    if (highlightedLegIndex !== null && route.legs[highlightedLegIndex]) {
      const path = route.legs[highlightedLegIndex].path;
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i];
        const b = path[i + 1];
        set.add(a < b ? `${a}|${b}` : `${b}|${a}`);
      }
    }
    return set;
  }, [highlightedLegIndex, route.legs]);

  const visitOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    route.stop_order.slice(1, -1).forEach((id, idx) => {
      map.set(id, idx + 1);
    });
    return map;
  }, [route.stop_order]);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 px-1">
        <span className="text-xs font-semibold text-slate-800">
          Road Network & Nearest-Neighbour Delivery Tour
        </span>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
            Depot ({dataset.depot_id})
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 inline-block" />
            Selected Stop
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-300 inline-block" />
            Skipped Node
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-4 h-0.5 bg-indigo-600 inline-block" />
            Active Route
          </span>
        </div>
      </div>

      <svg
        viewBox="0 0 760 430"
        className="w-full h-auto rounded-lg bg-slate-50/60 border border-slate-100"
      >
        {/* Base Road Edges */}
        {dataset.edges.map((edge, idx) => {
          const p1 = positions[edge.from];
          const p2 = positions[edge.to];
          if (!p1 || !p2) return null;
          const key =
            edge.from < edge.to
              ? `${edge.from}|${edge.to}`
              : `${edge.to}|${edge.from}`;
          const isOnTour = routeEdgeSegments.has(key);
          const isHighlighted = highlightedSegments.has(key);
          const mx = (p1.x + p2.x) / 2;
          const my = (p1.y + p2.y) / 2;

          return (
            <g key={`${key}-${idx}`}>
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={
                  isHighlighted
                    ? '#ea580c'
                    : isOnTour
                    ? '#4f46e5'
                    : '#cbd5e1'
                }
                strokeWidth={isHighlighted ? 4 : isOnTour ? 2.6 : 1.3}
                strokeOpacity={
                  highlightedLegIndex !== null && !isHighlighted ? 0.35 : 0.95
                }
              />
              <rect
                x={mx - 13}
                y={my - 8}
                width={26}
                height={15}
                rx={3}
                fill="#ffffff"
                fillOpacity={0.85}
              />
              <text
                x={mx}
                y={my + 3}
                textAnchor="middle"
                fontSize={10}
                fill={isHighlighted ? '#c2410c' : isOnTour ? '#3730a3' : '#64748b'}
                fontWeight={isOnTour || isHighlighted ? 600 : 400}
              >
                {edge.km.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Nodes */}
        {nodeIds.map((id) => {
          const pos = positions[id];
          if (!pos) return null;
          const isDepot = id === dataset.depot_id;
          const isSelected = selectedSet.has(id);
          const visitNum = visitOrderMap.get(id);
          const name = dataset.node_names[id] ?? id;

          return (
            <g key={id}>
              <circle
                cx={pos.x}
                cy={pos.y}
                r={isDepot ? 19 : isSelected ? 16 : 13}
                fill={
                  isDepot ? '#f59e0b' : isSelected ? '#4f46e5' : '#e2e8f0'
                }
                stroke="#ffffff"
                strokeWidth={2.5}
              />
              <text
                x={pos.x}
                y={pos.y + 4}
                textAnchor="middle"
                fontSize={11}
                fontWeight={700}
                fill={isDepot || isSelected ? '#ffffff' : '#475569'}
              >
                {id}
              </text>
              {visitNum !== undefined && (
                <g transform={`translate(${pos.x + 12}, ${pos.y - 12})`}>
                  <circle r={8} fill="#0f172a" stroke="#ffffff" strokeWidth={1.5} />
                  <text
                    y={3}
                    textAnchor="middle"
                    fontSize={9}
                    fontWeight={700}
                    fill="#ffffff"
                  >
                    {visitNum}
                  </text>
                </g>
              )}
              <text
                x={pos.x}
                y={pos.y + (isDepot ? 31 : 27)}
                textAnchor="middle"
                fontSize={10}
                fontWeight={500}
                fill="#334155"
              >
                {name.length > 16 ? name.slice(0, 15) + '…' : name}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
