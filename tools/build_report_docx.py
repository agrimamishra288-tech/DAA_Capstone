"""Build the DAA capstone report DOCX with a cover modelled on the supplied template.

Run:  py tools/build_report_docx.py
Optional page numbers for the contents page are read from docs/page_map.json.
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

ROOT = Path(__file__).resolve().parents[1]
DOCX_OUT = ROOT / "DAA_Capstone_Report_Agrima_Mishra.docx"
LOGO = ROOT / "docs" / "assets" / "university_logo.png"
CHART = ROOT / "outputs" / "runtime_chart_report.png"
PAGE_MAP_PATH = ROOT / "docs" / "page_map.json"

FONT = "Times New Roman"
BLACK = RGBColor(0, 0, 0)
DARK = RGBColor(0x26, 0x26, 0x26)
GREY = RGBColor(0x59, 0x59, 0x59)
TABLE_HEADER_FILL = "D9E2F3"
TABLE_ALT_FILL = "F3F6FB"

SECTIONS = [
    "Abstract",
    "1. Objective and Scope",
    "2. Problem Definition and Data Design",
    "3. Algorithm Design",
    "4. Implementation",
    "5. Results: Sample Delivery Plan",
    "6. Performance Testing and Optimization",
    "7. Testing and Correctness",
    "8. Conclusion, Limitations and Future Scope",
    "Appendix A: How to Run the System",
    "Appendix B: Phase Evidence Index",
]


def set_style_font(style, size: float, bold: bool = False, color=BLACK):
    style.font.name = FONT
    style.font.size = Pt(size)
    style.font.bold = bold
    style.font.color.rgb = color
    rpr = style.element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    for attr in list(rfonts.attrib):
        if attr.endswith("Theme") or attr.endswith("theme"):
            del rfonts.attrib[attr]
    for attr in ("w:ascii", "w:hAnsi", "w:eastAsia", "w:cs"):
        rfonts.set(qn(attr), FONT)


def configure_document(doc: Document) -> None:
    section = doc.sections[0]
    section.page_width = Inches(8.5)
    section.page_height = Inches(11)
    section.top_margin = Inches(1)
    section.bottom_margin = Inches(1)
    section.left_margin = Inches(1)
    section.right_margin = Inches(1)
    section.different_first_page_header_footer = True

    normal = doc.styles["Normal"]
    set_style_font(normal, 12)
    normal.paragraph_format.line_spacing = 1.5
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.space_before = Pt(0)

    h1 = doc.styles["Heading 1"]
    set_style_font(h1, 14, bold=True)
    h1.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    h1.paragraph_format.page_break_before = True
    h1.paragraph_format.space_before = Pt(0)
    h1.paragraph_format.space_after = Pt(14)
    h1.paragraph_format.line_spacing = 1.5
    h1.paragraph_format.keep_with_next = True

    h2 = doc.styles["Heading 2"]
    set_style_font(h2, 12, bold=True)
    h2.paragraph_format.space_before = Pt(12)
    h2.paragraph_format.space_after = Pt(4)
    h2.paragraph_format.line_spacing = 1.5
    h2.paragraph_format.keep_with_next = True

    for name in ("List Bullet", "List Number"):
        style = doc.styles[name]
        set_style_font(style, 12)
        style.paragraph_format.line_spacing = 1.3
        style.paragraph_format.space_after = Pt(3)

    if "Footer" in [s.name for s in doc.styles]:
        set_style_font(doc.styles["Footer"], 9, color=GREY)

    # footer: student identification + page number
    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = footer.add_run("Mini-Courier Planner  |  Agrima Mishra (2501010207)  |  Page ")
    run.font.name = FONT
    run.font.size = Pt(9)
    run.font.color.rgb = GREY
    add_page_field(footer)
    section.first_page_footer.paragraphs[0].text = ""


def add_page_field(paragraph) -> None:
    run = paragraph.add_run()
    run.font.name = FONT
    run.font.size = Pt(9)
    run.font.color.rgb = GREY
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    text = OxmlElement("w:t")
    text.text = "1"
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    for node in (begin, instr, separate, text, end):
        run._r.append(node)


def cover(doc: Document) -> None:
    if LOGO.exists():
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_after = Pt(14)
        p.add_run().add_picture(str(LOGO), width=Inches(1.25))

    def line(text, size, bold=False, after=6, before=0):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(before)
        p.paragraph_format.space_after = Pt(after)
        p.paragraph_format.line_spacing = 1.15
        r = p.add_run(text)
        r.font.name = FONT
        r.font.size = Pt(size)
        r.bold = bold
        r.font.color.rgb = BLACK
        return p

    line("K.R. MANGALAM UNIVERSITY", 18, True, after=2)
    line("Gurugram, Haryana", 12, False, after=20)
    line("CAPSTONE ASSIGNMENT", 16, True, after=4)
    line("ON", 12, False, after=4)
    line("DESIGN AND ANALYSIS OF ALGORITHMS", 16, True, after=2)
    line("(ETCCDA302)", 12, False, after=22)
    line("SUBMITTED BY", 12, True, after=6)
    line("Name: Agrima Mishra", 12, True, after=2)
    line("Roll No: 2501010207", 12, True, after=2)
    line("B.Tech CSE & Specializations", 12, False, after=2)
    line("Section: B", 12, False, after=20)
    line("SUBMITTED TO", 12, True, after=4)
    line("Dr. Shweta Agarwal", 14, True, after=4)
    line("Department of Computer Science and Engineering", 12, False, after=2)
    line("School of Engineering and Technology", 12, False, after=2)
    line("K.R. Mangalam University, Gurugram - 122001, India", 12, False, after=24)
    line("November 2026", 12, False, after=0)


def body(doc: Document, text: str, bold_leading: str | None = None) -> None:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    if bold_leading:
        r = p.add_run(bold_leading)
        r.bold = True
        r.font.name = FONT
        r.font.size = Pt(12)
    r = p.add_run(text)
    r.font.name = FONT
    r.font.size = Pt(12)


def bullet(doc: Document, text: str, bold_leading: str | None = None) -> None:
    p = doc.add_paragraph(style="List Bullet")
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    if bold_leading:
        r = p.add_run(bold_leading)
        r.bold = True
        r.font.name = FONT
        r.font.size = Pt(12)
    r = p.add_run(text)
    r.font.name = FONT
    r.font.size = Pt(12)


def shade(cell, fill: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    tc_pr.append(shd)


def set_cell_text(cell, text: str, size=10, bold=False, align=None) -> None:
    cell.text = ""
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(1)
    p.paragraph_format.space_before = Pt(1)
    p.paragraph_format.line_spacing = 1.0
    if align is not None:
        p.alignment = align
    run = p.add_run(str(text))
    run.font.name = FONT
    run.font.size = Pt(size)
    run.bold = bold


TABLE_COUNTER = [0]


def table(doc: Document, headers, rows, caption: str, center_cols=(), size=10) -> None:
    TABLE_COUNTER[0] += 1
    cap = doc.add_paragraph()
    cap.paragraph_format.space_before = Pt(6)
    cap.paragraph_format.space_after = Pt(3)
    cap.paragraph_format.line_spacing = 1.0
    r = cap.add_run(f"Table {TABLE_COUNTER[0]}: {caption}")
    r.italic = True
    r.font.name = FONT
    r.font.size = Pt(10)
    r.font.color.rgb = DARK

    tbl = doc.add_table(rows=1, cols=len(headers))
    tbl.style = "Table Grid"
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    header_row = tbl.rows[0]
    tr_pr = header_row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)

    for i, name in enumerate(headers):
        cell = header_row.cells[i]
        set_cell_text(cell, name, size=size, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER)
        shade(cell, TABLE_HEADER_FILL)

    for row_index, values in enumerate(rows):
        row = tbl.add_row()
        row._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
        for i, value in enumerate(values):
            align = WD_ALIGN_PARAGRAPH.CENTER if i in center_cols else WD_ALIGN_PARAGRAPH.LEFT
            set_cell_text(row.cells[i], value, size=size, align=align)
            if row_index % 2 == 1:
                shade(row.cells[i], TABLE_ALT_FILL)

    doc.add_paragraph().paragraph_format.space_after = Pt(2)


def code_block(doc: Document, lines) -> None:
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.left_indent = Inches(0.3)
    pf.space_before = Pt(6)
    pf.space_after = Pt(8)
    pf.line_spacing = 1.0
    pf.keep_together = True
    ppr = p._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:fill"), "F2F2F2")
    ppr.append(shd)
    border = OxmlElement("w:pBdr")
    for side in ("top", "left", "bottom", "right"):
        edge = OxmlElement(f"w:{side}")
        edge.set(qn("w:val"), "single")
        edge.set(qn("w:sz"), "4")
        edge.set(qn("w:space"), "4")
        edge.set(qn("w:color"), "BFBFBF")
        border.append(edge)
    ppr.append(border)
    for index, line in enumerate(lines):
        run = p.add_run(line)
        run.font.name = "Consolas"
        run.font.size = Pt(8.5)
        if index < len(lines) - 1:
            run.add_break()


def figure(doc: Document, image: Path, caption: str, width=Inches(6.2)) -> None:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after = Pt(3)
    p.add_run().add_picture(str(image), width=width)
    cap = doc.add_paragraph()
    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cap.paragraph_format.space_after = Pt(10)
    r = cap.add_run(caption)
    r.italic = True
    r.font.name = FONT
    r.font.size = Pt(10)
    r.font.color.rgb = DARK


def contents(doc: Document, page_map: dict) -> None:
    doc.add_heading("Contents", level=1)
    tbl = doc.add_table(rows=1, cols=3)
    tbl.style = "Table Grid"
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    headers = ("S No", "Section", "Page")
    for i, name in enumerate(headers):
        set_cell_text(tbl.rows[0].cells[i], name, size=11, bold=True,
                      align=WD_ALIGN_PARAGRAPH.CENTER)
        shade(tbl.rows[0].cells[i], TABLE_HEADER_FILL)
    for index, section in enumerate(SECTIONS, start=1):
        row = tbl.add_row()
        page = page_map.get(section, "-")
        set_cell_text(row.cells[0], index, size=11, align=WD_ALIGN_PARAGRAPH.CENTER)
        set_cell_text(row.cells[1], section, size=11)
        set_cell_text(row.cells[2], page, size=11, align=WD_ALIGN_PARAGRAPH.CENTER)
    widths = (Inches(0.7), Inches(4.7), Inches(0.8))
    for row in tbl.rows:
        for i, width in enumerate(widths):
            row.cells[i].width = width


def build(page_map: dict) -> Path:
    doc = Document()
    configure_document(doc)
    props = doc.core_properties
    props.title = "Mini-Courier Planner - Capstone Assignment"
    props.subject = "Design and Analysis of Algorithms (ETCCDA302)"
    props.author = "Agrima Mishra"
    props.last_modified_by = "Agrima Mishra"
    props.comments = "Capstone assignment report"

    cover(doc)
    contents(doc, page_map)

    # ---------------- Abstract ----------------
    doc.add_heading("Abstract", level=1)
    body(doc,
         "This report presents the Mini-Courier Planner, a Python prototype built for the "
         "Design and Analysis of Algorithms capstone assignment. Given a batch of parcels, a "
         "road network of delivery points, and a vehicle weight limit, the system produces a "
         "prioritised parcel order, an optimal single-trip packing plan, and an ordered "
         "delivery route. The implementation combines four required algorithm families: "
         "merge sort for deadline and priority ordering, 0/1 knapsack dynamic programming for "
         "parcel selection, Dijkstra's algorithm for shortest road distances, and the "
         "nearest-neighbour heuristic for the travelling salesman route. On the twelve-parcel "
         "sample dataset, the planner selects eight parcels weighing 39.5 kg out of a 40 kg "
         "capacity with a total value of 320, and builds a 37.4 km tour. The knapsack optimum "
         "was confirmed by exhaustive enumeration, and eleven automated tests check ordering, "
         "optimality, shortest paths, route coverage, and input validation. Runtime "
         "experiments on datasets from 50 to 800 parcels identify knapsack DP and the "
         "nearest-neighbour tour as the dominant costs and show that sorting and Dijkstra are "
         "comparatively cheap.")

    # ---------------- Chapter 1 ----------------
    doc.add_heading("1. Objective and Scope", level=1)
    body(doc,
         "The objective is a working prototype that turns a parcel batch and a delivery "
         "network into a dispatch plan, and that demonstrates the algorithms covered in the "
         "first four lab assessments. The system must:")
    bullet(doc, " order parcels so the most urgent deliveries are considered first;")
    bullet(doc, " choose the parcel subset for one trip that maximises delivery value without "
                "exceeding the vehicle capacity;")
    bullet(doc, " compute shortest road distances from the depot and between stops;")
    bullet(doc, " produce a complete delivery tour and its total length;")
    bullet(doc, " report the runtime of each major step on small and large datasets.")
    body(doc, "Scope is limited to the algorithm families named in the assignment: sorting, "
              "dynamic programming (0/1 knapsack), a graph shortest-path algorithm, and a "
              "travelling-salesman approximation. The program is a console prototype "
              "implemented entirely in Python, with no third-party runtime dependencies. "
              "Deadlines determine parcel priority only; the assignment does not require "
              "time-window scheduling, so feasibility windows are not enforced. The vehicle "
              "performs one trip per plan, and multiple parcels for the same customer share "
              "one delivery stop.")

    # ---------------- Chapter 2 ----------------
    doc.add_heading("2. Problem Definition and Data Design", level=1)
    doc.add_heading("2.1 Problem statement", level=2)
    body(doc,
         "A depot must dispatch a batch of parcels to customers located in a city road "
         "network. Because the vehicle has a limited carrying capacity, only a subset of "
         "parcels can be loaded for the next trip. The courier must decide which parcels to "
         "load to maximise delivery value, which order to process them in, and which roads to "
         "use. The planner must also quantify how each algorithmic stage scales as the amount "
         "of input grows.")

    doc.add_heading("2.2 Parcel attributes", level=2)
    table(doc,
          ("Field", "Type", "Meaning"),
          (("parcel_id", "string", "Unique parcel identifier"),
           ("customer", "string", "Destination node identifier"),
           ("weight_kg", "float", "Parcel weight in kilograms"),
           ("priority", "integer", "Delivery priority from 1 (lowest) to 5 (highest)"),
           ("deadline_hours", "float", "Hours allowed from dispatch to delivery")),
          "Parcel attributes and validation ranges.")

    doc.add_heading("2.3 Delivery points and graph format", level=2)
    body(doc,
         "The road network is an undirected weighted graph stored in graph.json. The depot is "
         "one node, customers are the remaining nodes, and each edge carries a positive "
         "distance in kilometres. A dataset folder contains two files: parcels.json with the "
         "vehicle capacity and parcel list, and graph.json with the depot, node names, and "
         "edges.")
    table(doc,
          ("Field", "Type", "Meaning"),
          (("depot", "string", "Start and end node of the delivery tour"),
           ("nodes", "list of objects", "Node id and display name for the depot and customers"),
           ("edges", "list of objects", "Undirected road segment with from, to, and km")),
          "Graph attributes used by the routing stage.")

    doc.add_heading("2.4 Validation rules", level=2)
    body(doc,
         "The loader rejects duplicate parcel identifiers, priorities outside 1 to 5, "
         "non-positive weights or distances, a non-positive capacity, parcels whose customer "
         "does not exist, an unknown depot, and graphs that are disconnected from the depot. "
         "Connectivity is checked with breadth-first search because both shortest paths and "
         "the delivery tour require every node to be reachable. Failures produce a clear "
         "message instead of a stack trace.")

    doc.add_heading("2.5 Sample dataset", level=2)
    body(doc,
         "The bundled sample models a depot (D0) and twelve delivery points (C01 to C12) "
         "connected by 24 road segments between 1.6 km and 6.2 km. Twelve parcels weigh "
         "between 1.5 kg and 12.0 kg, carry priorities 1 to 5 and deadlines from 4 to 48 "
         "hours, and the vehicle capacity is 40 kg. Total demand is 73.5 kg, which is "
         "deliberately larger than capacity so that the packing stage must reject parcels. "
         "The same format accepts any unseen dataset for the viva demonstration.")

    # ---------------- Chapter 3 ----------------
    doc.add_heading("3. Algorithm Design", level=1)
    doc.add_heading("3.1 Processing pipeline", level=2)
    body(doc,
         "The stages are executed in the order below. Each stage consumes the output of the "
         "previous one, and each is timed separately so that performance evidence can be "
         "reported per algorithm.")
    bullet(doc, "Load and validate the dataset; confirm that every delivery point is reachable.")
    bullet(doc, "Sort parcels by earliest deadline and, on ties, by highest priority.")
    bullet(doc, "Run 0/1 knapsack DP on the sorted parcels using the vehicle capacity to "
                "select the trip load and backtrack the chosen parcels.")
    bullet(doc, "Build the graph and run Dijkstra from the depot to obtain exact shortest "
                "distances and paths.")
    bullet(doc, "Run the nearest-neighbour tour over the selected customers using Dijkstra "
                "distances, then return to the depot.")
    bullet(doc, "Print the plan, write the DP table, and record step timings.")

    doc.add_heading("3.2 Parcel prioritisation", level=2)
    body(doc,
         "Parcels are ordered with a stable merge sort using the key (deadline_hours, "
         "-priority). Merge sort guarantees O(n log n) time in the worst case and preserves "
         "the relative order of equal keys, so parcels with the same deadline remain ordered "
         "by priority. The sort also performs an important explanatory role: it shows the "
         "dispatch order before any capacity constraint is applied. The implementation counts "
         "comparisons as evidence of the sorting work.")

    doc.add_heading("3.3 Packing with 0/1 knapsack dynamic programming", level=2)
    body(doc,
         "Each parcel is an item whose weight is its mass and whose value is its priority "
         "multiplied by ten. The capacity is converted to integer units of 0.1 kg so that "
         "fractional weights are handled exactly. The standard 0/1 recurrence is used:")
    code_block(doc, [
        "dp[i][c] = max( dp[i-1][c], dp[i-1][c - w_i] + v_i )",
    ])
    body(doc,
         "The implementation keeps a one-dimensional DP array of size C + 1 and one byte row "
         "per item recording whether that item was taken at each capacity. After the table is "
         "complete, the selected set is reconstructed from the final capacity. A two-"
         "dimensional table is also generated for the sample so that the full DP table can be "
         "submitted as written evidence.")
    code_block(doc, [
        "for i in range(count):",
        "    weight, value = weights[i], values[i]",
        "    row = decisions[i]",
        "    for capacity in range(capacity_units, weight - 1, -1):",
        "        candidate = dp[capacity - weight] + value",
        "        if candidate > dp[capacity]:",
        "            dp[capacity] = candidate",
        "            row[capacity] = 1",
    ])

    doc.add_heading("3.4 Shortest paths with Dijkstra's algorithm", level=2)
    body(doc,
         "Road distances are non-negative, so Dijkstra with a binary heap is exact and runs "
         "in O((V + E) log V). The implementation stores the graph as an adjacency list, "
         "relaxes edges from a priority queue, and records a predecessor for every updated "
         "node. Predecessors reconstruct the actual road sequence for each leg of the tour, "
         "which is reported alongside the distance.")

    doc.add_heading("3.5 Delivery tour with nearest neighbour", level=2)
    body(doc,
         "The exact travelling salesman problem is factorial for an exhaustive search, so the "
         "assignment specifies the nearest-neighbour approximation. Starting at the depot, "
         "the algorithm repeatedly moves to the closest unvisited selected customer and "
         "finally returns to the depot. Distances between stops are Dijkstra shortest-path "
         "distances rather than straight-line estimates; Dijkstra results are cached per "
         "starting node during the tour. The heuristic is fast and explainable but does not "
         "guarantee the optimal tour, which is stated explicitly in the results.")

    doc.add_heading("3.6 Selection rationale", level=2)
    table(doc,
          ("Stage", "Algorithm", "Reason for selection"),
          (("Prioritisation", "Merge sort",
            "Stable and guaranteed O(n log n); equal deadlines keep priority order"),
           ("Packing", "0/1 knapsack DP",
            "Exact optimal subset; greedy by value density can miss the optimum"),
           ("Shortest paths", "Dijkstra with binary heap",
            "Non-negative distances; faster than Bellman-Ford"),
           ("Delivery tour", "Nearest-neighbour TSP",
            "Required polynomial-time approximation; exact TSP is intractable at scale"),
           ("Validation", "Breadth-first search",
            "Confirms every delivery point is reachable before routing")),
          "Algorithm choices and their justification.")

    doc.add_heading("3.7 Complexity summary", level=2)
    table(doc,
          ("Stage", "Time complexity", "Space complexity"),
          (("Validation", "O(V + E)", "O(V)"),
           ("Merge sort", "O(n log n)", "O(n)"),
           ("0/1 knapsack", "O(n * C)", "O(C) values + O(n * C) bytes of decisions"),
           ("Dijkstra", "O((V + E) log V)", "O(V + E)"),
           ("Nearest-neighbour tour", "O(k * (V + E) log V)", "O(V + E + k)")),
          "Time and space complexity of each stage. C is capacity in 0.1 kg units and k is "
          "the number of selected stops.", center_cols=(1, 2))

    # ---------------- Chapter 4 ----------------
    doc.add_heading("4. Implementation", level=1)
    doc.add_heading("4.1 Module structure", level=2)
    table(doc,
          ("Module", "Responsibility"),
          (("main.py", "Command-line entry point: menu, demo, custom dataset, benchmark"),
           ("courier/models.py", "Parcel and Dataset classes, JSON loading, validation, BFS"),
           ("courier/sorting.py", "Stable merge sort by deadline and priority"),
           ("courier/knapsack.py", "0/1 DP, selection backtracking, DP table capture"),
           ("courier/graph.py", "Dijkstra, path reconstruction, nearest-neighbour tour"),
           ("courier/planner.py", "Integrated pipeline with per-step timing"),
           ("courier/report.py", "Console trace formatting and DP table writer"),
           ("courier/performance.py", "Dataset generator, benchmark, CSV, SVG chart"),
           ("tests/test_algorithms.py", "Eleven correctness tests")),
          "Python modules and their responsibilities.")

    doc.add_heading("4.2 Timed execution", level=2)
    body(doc,
         "The planner records each stage with time.perf_counter and reports milliseconds for "
         "sorting, knapsack, Dijkstra from the depot, the complete route calculation, and the "
         "total. Benchmark runs repeat each operation and report the median of three runs to "
         "reduce timing noise on a shared machine.")

    doc.add_heading("4.3 Command-line modes", level=2)
    table(doc,
          ("Command", "Purpose"),
          (("py main.py", "Interactive demonstration menu"),
           ("py main.py --demo", "Run the bundled sample and write evidence files"),
           ("py main.py --dataset FOLDER", "Run a custom or unseen dataset folder"),
           ("py main.py --performance", "Benchmark sizes 50 to 800 and render the chart"),
           ("py -m unittest discover -s tests -v", "Run the correctness tests")),
          "Execution modes of the prototype.")

    # ---------------- Chapter 5 ----------------
    doc.add_heading("5. Results: Sample Delivery Plan", level=1)
    doc.add_heading("5.1 Prioritised parcel list", level=2)
    body(doc,
         "The merge sort produced the following dispatch order. Ties are resolved by higher "
         "priority first; the run required 31 comparisons.")
    table(doc,
          ("Rank", "Parcel", "Customer", "Weight (kg)", "Priority", "Deadline (h)"),
          (("1", "P001", "C01", "4.5", "5", "4"),
           ("2", "P009", "C09", "8.0", "5", "5"),
           ("3", "P004", "C04", "9.5", "5", "6"),
           ("4", "P012", "C12", "4.0", "4", "7"),
           ("5", "P007", "C07", "3.0", "4", "8"),
           ("6", "P002", "C02", "7.0", "4", "10"),
           ("7", "P006", "C06", "12.0", "3", "12"),
           ("8", "P011", "C11", "10.0", "3", "20"),
           ("9", "P003", "C03", "2.0", "3", "24"),
           ("10", "P010", "C10", "1.5", "2", "30"),
           ("11", "P005", "C05", "5.5", "2", "36"),
           ("12", "P008", "C08", "6.5", "1", "48")),
          "Parcels ordered by deadline, then priority.", center_cols=(0, 1, 2, 3, 4, 5))

    doc.add_heading("5.2 Optimal packing plan", level=2)
    body(doc,
         "With a 40 kg capacity, the knapsack DP selected eight parcels with a combined weight "
         "of 39.5 kg, a capacity utilisation of 98.8 percent, and a total value of 320. The "
         "full DP table and reconstruction are saved in outputs/dp_table_sample.txt.")
    table(doc,
          ("Parcel", "Customer", "Weight (kg)", "Value"),
          (("P001", "C01", "4.5", "50"),
           ("P009", "C09", "8.0", "50"),
           ("P004", "C04", "9.5", "50"),
           ("P012", "C12", "4.0", "40"),
           ("P007", "C07", "3.0", "40"),
           ("P002", "C02", "7.0", "40"),
           ("P003", "C03", "2.0", "30"),
           ("P010", "C10", "1.5", "20")),
          "Parcels selected for the trip (total 39.5 kg, value 320).",
          center_cols=(0, 1, 2, 3))
    body(doc,
         "Parcels P006 (12 kg), P011 (10 kg), P005 (5.5 kg), and P008 (6.5 kg) were excluded "
         "because their value per kilogram is lower than the selected mix. Exhaustive "
         "enumeration of all 4096 subsets returns the same value of 320, confirming that the "
         "DP result is optimal for this instance.")

    doc.add_heading("5.3 Shortest path output", level=2)
    body(doc,
         "Dijkstra computed the following distances and road sequences from the depot to each "
         "selected customer. For example, C07 is not connected directly to the depot; its "
         "shortest route is D0 to C02 to C06 to C07.")
    table(doc,
          ("Customer", "Distance (km)", "Shortest path"),
          (("C01", "2.4", "D0 -> C01"),
           ("C02", "3.1", "D0 -> C02"),
           ("C03", "5.0", "D0 -> C03"),
           ("C04", "5.3", "D0 -> C02 -> C04"),
           ("C07", "8.9", "D0 -> C02 -> C06 -> C07"),
           ("C09", "10.0", "D0 -> C01 -> C05 -> C09"),
           ("C10", "10.0", "D0 -> C02 -> C06 -> C10"),
           ("C12", "13.3", "D0 -> C02 -> C04 -> C08 -> C12")),
          "Dijkstra shortest paths from the depot to the selected customers.",
          center_cols=(0, 1))

    doc.add_heading("5.4 Delivery route", level=2)
    body(doc,
         "The nearest-neighbour tour over the eight selected customers is:")
    code_block(doc, [
        "D0 -> C01 -> C02 -> C04 -> C03 -> C07 -> C09 -> C10 -> C12 -> D0",
        "Total route length: 37.4 km",
    ])
    table(doc,
          ("Leg", "From", "To", "Distance (km)", "Road path used"),
          (("1", "D0", "C01", "2.4", "D0 -> C01"),
           ("2", "C01", "C02", "1.8", "C01 -> C02"),
           ("3", "C02", "C04", "2.2", "C02 -> C04"),
           ("4", "C04", "C03", "2.0", "C04 -> C03"),
           ("5", "C03", "C07", "4.1", "C03 -> C07"),
           ("6", "C07", "C09", "4.8", "C07 -> C08 -> C09"),
           ("7", "C09", "C10", "1.6", "C09 -> C10"),
           ("8", "C10", "C12", "5.2", "C10 -> C11 -> C12"),
           ("9", "C12", "D0", "13.3", "C12 -> C08 -> C04 -> C02 -> D0")),
          "Legs of the final delivery tour. The sum of leg distances is 37.4 km.",
          center_cols=(0, 1, 2, 3))
    body(doc,
         "The final return leg is long because the heuristic commits to C12 late in the tour. "
         "This is a known characteristic of nearest neighbour: it is fast and deterministic "
         "but does not guarantee the optimal route. The reported distance is the exact length "
         "of the tour that the algorithm produces.")

    # ---------------- Chapter 6 ----------------
    doc.add_heading("6. Performance Testing and Optimization", level=1)
    doc.add_heading("6.1 Benchmark method", level=2)
    body(doc,
         "Benchmark datasets are generated with a fixed seed for sizes 50, 100, 200, 400, and "
         "800. Each size creates one customer and one parcel per unit, a connected random "
         "graph with a spanning tree plus extra edges, parcel weights from 0.5 to 8.0 kg, "
         "priorities from 1 to 5, deadlines from 2 to 48 hours, and a fixed 300 kg capacity. "
         "Each stage is timed with time.perf_counter, and the median of three runs is "
         "reported to reduce noise.")

    doc.add_heading("6.2 Runtime results", level=2)
    table(doc,
          ("n", "Selected", "Sort (ms)", "Knapsack (ms)", "Dijkstra (ms)", "Route (ms)",
           "Total (ms)"),
          (("50", "50", "0.115", "12.831", "0.057", "3.121", "16.123"),
           ("100", "82", "0.167", "25.196", "0.152", "12.921", "38.435"),
           ("200", "103", "0.451", "52.741", "0.340", "53.136", "106.668"),
           ("400", "134", "1.875", "165.710", "1.011", "139.147", "307.742"),
           ("800", "182", "5.539", "247.700", "2.562", "314.731", "570.532")),
          "Median runtime of each major step for increasing input size.",
          center_cols=(0, 1, 2, 3, 4, 5, 6))
    if CHART.exists():
        figure(doc, CHART,
               "Figure 1: Runtime of the major steps versus input size (log-scale y axis).")

    doc.add_heading("6.3 Interpretation", level=2)
    bullet(doc, " Sorting remains negligible: 16 times more parcels cost roughly 48 times more "
                "time in this run, consistent with O(n log n) plus measurement noise, but the "
                "absolute values stay below 6 ms.")
    bullet(doc, " Knapsack DP dominates absolute time because capacity is fixed at 300 kg and "
                "the work is O(n * C); increasing items from 50 to 800 raised time from 12.8 "
                "ms to 247.7 ms.")
    bullet(doc, " Dijkstra is cheap on the sparse generated graph, reaching only 2.56 ms at "
                "800 nodes, as expected from O((V + E) log V).")
    bullet(doc, " The nearest-neighbour tour is the second-largest cost and grows faster than "
                "Dijkstra because it runs one Dijkstra per visited stop, and the number of "
                "selected stops grows with the dataset.")
    body(doc,
         "Absolute times depend on the machine and background load; the trend across sizes is "
         "the relevant evidence. The 400-row reading is noisier than the 800-row reading, "
         "which is why medians and trends are reported rather than single measurements.")

    doc.add_heading("6.4 Optimization opportunities", level=2)
    bullet(doc, " Coarsen the DP capacity unit, for example to 0.5 kg, to reduce C and therefore "
                "O(n * C) directly.")
    bullet(doc, " Move the DP inner loop to a C-backed array or vectorised implementation if "
                "the item count grows beyond a few thousand.")
    bullet(doc, " Precompute pairwise shortest distances only among selected stops when the "
                "graph is dense, instead of consulting a full per-stop Dijkstra map.")
    bullet(doc, " Add a 2-opt local search after nearest neighbour to improve tour quality; "
                "this is an extension beyond the required algorithm set.")
    bullet(doc, " Apply upper-bound pruning to skip DP states that cannot improve the best "
                "known value.")

    # ---------------- Chapter 7 ----------------
    doc.add_heading("7. Testing and Correctness", level=1)
    body(doc,
         "Correctness is checked with eleven automated tests, executed with the standard "
         "unittest runner. The tests use independent oracles rather than repeating the same "
         "algorithm twice.")
    table(doc,
          ("Test group", "What is verified"),
          (("Sorting (3 tests)",
            "Deadline and priority ordering, stability for equal keys, full dataset count"),
           ("Knapsack (3 tests)",
            "Optimal value equals brute force on the sample and on five random instances; "
            "load never exceeds capacity; the DP table's final cell matches the reported value"),
           ("Graph (2 tests)",
            "Dijkstra distances and reconstructed path on a known graph; the route starts and "
            "ends at the depot, visits every selected customer once, and its total equals the "
            "sum of leg distances"),
           ("Dataset validation (3 tests)",
            "Sample loads correctly, a missing folder is rejected, and a disconnected graph "
            "is rejected")),
          "Automated test coverage.")
    body(doc,
         "The brute-force oracle enumerates every subset for small instances, so the knapsack "
         "test independently confirms optimality rather than trusting the DP. The sample check "
         "returns value 320, matching the DP. All eleven tests pass in 0.04 seconds on the "
         "development machine.")

    # ---------------- Chapter 8 ----------------
    doc.add_heading("8. Conclusion, Limitations and Future Scope", level=1)
    doc.add_heading("8.1 Conclusion", level=2)
    body(doc,
         "The Mini-Courier Planner integrates the four required algorithm families into one "
         "working Python prototype. It validates its input, prioritises parcels, produces an "
         "optimal single-trip packing plan, computes exact shortest road distances, constructs "
         "a complete delivery tour, and reports the runtime of every stage on small and large "
         "datasets. The sample run selects eight parcels at 98.8 percent capacity utilisation "
         "with value 320 and a 37.4 km route, and the optimum is independently confirmed by "
         "brute force. The runtime study shows the expected growth patterns and identifies the "
         "knapsack and routing stages as the main costs.")

    doc.add_heading("8.2 Limitations", level=2)
    bullet(doc, " Deadlines are used for ordering only; time-window feasibility is not modelled.")
    bullet(doc, " The tour is a nearest-neighbour heuristic and can be longer than the optimum; "
                "the sample's final return leg illustrates this.")
    bullet(doc, " The DP uses 0.1 kg capacity units, which bounds precision and controls the "
                "runtime constant.")
    bullet(doc, " One vehicle and one trip are planned at a time, as specified by the "
                "assignment.")

    doc.add_heading("8.3 Future scope", level=2)
    body(doc,
         "The planner could be extended with time-window constraints, multiple vehicles, a "
         "2-opt or Lin-Kernighan improvement for the tour, dynamic re-planning when new "
         "parcels arrive, and an interactive map view. These extensions are outside the "
         "current assignment scope but follow naturally from the existing module boundaries.")

    # ---------------- Appendices ----------------
    doc.add_heading("Appendix A: How to Run the System", level=1)
    body(doc,
         "The project requires Python 3.10 or newer and no third-party packages. From the "
         "project folder, run:")
    code_block(doc, [
        "py main.py                    # interactive menu",
        "py main.py --demo             # sample plan and evidence files",
        "py main.py --dataset FOLDER   # custom or unseen dataset",
        "py main.py --performance      # benchmark and runtime chart",
        "py -m unittest discover -s tests -v",
    ])
    body(doc,
         "A dataset folder must contain parcels.json and graph.json. Generated evidence is "
         "written to the outputs folder: sample_run.txt, dp_table_sample.txt, "
         "performance_results.csv, runtime_chart.svg, and the rendered chart image. The "
         "project structure is:")
    code_block(doc, [
        "main.py",
        "courier/  models.py sorting.py knapsack.py graph.py planner.py",
        "          report.py performance.py",
        "data/sample/  parcels.json graph.json",
        "tests/  test_algorithms.py",
        "docs/  design.md final_report.md",
        "outputs/  generated reports, DP table, CSV and chart",
    ])

    doc.add_heading("Appendix B: Phase Evidence Index", level=1)
    table(doc,
          ("Phase", "Evidence in this report and repository"),
          (("Phase 1: Design and planning",
            "Chapters 2 and 3; docs/design.md; data/sample"),
           ("Phase 2: Prioritisation and packing",
            "Sections 5.1 and 5.2; outputs/dp_table_sample.txt"),
           ("Phase 3: Route maker and graph processing",
            "Sections 5.3 and 5.4; courier/graph.py"),
           ("Phase 4: Performance testing and optimization",
            "Chapter 6; outputs/performance_results.csv; runtime chart; Chapter 7 tests"),
           ("Phase 5: Final report and demonstration",
            "This report; outputs/sample_run.txt; README.md; demo commands in Appendix A")),
          "Mapping between the assignment phases and submitted evidence.")

    doc.save(DOCX_OUT)
    return DOCX_OUT


def main() -> None:
    page_map = {}
    if PAGE_MAP_PATH.exists():
        page_map = json.loads(PAGE_MAP_PATH.read_text(encoding="utf-8"))
    output = build(page_map)
    print(f"Saved {output}")


if __name__ == "__main__":
    main()