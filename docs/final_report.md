# Phase 5 - Final Report: Mini-Courier Planner

| Item | Detail |
|---|---|
| Course | Design & Analysis of Algorithms (ETCCDA302) |
| Programme | B.Tech CSE & Specializations |
| Faculty | Dr. Shweta Agarwal |
| Student | Agrima Mishra |
| Roll Number | 2501010207 |
| Assessment | Coding-based capstone project, 100 marks scaled to 10 |
| Submission | Zosima upload or GitHub repository link |

## 1. Objective

Build a Python prototype that turns a batch of parcels and a delivery road
network into a prioritised parcel order, an optimal single-trip packing plan,
and an ordered delivery route, using merge sort, 0/1 knapsack dynamic
programming, Dijkstra's algorithm, and the nearest-neighbour TSP
approximation. The system must also report runtimes on datasets of increasing
size and support an unseen dataset during the viva.

## 2. System overview and execution

```
main.py -> courier.models (load + validate)
        -> courier.sorting (merge sort)
        -> courier.knapsack (0/1 DP, backtracking)
        -> courier.graph (Dijkstra, nearest-neighbour tour)
        -> courier.report (trace, DP table)
        -> courier.performance (benchmark, CSV, SVG chart)
```

Commands used for the evidence below:

```bash
py main.py --demo             # sample plan, writes outputs/sample_run.txt and dp table
py main.py --performance      # writes outputs/performance_results.csv and runtime chart
py -m unittest discover -s tests -v
```

The trace in `outputs/sample_run.txt` is the authoritative console output; the
numbers below are copied from a verified run.

## 3. Sample dataset result

Sample: 12 parcels, 12 delivery points, one depot, vehicle capacity 40 kg,
total demand 73.5 kg, so some parcels must be left behind.

### 3.1 Parcel prioritisation (merge sort)

Order: earliest deadline first, then highest priority. Comparisons: 31.

| Rank | Parcel | Customer | Weight (kg) | Priority | Deadline (h) |
|---|---|---|---|---|---|
| 1 | P001 | C01 | 4.5 | 5 | 4 |
| 2 | P009 | C09 | 8.0 | 5 | 5 |
| 3 | P004 | C04 | 9.5 | 5 | 6 |
| 4 | P012 | C12 | 4.0 | 4 | 7 |
| 5 | P007 | C07 | 3.0 | 4 | 8 |
| 6 | P002 | C02 | 7.0 | 4 | 10 |
| 7 | P006 | C06 | 12.0 | 3 | 12 |
| 8 | P011 | C11 | 10.0 | 3 | 20 |
| 9 | P003 | C03 | 2.0 | 3 | 24 |
| 10 | P010 | C10 | 1.5 | 2 | 30 |
| 11 | P005 | C05 | 5.5 | 2 | 36 |
| 12 | P008 | C08 | 6.5 | 1 | 48 |

### 3.2 Packing plan (0/1 knapsack DP)

Capacity 40.0 kg, capacity unit 0.1 kg, value = priority x 10.

Selected: P001, P009, P004, P012, P007, P002, P003, P010.

| Parcel | Customer | Weight (kg) | Value |
|---|---|---|---|
| P001 | C01 | 4.5 | 50 |
| P009 | C09 | 8.0 | 50 |
| P004 | C04 | 9.5 | 50 |
| P012 | C12 | 4.0 | 40 |
| P007 | C07 | 3.0 | 40 |
| P002 | C02 | 7.0 | 40 |
| P003 | C03 | 2.0 | 30 |
| P010 | C10 | 1.5 | 20 |

Load 39.5 kg of 40.0 kg (98.8%), total value 320. The full DP table and the
backtracking path are in `outputs/dp_table_sample.txt`. A brute-force
enumeration of all 2^12 subsets returns the same optimum (320), which is also
asserted by the unit tests.

Unselected because of capacity: P006 (12 kg), P011 (10 kg), P005 (5.5 kg),
P008 (6.5 kg); their value per kg is lower than the chosen mix.

### 3.3 Route (Dijkstra + nearest neighbour)

Dijkstra distances from the depot to the selected customers:

| Customer | Distance (km) | Shortest path |
|---|---|---|
| C01 | 2.4 | D0 -> C01 |
| C02 | 3.1 | D0 -> C02 |
| C03 | 5.0 | D0 -> C03 |
| C04 | 5.3 | D0 -> C02 -> C04 |
| C07 | 8.9 | D0 -> C02 -> C06 -> C07 |
| C09 | 10.0 | D0 -> C01 -> C05 -> C09 |
| C10 | 10.0 | D0 -> C02 -> C06 -> C10 |
| C12 | 13.3 | D0 -> C02 -> C04 -> C08 -> C12 |

Nearest-neighbour tour over the 8 selected customers:

```
D0 -> C01 -> C02 -> C04 -> C03 -> C07 -> C09 -> C10 -> C12 -> D0
Total route length: 37.4 km
```

Leg lengths: 2.4, 1.8, 2.2, 2.0, 4.1, 4.8, 1.6, 5.2, 13.3 km. The last leg is
long because the nearest-neighbour heuristic commits to C12 late; Section 5
discusses this as an improvement opportunity. The tour is a heuristic, so it is
not claimed to be the optimal TSP tour.

## 4. Performance testing

Datasets are generated with a fixed seed: one customer and one parcel per
size n, a connected random road graph with a spanning tree plus extra edges,
weights 0.5-8.0 kg, priorities 1-5, deadlines 2-48 h, capacity fixed at 300 kg.
Each stage is timed with `time.perf_counter()` and the table reports the median
of 3 runs.

| n | Selected parcels | Sort (ms) | Knapsack (ms) | Dijkstra (ms) | NN route (ms) | Total (ms) |
|---|---|---|---|---|---|---|
| 50 | 50 | 0.115 | 12.831 | 0.057 | 3.121 | 16.123 |
| 100 | 82 | 0.167 | 25.196 | 0.152 | 12.921 | 38.435 |
| 200 | 103 | 0.451 | 52.741 | 0.340 | 53.136 | 106.668 |
| 400 | 134 | 1.875 | 165.710 | 1.011 | 139.147 | 307.742 |
| 800 | 182 | 5.539 | 247.700 | 2.562 | 314.731 | 570.532 |

Evidence files: `outputs/performance_results.csv` and
`outputs/runtime_chart.svg` (rendered screenshot:
`outputs/runtime_chart_screenshot.png`). Absolute times depend on the machine;
the important evidence is the growth trend.

## 5. Interpretation and optimization discussion

1. **Sorting grows very slowly.** 16x more parcels cost roughly 48x more time
   in this run (0.115 ms to 5.539 ms), consistent with O(n log n) plus timing
   noise; at these sizes it is negligible next to the other stages.
2. **Knapsack dominates absolute time.** Capacity is fixed at 300 kg, so the
   DP performs O(n * C) work: 50 -> 800 items increased time from 12.8 ms to
   247.7 ms, close to linear in n. The 400-row timing (165.7 ms) is noisier
   than the 800-row row, which is why medians and trends are reported rather
   than single readings.
3. **Dijkstra stays cheap** because the generated graph is sparse; the cost
   follows O((V + E) log V), reaching only 2.56 ms at 800 nodes.
4. **The tour is the second-largest cost** and grows faster than Dijkstra
   because nearest neighbour runs one Dijkstra per visited stop, and the
   number of selected stops grows with the instance (50 -> 182 stops). This
   matches O(k * (V + E) log V).

Suggested future optimizations (not implemented, to stay within the assignment
scope):

- coarsen the DP capacity unit (for example 0.5 kg) or reduce the capacity to
  the minimum needed; this directly reduces C and therefore O(n * C);
- move the DP inner loop to a C-backed array or vectorized code if n grows
  beyond a few thousand;
- precompute pairwise shortest distances only among selected stops instead of
  reusing a full per-stop Dijkstra where the graph is dense;
- improve tour quality and, at larger scales, speed with a 2-opt local search
  after nearest neighbour (an extension, not part of the required algorithm
  set);
- skip DP states that cannot beat an incumbent bound.

## 6. Correctness evidence

- `py -m unittest discover -s tests -v`: 11 tests pass.
- Knapsack: DP result equals brute force on the sample and on 5 random
  9-item instances; selected weight never exceeds capacity; the DP table's
  final cell equals the reported value.
- Sorting: order by deadline then priority, stable for equal keys.
- Dijkstra: distances and reconstructed path on a known small graph.
- Route: starts and ends at the depot, visits every selected customer exactly
  once, and the reported total equals the sum of leg distances.
- Input validation: missing folders and disconnected graphs are rejected with
  clear errors.

## 7. Phase evidence index

| Phase | Evidence |
|---|---|
| 1 | `docs/design.md`, `data/sample/` |
| 2 | `outputs/sample_run.txt` (Steps 1-2), `outputs/dp_table_sample.txt`, `courier/sorting.py`, `courier/knapsack.py` |
| 3 | `outputs/sample_run.txt` (Step 3), `courier/graph.py` |
| 4 | `outputs/performance_results.csv`, `outputs/runtime_chart.svg`, `outputs/runtime_chart_screenshot.png`, `tests/`, this section |
| 5 | This report, `README.md`, generated outputs |

## 8. Screenshots for submission

`outputs/runtime_chart_screenshot.png` is a rendered capture of the runtime
chart. Before uploading, also capture:

1. the terminal after `py main.py --demo` (Steps 1-4), and
2. the terminal after `py main.py --performance` (table and artifact paths).

Insert those two images next to Sections 3 and 4 respectively.

## 9. Viva preparation

Complexities:

| Stage | Time | Space |
|---|---|---|
| Merge sort | O(n log n) | O(n) |
| 0/1 knapsack | O(n * C) | O(C) values + O(n * C) bytes of decisions |
| Dijkstra | O((V + E) log V) | O(V + E) |
| Nearest-neighbour tour | O(k * (V + E) log V) | O(V + E + k) |

Likely questions and where the answers live:

- **Explain any algorithm:** Sections 3 and 5 plus the docstrings in
  `courier/knapsack.py` and `courier/graph.py`.
- **Trace with a given input:** Section 3 walks the sample from sorted list to
  selected parcels to tour.
- **Modify for a different input:** edit `data/sample/parcels.json` or run
  `py main.py --dataset <folder>`; every validation rule is listed in
  `README.md`.
- **Time and space complexity:** the table above.
- **Why one algorithm performs differently:** Section 5; knapsack depends on
  capacity, Dijkstra on graph size, the tour on the number of selected stops.
- **Run on unseen data:** `py main.py --dataset <folder>`.

## 10. Scope, limitations and originality

- Scope is exactly the four algorithm families named in the assignment; no
  extra optimisation algorithms are used in the shipped code.
- Deadlines drive prioritisation only; time-window feasibility is not enforced
  because the assignment does not ask for it.
- The nearest-neighbour tour is approximate and can be improved (Section 5).
- All code, sample data, reports, and charts in this repository were produced
  for this assignment; the tests compare the DP against an independent
  brute-force implementation to demonstrate correctness rather than relying on
  the same algorithm twice.