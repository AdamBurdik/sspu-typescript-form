interface DatasetSpec {
  label: string;
  data: Array<number | null>;
  borderColor: string;
  backgroundColor: string;
  borderWidth: number;
  pointRadius: number;
  pointHoverRadius: number;
  tension: number;
  spanGaps: boolean;
}

interface ChartRef {
  destroy(): void;
}

interface ChartCtor {
  new (
    ctx: CanvasRenderingContext2D,
    cfg: {
      type: "line";
      data: { labels: number[]; datasets: DatasetSpec[] };
      options: Record<string, unknown>;
    }
  ): ChartRef;
}

declare const Chart: ChartCtor | undefined;

type Complexity = "O(1)" | "O(log n)" | "O(n)" | "O(n log n)" | "O(n^2)" | "O(2^n)";
type ViewMode = "linear" | "log" | "time";

interface AlgorithmCurve {
  id: string;
  name: string;
  complexity: Complexity;
  color: string;
  visible: boolean;
}

const COLORS = [
  "#22d3ee",
  "#4ade80",
  "#facc15",
  "#fb7185",
  "#a78bfa",
  "#fb923c",
  "#38bdf8",
  "#f472b6"
];

const OPS_PER_MS = 100_000;

let nextId = 1;
const curves: AlgorithmCurve[] = [
  { id: String(nextId++), name: "Binary Search", complexity: "O(log n)", color: COLORS[0], visible: true },
  { id: String(nextId++), name: "Linear Scan", complexity: "O(n)", color: COLORS[1], visible: true },
  { id: String(nextId++), name: "Merge Sort", complexity: "O(n log n)", color: COLORS[2], visible: true },
  { id: String(nextId++), name: "Bubble Sort", complexity: "O(n^2)", color: COLORS[3], visible: true }
];

const form = document.querySelector("#algo-form") as HTMLFormElement | null;
const nameInput = document.querySelector("#algo-name") as HTMLInputElement | null;
const complexitySelect = document.querySelector("#algo-complexity") as HTMLSelectElement | null;
const viewSelect = document.querySelector("#view-mode") as HTMLSelectElement | null;
const maxNSlider = document.querySelector("#max-n") as HTMLInputElement | null;
const maxNValue = document.querySelector("#max-n-value") as HTMLSpanElement | null;
const toggleAllBtn = document.querySelector("#toggle-all") as HTMLButtonElement | null;
const curveList = document.querySelector("#curve-list") as HTMLDivElement | null;
const statusEl = document.querySelector("#status") as HTMLParagraphElement | null;
const canvas = document.querySelector("#growth-chart") as HTMLCanvasElement | null;

let chart: ChartRef | null = null;
let colorCursor = curves.length;

function countOps(complexity: Complexity, n: number): number {
  switch (complexity) {
    case "O(1)":
      return 1;
    case "O(log n)":
      return Math.max(1, Math.log2(n));
    case "O(n)":
      return n;
    case "O(n log n)":
      return n * Math.max(1, Math.log2(n));
    case "O(n^2)":
      return n * n;
    case "O(2^n)":
      return n > 60 ? Number.POSITIVE_INFINITY : 2 ** n;
  }
}

function mapValue(complexity: Complexity, n: number, mode: ViewMode): number | null {
  const ops = countOps(complexity, n);
  if (!Number.isFinite(ops)) return null;
  if (mode === "linear") return ops;
  if (mode === "log") return Math.log10(Math.max(1, ops));
  return ops / OPS_PER_MS;
}

function yAxisLabel(mode: ViewMode): string {
  if (mode === "log") return "log10(operations)";
  if (mode === "time") return "Estimated time (ms)";
  return "Operations";
}

function renderList(): void {
  if (!curveList || !toggleAllBtn) return;
  curveList.replaceChildren();

  for (const curve of curves) {
    const row = document.createElement("div");
    row.className = "curve-item";

    const label = document.createElement("label");
    label.className = "flex cursor-pointer items-center gap-2 text-sm";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = curve.visible;
    checkbox.className = "h-4 w-4 cursor-pointer accent-cyan-400";
    checkbox.addEventListener("change", () => {
      curve.visible = checkbox.checked;
      renderAll();
    });

    const dot = document.createElement("span");
    dot.className = "dot";
    dot.style.backgroundColor = curve.color;

    const text = document.createElement("span");
    text.textContent = curve.name;

    const tag = document.createElement("span");
    tag.className = "text-xs text-zinc-400";
    tag.textContent = curve.complexity;

    label.append(checkbox, dot, text, tag);

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "btn btn-remove";
    removeBtn.textContent = "Remove";
    removeBtn.addEventListener("click", () => {
      const i = curves.findIndex((item) => item.id === curve.id);
      if (i !== -1) {
        curves.splice(i, 1);
        if (statusEl) statusEl.textContent = `Removed ${curve.name}.`;
        renderAll();
      }
    });

    row.append(label, removeBtn);
    curveList.appendChild(row);
  }

  const anyVisible = curves.some((c) => c.visible);
  toggleAllBtn.textContent = anyVisible ? "Hide all" : "Show all";
}

function renderChart(): void {
  if (!canvas || !maxNSlider || !maxNValue || !viewSelect) return;
  if (typeof Chart === "undefined") {
    if (statusEl) statusEl.textContent = "Chart.js failed to load.";
    return;
  }

  const maxN = Number(maxNSlider.value);
  maxNValue.textContent = String(maxN);
  const mode = viewSelect.value as ViewMode;

  const labels: number[] = [];
  for (let n = 1; n <= maxN; n++) {
    labels.push(n);
  }

  const datasets: DatasetSpec[] = curves
    .filter((c) => c.visible)
    .map((c) => ({
      label: `${c.name} (${c.complexity})`,
      data: labels.map((n) => mapValue(c.complexity, n, mode)),
      borderColor: c.color,
      backgroundColor: c.color,
      borderWidth: 2,
      pointRadius: maxN <= 30 ? 2.5 : 0,
      pointHoverRadius: 4,
      tension: 0.2,
      spanGaps: false
    }));

  if (chart) {
    chart.destroy();
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  chart = new Chart(ctx, {
    type: "line",
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: {
          labels: { color: "#d4d4d8" }
        }
      },
      scales: {
        x: {
          title: { display: true, text: "Input size (n)", color: "#a1a1aa" },
          ticks: { color: "#a1a1aa" },
          grid: { color: "rgba(161, 161, 170, 0.12)" }
        },
        y: {
          title: { display: true, text: yAxisLabel(mode), color: "#a1a1aa" },
          ticks: { color: "#a1a1aa" },
          grid: { color: "rgba(161, 161, 170, 0.12)" }
        }
      }
    }
  });
}

function renderAll(): void {
  renderList();
  renderChart();
}

form?.addEventListener("submit", (e: SubmitEvent) => {
  e.preventDefault();
  if (!nameInput || !complexitySelect) return;

  const name = nameInput.value.trim();
  const complexity = complexitySelect.value as Complexity;
  if (!name) return;

  const color = COLORS[colorCursor % COLORS.length];
  colorCursor++;

  curves.push({
    id: String(nextId++),
    name,
    complexity,
    color,
    visible: true
  });

  form.reset();
  nameInput.focus();
  if (statusEl) statusEl.textContent = `Added ${name} (${complexity}).`;
  renderAll();
});

viewSelect?.addEventListener("change", renderChart);
maxNSlider?.addEventListener("input", renderChart);

toggleAllBtn?.addEventListener("click", () => {
  const anyVisible = curves.some((c) => c.visible);
  for (const c of curves) {
    c.visible = !anyVisible;
  }
  renderAll();
});

renderAll();
