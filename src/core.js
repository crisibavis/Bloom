import {
  calendarCategories, calendarCategory, dateLabel, fmtDate, madridToday, monday, monthEnd, monthGrid, monthLabel, monthNames,
  monthStart, plusDays, plusMonths, statuses, territories, weekdays, validDate, normalize,
} from "./planning";

export {
  calendarCategories, calendarCategory, dateLabel, fmtDate, madridToday, monday, monthEnd, monthGrid, monthLabel, monthNames,
  monthStart, plusDays, plusMonths, statuses, territories, weekdays, validDate, normalize,
};

export const tableNames = `settings profiles preferences areas subareas action_types action_series actions action_areas
action_subareas action_relations action_tags tags planning_events planning_imports planning_import_rows tasks task_dependencies
task_templates task_template_items task_events strategies objective_catalog objectives objective_scopes objective_kpis
action_objectives ideas kpis action_indicators indicator_readings measurement_flags results commercial_references
action_references comments documents presentation_templates presentations slides presentation_versions local_results publication_selection`.split(/\s+/);

const uid = () => globalThis.crypto.randomUUID?.() ?? Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, "0")).join("");
export {uid};

export function emptyTables() {
  const tables = Object.fromEntries(tableNames.map(name => [name, []]));
  tables.areas = [
    {id: "it", name: "Sistemas IT", color: "jade", active: true},
    {id: "services", name: "Servicios Gestionados", color: "lavender", active: true},
  ];
  tables.action_types = [
    ["Eventos internos mini","event"], ["Webinars","webinar"], ["Email marketing","mail"], ["Publicaciones en redes sociales","social"],
    ["Casos de éxito en vídeo","video"], ["Casos de éxito escritos","article"], ["Presentaciones para clientes","presentation"],
    ["Porfolios internos","folder"], ["Vídeos","video"], ["Eventos externos","event"], ["Eventos internos grandes","event"],
    ["Artículos de blog","article"], ["Píldoras web","web"], ["Newsletters mensuales","mail"], ["Eventos formativos (labs)","lab"],
  ].map(([name, icon], index) => ({id: "type-" + index, name, icon, active: true}));
  return tables;
}

export function parseBackup(value) {
  if (value?.format !== "bloom-workspace" || value.version !== 1 || !value.tables || !Array.isArray(value.tables.actions)) {
    throw new Error("Selecciona una copia privada válida de Bloom Workspace.");
  }
  const tables = Object.fromEntries(tableNames.map(name => {
    const rows = value.tables[name] ?? [];
    if (!Array.isArray(rows) || rows.some(row => !row || Array.isArray(row) || typeof row !== "object")) {
      throw new Error("Formato de tabla no válido: " + name);
    }
    return [name, rows];
  }));
  for (const name of ["actions", "tasks", "areas", "subareas", "action_types", "local_results"]) {
    const ids = new Set();
    for (const row of tables[name]) {
      if (typeof row.id !== "string" || ids.has(row.id)) throw new Error("Identificadores inválidos o duplicados en " + name);
      ids.add(row.id);
    }
  }
  if (tables.actions.some(row => typeof row.name !== "string" || !row.name.trim() ||
    !Number.isInteger(row.work_year) || row.work_year < 2000 || row.work_year > 2200 ||
    (row.planned_date && !validDate(row.planned_date)) || (row.planned_end && !validDate(row.planned_end)))) {
    throw new Error("Revisa los nombres y fechas de las acciones en la copia.");
  }
  return tables;
}

export function privateBackup(tables) {
  return {format: "bloom-workspace", version: 1, createdAt: new Date().toISOString(), tables};
}

export function actionRows(tables) {
  const areas = new Map(tables.areas.map(area => [area.id, area]));
  const types = new Map(tables.action_types.map(type => [type.id, type]));
  const rows = tables.actions.map(row => {
    const type = types.get(row.type_id);
    const scopes = tables.action_areas.filter(link => link.action_id === row.id)
      .map(link => areas.get(link.area_id)).filter(Boolean);
    return {
      id: row.id, name: row.name, type: type?.name ?? "", icon: type?.icon ?? "", category: calendarCategory({type:type?.name, icon:type?.icon}),
      year: row.work_year, month: row.planned_month, date: row.planned_date, end: row.planned_end,
      status: row.status, seriesId: row.series_id, territory: row.territory, areas: scopes.map(scope => scope.name), approved: row.approved, archived: Boolean(row.archived_at),
    };
  });
  return rows.sort((a, b) => sortDate(a).localeCompare(sortDate(b)) || a.name.localeCompare(b.name, "es"));
}

function sortDate(row) {
  return row.date || (row.month ? `${row.year}-${String(row.month).padStart(2,"0")}-32` : `${row.year}-13-32`);
}

export const numberFormat = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 });
export const updatedFormat = new Intl.DateTimeFormat("es-ES", {dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Madrid"});

export function filterActions(rows, filter) {
  return rows.filter(row => {
    if (filter.search && !normalize(row.name).includes(normalize(filter.search))) return false;
    if (filter.area && !row.areas.includes(filter.area)) return false;
    if (filter.territory && row.territory !== filter.territory) return false;
    if (filter.type && row.type !== filter.type) return false;
    if (filter.status && row.status !== filter.status) return false;
    if (filter.hideRecurring && row.seriesId) return false;
    if (!filter.from && !filter.to) return true;
    const first = row.date || (row.month ? `${row.year}-${String(row.month).padStart(2,"0")}-01` : null);
    if (!first) return false;
    const last = row.end || (row.date ? first : monthEnd(first));
    return (!filter.from || last >= filter.from) && (!filter.to || first <= filter.to);
  });
}

export const metrics = {
  attendance: ["Asistentes","número"], signups: ["Inscripciones","número"], reach: ["Alcance","número"],
  opens: ["Aperturas","número"], clicks: ["Clics","número"], satisfaction: ["Satisfacción","%"],
  openRate: ["Tasa de apertura","%"], clickRate: ["Tasa de clics","%"], attendanceRate: ["Tasa de asistencia","%"],
};

export function publishSelection(rows, results, selection) {
  const chosen = rows.filter(row => Object.hasOwn(selection.actions, row.id) && !row.archived);
  const ids = new Map(chosen.map((row, i) => [row.id, "accion-" + (i + 1)]));
  const actions = chosen.map(row => ({
    id: ids.get(row.id), name: (String(selection.actions[row.id] ?? "").trim() || row.name).slice(0,200),
    date: row.date || null, end: row.end || null, year: row.year, month: row.month || null,
    status: statuses[row.status] ? row.status : "unscheduled", approved: Boolean(row.approved),
    territory: selection.options.territory && territories.includes(row.territory) ? row.territory : null,
    areas: selection.options.areas ? row.areas.map(name => String(name).slice(0,120)) : [],
    type: selection.options.type ? String(row.type).slice(0,120) : "",
    category: selection.options.type && Object.hasOwn(calendarCategories, row.category) ? row.category : null,
  }));
  const filtered = results.filter(row => selection.results.includes(row.id) && ids.has(row.action_id)
    && Object.hasOwn(metrics,row.metric) && typeof row.value === "number" && Number.isFinite(row.value)
    && row.value >= 0 && (metrics[row.metric][1] !== "%" || row.value <= 100) && validDate(row.date ?? ""));
  return {version:1, actions, results: filtered.map(row => ({
    action: ids.get(row.action_id), metric: row.metric, value: row.value, date: row.date,
  }))};
}

export function upsert(rows, row) {
  return rows.some(current => current.id === row.id) ? rows.map(current => current.id === row.id ? row : current) : [...rows, row];
}

export function adjustedMonth(day, offset) {
  const first = plusMonths(day, offset);
  return plusDays(first, Math.min(Number(day.slice(8)), Number(monthEnd(first).slice(8))) - 1);
}
