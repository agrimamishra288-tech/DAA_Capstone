# Mini-Courier Planner

Capstone Assignment for **Design & Analysis of Algorithms (ETCCDA302)**,
B.Tech CSE & Specializations, K.R. Mangalam University, Gurugram.
Faculty: Dr. Shweta Agarwal. Formative assessment: coding-based project
(CO1-CO4, L5 Create/Evaluate). Maximum marks: 100 (scaled to 10).

The project is a Python prototype that, given a list of parcels and delivery
points, produces:

1. a prioritised parcel list,
2. an optimised packing plan for one delivery trip, and
3. an ordered delivery route with its total length,

using exactly the algorithm families named in the assignment: **sorting**,
**dynamic programming (0/1 knapsack)**, **graph shortest paths (Dijkstra)**,
and an **approximation for the travelling salesman problem (nearest
neighbour)**. It also records runtimes on datasets of increasing size and
renders a runtime chart.

No third-party packages are required (Python 3.10 or newer).

## Quick start

```bash
py main.py                      # interactive demonstration menu
py main.py --demo               # run data/sample and write evidence files
py main.py --dataset my_data    # run your own dataset folder
py main.py --performance        # benchmark 50..800 and draw the chart
py -m unittest discover -s tests -v
```

Outputs are written to `outputs/`:

| File | Contents |
|---|---|
| `outputs/sample_run.txt` | Full sample trace: sorted parcels, packing plan, Dijkstra paths, route, timings |
| `outputs/dp_table_sample.txt` | Complete DP table for the sample plus the backtracked selection |
| `outputs/performance_results.csv` | Median runtime of each step for every input size |
| `outputs/runtime_chart.svg` | Runtime chart (opens in any browser; log-scale y axis) |
| `outputs/runtime_chart_screenshot.png` | Screenshot of the rendered chart |

## How the phases map to the PDF

| Phase | Requirement | Where it is implemented / evidenced |
|---|---|---|
| 1 - Design & Planning | Define parcel attributes, delivery points, graph format, algorithm choices | `docs/design.md`, `data/sample/` |
| 2 - Prioritisation & Box Filling | Sort parcels, 0/1 knapsack DP for one trip | `courier/sorting.py`, `courier/knapsack.py`, Steps 1-2 of `outputs/sample_run.txt`, `outputs/dp_table_sample.txt` |
| 3 - Route Maker & Graph Processing | Customer graph, Dijkstra, nearest-neighbour TSP route | `courier/graph.py`, Step 3 of `outputs/sample_run.txt` |
| 4 - Performance Testing & Optimization | Runtime of major steps on small/large data, correctness, chart, optimization notes | `courier/performance.py`, `outputs/performance_results.csv`, `outputs/runtime_chart.svg`, `docs/final_report.md` |
| 5 - Final Report & Demonstration | Working system, explanation, documentation, originality | `docs/final_report.md`, `README.md`, `outputs/`, `tests/` |

## Project structure

```
main.py                      CLI entry point (menu, --demo, --dataset, --performance)
courier/
  models.py                  Parcel/Dataset, JSON loading and validation
  sorting.py                 Merge sort by deadline, then priority
  knapsack.py                0/1 knapsack DP with selection backtracking and table capture
  graph.py                   Dijkstra, path reconstruction, nearest-neighbour tour
  planner.py                 Integrated pipeline and per-step timing
  report.py                  Human-readable evidence and DP table writer
  performance.py             Dataset generator, benchmark, CSV and SVG chart
data/sample/                 Sample parcels + road network (the demo dataset)
tests/test_algorithms.py     Correctness tests (brute-force comparisons, known graphs)
docs/design.md               Phase 1 design document
docs/final_report.md         Phase 5 report and viva notes
outputs/                     Generated evidence (create by running the commands above)
```

## Dataset format

A dataset is a folder containing `parcels.json` and `graph.json`.

`parcels.json`

```json
{
  "vehicle_capacity_kg": 40.0,
  "parcels": [
    { "parcel_id": "P001", "customer": "C01", "weight_kg": 4.5,
      "priority": 5, "deadline_hours": 4 }
  ]
}
```

`graph.json`

```json
{
  "depot": "D0",
  "nodes": [ { "id": "D0", "name": "Central Depot" },
             { "id": "C01", "name": "Sector 14 Market" } ],
  "edges": [ { "from": "D0", "to": "C01", "km": 2.4 } ]
}
```

Rules enforced by the loader (`courier/models.py`): unique parcel ids,
priority 1-5, positive weights and distances, capacity greater than zero,
every parcel target exists in the graph, and every node is reachable from the
depot. Edges are undirected. Any valid folder from the exam can be run with
`py main.py --dataset path/to/folder`.

## Algorithms and complexity

| Step | Algorithm | Time | Space |
|---|---|---|---|
| Prioritisation | Merge sort (stable) | O(n log n) | O(n) |
| Packing | 0/1 knapsack DP, capacity in 0.1 kg units | O(n * C) | O(C) values + O(n * C) bytes of decisions |
| Shortest paths | Dijkstra with binary heap and adjacency list | O((V + E) log V) | O(V + E) |
| Delivery tour | Nearest-neighbour TSP using Dijkstra distances | O(k * (V + E) log V) for k stops | O(V + E + k) |
| Validation | BFS connectivity check | O(V + E) | O(V) |

Documented assumptions:

- knapsack item value = parcel priority x 10, item weight = parcel weight;
- the vehicle performs one trip per plan; capacity comes from the dataset;
- `deadline_hours` is used to order parcels (as specified), not to enforce
  time-window feasibility;
- multiple parcels for one customer share one delivery stop;
- the nearest-neighbour tour is a heuristic; it is not guaranteed optimal.

## Demonstration and viva checklist

The PDF viva may ask you to explain, trace, modify, analyse complexity, compare
algorithms, and run unseen data. Practical preparation:

1. Run `py main.py --demo` and explain Steps 1-4 from `outputs/sample_run.txt`.
2. Trace the sample by hand: 12 parcels, capacity 40 kg, 8 selected parcels at
   39.5 kg and value 320 (verified by brute force in the tests).
3. Change `vehicle_capacity_kg` or edit `data/sample/parcels.json` and rerun to
   show a different selected set.
4. Run `py main.py --performance` and explain the chart trends and the
   complexity table above.
5. Load a prepared unseen folder with `py main.py --dataset <folder>`.

## Submission

Submit the complete folder (`main.py`, `courier/`, `data/`, `docs/`, `tests/`,
`README.md`, and the generated `outputs/`) through Zosima, or publish it to a
GitHub repository and submit that link. Add your own terminal screenshots to
the report where indicated.