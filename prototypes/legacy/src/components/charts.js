/** Helpers finos sobre Chart.js (cargado via CDN en index.html). */

export function renderBarChart(canvas, { labels, values }, { label = "Valores" } = {}) {
  return new Chart(canvas, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label,
          data: values,
          backgroundColor: "#5b8def",
          borderRadius: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: "#9aa7bd" }, grid: { color: "#2a3448" } },
        y: { ticks: { color: "#9aa7bd" }, grid: { color: "#2a3448" }, beginAtZero: true },
      },
    },
  });
}

const PALETTE = ["#5b8def", "#3fb878", "#e0a63e", "#e5534b", "#9b6bdb", "#2ab7c9", "#d85ba0"];

export function renderPieChart(canvas, { labels, values }) {
  return new Chart(canvas, {
    type: "pie",
    data: {
      labels,
      datasets: [
        {
          data: values,
          backgroundColor: labels.map((_, i) => PALETTE[i % PALETTE.length]),
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: "bottom", labels: { color: "#e7ecf5", boxWidth: 12 } },
      },
    },
  });
}
