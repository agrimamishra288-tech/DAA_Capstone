# Phase 1 - Courier Problem Design and Planning

Mini-Courier Planner, Design & Analysis of Algorithms (ETCCDA302) capstone.
This document is the design evidence for Phase 1: problem definition, data
design, algorithm selection, and how the four algorithmic stages fit together.

## 1. Problem statement

A courier depot starts each day with a batch of parcels to deliver to customers
at known points in a city road network. The vehicle can carry a limited weight
on a single trip, so the courier must decide which parcels to take, in what
order to process them, and which roads to use.

Given:

- a set of parcels, each with a destination, weight, priority, and deadline;
- a weighted, undirected road graph whose nodes are the depot and the
  customers and whose edge weights are distances in kilometres;
- the vehicle capacity in kilograms;

produce:

1. a parcel priority order;
2. a packing plan: the subset of parcels shipped on this trip that maximises
   total delivery value without exceeding capacity;
3. a delivery tour that starts at the depot, visits every customer of the
   selected parcels once, and returns to the depot, together with its length;
4. runtime evidence for each stage on datasets of increasing size.

The problem deliberately combines four classical topics from the first four
lab assessments: sorting, dynamic programming, graph shortest paths, and an
approximation algorithm for an NP-hard routing problem.

## 2. Parcel attributes and data design

| Field | Type | Meaning | Validation |
|---|---|---|---|
| `parcel_id` | string | Unique parcel identifier | Must be unique |
| `customer` | string | Destination node id | Must exist in the graph |
| `weight_kg` | float | Parcel weight | Greater than zero |
| `priority` | integer | Business priority 1 (low) to 5 (high) | Must be in 1..5 |
| `deadline_hours` | float | Hours from dispatch | Non-negative |

Trip-level data:

| Field | Type | Meaning |
|---|---|---|
| `vehicle_capacity_kg` | float | Maximum load for the single trip |

Graph data:

| Field | Type | Meaning |
|---|---|---|
| `depot` | string | Node id where the vehicle starts and ends |
| `nodes` | list of `{id, name}` | Depot and delivery points |
| `edges` | list of `{from, to, km}` | Undirected road segments with positive length |

Loading (`courier/models.py`) rejects duplicate parcel ids, out-of-range
priorities, non-positive weights or distances, unknown customer nodes, an
unknown depot, a non-positive capacity, and disconnected graphs. The
connectivity check is a BFS from the depot, because Dijkstra and the delivery
tour require every node to be reachable.

## 3. Algorithm selection and justification

| Stage | Algorithm | Why this one |
|---|---|---|
| Prioritise parcels | Merge sort on `(deadline_hours, -priority)` | O(n log n) worst case, stable, predictable; equal deadlines keep priority order. In-place quicksort risks O(n^2) on adversarial data and is not stable. |
| Pack one trip | 0/1 knapsack with dynamic programming | The PDF requires DP and an optimal set. Greedy by value/weight is fast but can miss the optimum; the DP recurrence `dp[i][c] = max(dp[i-1][c], dp[i-1][c-w_i]+v_i)` is exact. Weight is scaled to 0.1 kg units so fractional weights stay exact. |
| Shortest paths | Dijkstra with a binary heap | Road distances are non-negative, so Dijkstra is exact and faster than Bellman-Ford: O((V+E) log V) versus O(VE). |
| Delivery tour | Nearest-neighbour TSP | The assignment specifies this approximation. Exact TSP is factorial; nearest neighbour runs in polynomial time and gives a short, easily explained route. Distances between stops come from Dijkstra, not straight-line guesses. |

Value model: `value = priority x 10`, `weight = parcel weight`. This keeps the
knapsack value directly tied to the priority used for sorting, and is stated in
the report and console output so the viva can challenge it.

## 4. How the stages work together

```
 parcels.json / graph.json
            |
            v
 [validate + load]  (unique ids, ranges, connectivity BFS)
            |
            v
 [Stage 1] Merge sort by deadline, then priority
            |
            v
 [Stage 2] 0/1 knapsack DP over sorted parcels
            |        capacity = vehicle_capacity_kg
            |        value    = priority x 10
            v
 selected parcels  ->  selected customer set
            |                    |
            |                    v
            |          [Stage 3a] Dijkstra from depot and from each stop
            |                    |
            |                    v
            |          [Stage 3b] Nearest-neighbour tour over selected stops
            v                    |
 packing plan                 route + total km
            \                    /
             v                  v
        report, DP table, per-step timings
                     |
                     v
        [Stage 4] benchmark on sizes 50..800
                     |
                     v
        CSV + runtime chart + tests
```

Data flow summary: the sort produces the order in which parcels are considered
for dispatch; the DP chooses the feasible subset; the selected parcels define
the stops; Dijkstra supplies exact road distances; nearest neighbour turns
those distances into the visiting order; the report combines all evidence.

## 5. Sample dataset

`data/sample/` models a Gurugram depot (D0) and 12 delivery points (C01-C12)
connected by 24 road segments between 1.6 km and 6.2 km. There are 12 parcels
weighing 1.5-12.0 kg with priorities 1-5 and deadlines 4-48 h, and a 40 kg
vehicle. Because total demand (73.5 kg) exceeds capacity, the knapsack stage
must reject parcels, which makes the optimisation visible in the demo.

The same format supports unseen data; nothing in the code is specific to the
sample.

## 6. Complexity summary

| Stage | Time | Space |
|---|---|---|
| Validation (BFS) | O(V + E) | O(V) |
| Merge sort | O(n log n) | O(n) |
| 0/1 knapsack | O(n * C), C = capacity in 0.1 kg units | O(C) values + O(n * C) bytes of decisions; full table O(n * C) |
| Dijkstra | O((V + E) log V) | O(V + E) |
| Nearest-neighbour tour | O(k * (V + E) log V), k = selected stops | O(V + E + k) |

## 7. Phase 1 evidence checklist

- Problem definition: Section 1.
- Parcel attributes and data design: Section 2 and `data/sample/`.
- Algorithm selection and suitability: Section 3.
- Integration of sorting, knapsack, shortest path, and routing: Section 4.
- Route-planning logic: `courier/graph.py` and Step 3 of `outputs/sample_run.txt`.
- Complexity-aware design: Section 6 and `courier/report.py` timing output.