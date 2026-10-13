import * as api from "../endpoints.js";
import { ApiError } from "../api.js";
import { renderBarChart, renderPieChart } from "../components/charts.js";

/**
 * Config declarativa: un card por endpoint de analytics. Cada uno define sus
 * filtros (si tiene), cómo llamar al endpoint y cómo pintar el resultado.
 */
const CARDS = [
  {
    id: "users-total",
    title: "Total de usuarios",
    desc: "GET /api/admin/analytics/users/total",
    call: () => api.usersTotal(),
    render: renderMetric((d) => [d.total_users, "usuarios registrados"]),
  },
  {
    id: "users-active",
    title: "Usuarios activos",
    desc: "GET /api/admin/analytics/users/active",
    filters: [
      {
        name: "period",
        label: "Período",
        type: "select",
        options: [
          ["total", "Total"],
          ["day", "Día"],
          ["week", "Semana"],
          ["month", "Mes"],
        ],
        default: "total",
      },
      {
        name: "period_key",
        label: "Clave (YYYY-MM-DD / YYYY-WW / YYYY-MM)",
        type: "text",
        placeholder: "requerido si período ≠ total",
      },
    ],
    call: (v) => api.usersActive(v.period, v.period_key || undefined),
    render: renderMetric((d) => [d.active_users, "usuarios activos"]),
  },
  {
    id: "screen-time-age",
    title: "Tiempo en pantalla por edad",
    desc: "GET /api/admin/analytics/screen-time/age-range",
    filters: [
      { name: "min_age", label: "Edad mínima", type: "number", default: 10 },
      { name: "max_age", label: "Edad máxima", type: "number", default: 20 },
    ],
    call: (v) => api.screenTimeByAgeRange(Number(v.min_age), Number(v.max_age)),
    render: renderMetric((d) => [
      d.avg_minutes != null ? d.avg_minutes.toFixed(1) : "—",
      `min. promedio (${d.age_range})`,
    ]),
  },
  {
    id: "apps-top5",
    title: "Top 5 apps por tiempo en pantalla",
    desc: "GET /api/admin/analytics/apps/top5",
    call: () => api.topFiveApps(),
    render: renderBar(),
  },
  {
    id: "challenges-summary",
    title: "Resumen de competencias",
    desc: "GET /api/admin/analytics/challenges/summary",
    call: () => api.challengesSummary(),
    render: (data, el) => {
      el.innerHTML = `
        <div class="metric-value">${data.total_challenges}</div>
        <div class="metric-sub">competencias totales</div>
        <table>
          <tr><td>Promedio por usuario</td><td>${fmt(data.avg_challenges_per_user)}</td></tr>
          <tr><td>Promedio completadas por usuario</td><td>${fmt(data.avg_completed_challenges_per_user)}</td></tr>
        </table>
      `;
    },
  },
  {
    id: "tasks-summary",
    title: "Resumen de tareas por usuario",
    desc: "GET /api/admin/analytics/tasks/summary",
    filters: [
      {
        name: "status",
        label: "Estado",
        type: "select",
        options: [
          ["all", "Todas"],
          ["completed", "Completadas"],
          ["not-completed", "No completadas"],
        ],
        default: "all",
      },
    ],
    call: (v) => api.tasksSummary(v.status),
    render: (data, el) => {
      el.innerHTML = `
        <table>
          <tr><td>Promedio tareas por usuario</td><td>${fmt(data.avg_tasks_per_user)}</td></tr>
          <tr><td>Promedio completadas por usuario</td><td>${fmt(data.avg_completed_tasks_per_user)}</td></tr>
          <tr><td>Filtro aplicado</td><td>${data.status_filter}</td></tr>
        </table>
      `;
    },
  },
  {
    id: "tasks-by-status",
    title: "Tareas por estado",
    desc: "GET /api/admin/analytics/tasks/by-status",
    filters: [
      {
        name: "status",
        label: "Estado",
        type: "select",
        options: [
          ["all", "Todas"],
          ["completed", "Completadas"],
          ["not-completed", "No completadas"],
        ],
        default: "all",
      },
    ],
    call: (v) => api.tasksByStatus(v.status),
    render: (data, el) => {
      const rows = Array.isArray(data)
        ? data.map((r) => `<tr><td>${r.status}</td><td>${r.count}</td></tr>`).join("")
        : `<tr><td colspan="2">${JSON.stringify(data)}</td></tr>`;
      el.innerHTML = `<table><tr><th>Estado</th><th>Cantidad</th></tr>${rows}</table>`;
    },
  },
  {
    id: "devices",
    title: "Usuarios por dispositivo",
    desc: "GET /api/admin/analytics/devices",
    call: () => api.usersByDevice(),
    render: renderBar(),
  },
  {
    id: "registration-period",
    title: "Usuarios por antigüedad de registro",
    desc: "GET /api/admin/analytics/registration-period",
    filters: [
      {
        name: "period",
        label: "Período",
        type: "select",
        options: [
          ["all", "Todo"],
          ["last_week", "Última semana"],
          ["last_month", "Último mes"],
          ["last_3_months", "Últimos 3 meses"],
          ["last_year", "Último año"],
        ],
        default: "all",
      },
    ],
    call: (v) => api.usersByRegistrationPeriod(v.period),
    render: renderBar(),
  },
  {
    id: "age-average",
    title: "Promedio de edad",
    desc: "GET /api/admin/analytics/age/average",
    call: () => api.averageUserAge(),
    render: renderMetric((d) => [d.avg_age != null ? d.avg_age.toFixed(1) : "—", "años en promedio"]),
  },
  {
    id: "gender",
    title: "Distribución por género",
    desc: "GET /api/admin/analytics/gender",
    call: () => api.usersByGender(),
    render: renderPie(),
  },
  {
    id: "country",
    title: "Distribución por país",
    desc: "GET /api/admin/analytics/country",
    filters: [{ name: "country", label: "País (opcional)", type: "text", placeholder: "ej: Argentina" }],
    call: (v) => api.usersByCountry(v.country || undefined),
    render: renderBar(),
  },
];

function fmt(value) {
  if (value == null) return "—";
  return typeof value === "number" ? value.toFixed(2) : value;
}

function renderMetric(extract) {
  return (data, el) => {
    const [value, sub] = extract(data);
    el.innerHTML = `<div class="metric-value">${value}</div><div class="metric-sub">${sub}</div>`;
  };
}

function renderBar() {
  return (data, el) => {
    if (!data?.labels?.length) {
      el.innerHTML = `<p class="empty-state">Sin datos para mostrar</p>`;
      return;
    }
    el.innerHTML = `<div class="chart-box"><canvas></canvas></div>`;
    renderBarChart(el.querySelector("canvas"), data);
  };
}

function renderPie() {
  return (data, el) => {
    if (!data?.labels?.length) {
      el.innerHTML = `<p class="empty-state">Sin datos para mostrar</p>`;
      return;
    }
    el.innerHTML = `<div class="chart-box"><canvas></canvas></div>`;
    renderPieChart(el.querySelector("canvas"), data);
  };
}

export function renderDashboard(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Analíticas</h1>
      <p class="hint">Cada panel llama a su endpoint real y muestra el resultado, con la respuesta JSON cruda disponible.</p>
    </div>
    <div class="grid" id="cards-grid"></div>
  `;

  const grid = container.querySelector("#cards-grid");
  CARDS.forEach((cardConfig) => grid.appendChild(buildCard(cardConfig)));
}

function buildCard(config) {
  const card = document.createElement("div");
  card.className = "card";

  const title = document.createElement("h3");
  title.textContent = config.title;
  card.appendChild(title);

  const desc = document.createElement("p");
  desc.className = "card-desc";
  desc.textContent = config.desc;
  card.appendChild(desc);

  let getFilterValues = () => ({});

  if (config.filters?.length) {
    const form = document.createElement("div");
    form.className = "filters-row";
    const inputs = {};

    config.filters.forEach((filter) => {
      const field = document.createElement("div");
      field.className = "field";

      const label = document.createElement("label");
      label.textContent = filter.label;
      field.appendChild(label);

      let input;
      if (filter.type === "select") {
        input = document.createElement("select");
        filter.options.forEach(([value, text]) => {
          const opt = document.createElement("option");
          opt.value = value;
          opt.textContent = text;
          input.appendChild(opt);
        });
      } else {
        input = document.createElement("input");
        input.type = filter.type;
        if (filter.placeholder) input.placeholder = filter.placeholder;
      }
      if (filter.default !== undefined) input.value = filter.default;

      field.appendChild(input);
      form.appendChild(field);
      inputs[filter.name] = input;
    });

    getFilterValues = () =>
      Object.fromEntries(Object.entries(inputs).map(([name, el]) => [name, el.value]));

    card.appendChild(form);
  }

  const actionsRow = document.createElement("div");
  const runBtn = document.createElement("button");
  runBtn.className = "btn small";
  runBtn.textContent = "Consultar";
  actionsRow.appendChild(runBtn);
  card.appendChild(actionsRow);

  const resultEl = document.createElement("div");
  resultEl.className = "card-result";
  card.appendChild(resultEl);

  const details = document.createElement("details");
  details.className = "raw-json";
  details.innerHTML = `<summary>Ver respuesta JSON cruda</summary><pre></pre>`;
  card.appendChild(details);
  const pre = details.querySelector("pre");

  async function run() {
    runBtn.disabled = true;
    runBtn.textContent = "Consultando...";
    resultEl.innerHTML = `<p class="empty-state">Cargando…</p>`;
    try {
      const data = await config.call(getFilterValues());
      config.render(data, resultEl);
      pre.textContent = JSON.stringify(data, null, 2);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Error inesperado";
      resultEl.innerHTML = `<p class="error-text">${message}</p>`;
      pre.textContent = "";
    } finally {
      runBtn.disabled = false;
      runBtn.textContent = "Consultar";
    }
  }

  runBtn.addEventListener("click", run);
  run();

  return card;
}
