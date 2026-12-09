import type { colors } from "./options";

export const statuses = {
  idea: "Idea", unscheduled: "Pendiente de planificación", planned: "Planificada", preparing: "En preparación",
  validation: "Pendiente de validación", blocked: "Bloqueada", ready: "Lista para ejecutar", done: "Realizada",
  postponed: "Pospuesta", cancelled: "Cancelada",
} as const;
export const priorities = { low: "Baja", medium: "Media", high: "Alta", urgent: "Urgente" } as const;
export const views = { week: "Semana", month: "Mes", two: "2 meses", four: "4 meses", year: "Año", list: "Listado" } as const;
export const calendarCategories = { event: "Eventos", "case-study": "Casos de éxito", webinar: "Webinars", email: "Email marketing" } as const;
export const iconLabels = { event: "Evento", webinar: "Webinar", mail: "Correo", social: "Redes", video: "Vídeo", article: "Artículo",
  presentation: "Presentación", folder: "Carpeta", web: "Web", lab: "Laboratorio" } as const;
export const monthNames = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat("es-ES", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2027, i, 1))));
export const weekdays = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
export type View = keyof typeof views;
export type Status = keyof typeof statuses;
export type Priority = keyof typeof priorities;
export type Precision = "none" | "month" | "day";
export type Scope = { areaId: string; subId: string | null };
export type ScopeLabel = Scope & { area: string; color: keyof typeof colors; sub: string | null };
export type ActionType = { id: string; name: string; icon: keyof typeof iconLabels | null; description: string | null; position: number; active: boolean };
export const territories = ["Madrid","Barcelona","Alicante","Bilbao","Zaragoza","General"] as const;
export type Territory = (typeof territories)[number];
export type ActionRow = {
  seriesId?: string | null;
  id: string; name: string; typeId: string | null; type: string | null; icon: ActionType["icon"];
  year: number; precision: Precision; month: number | null; date: string | null; end: string | null;
  status: Status; priority: Priority | null; lead: string | null; scopes: ScopeLabel[]; tags: string[];
  approved: boolean; archived: boolean; revision: number; edit: boolean; manage: boolean; comment: boolean;
};

export function calendarCategory(action: Pick<ActionRow, "type" | "icon">): keyof typeof calendarCategories | null {
  const type = normalize(action.type ?? "");
  if (/^casos? de exito\b/.test(type)) return "case-study";
  if (/^(email marketing|newsletters?)\b/.test(type)) return "email";
  if (action.icon === "webinar" || /^webinars?\b/.test(type)) return "webinar";
  if (action.icon === "event" || action.icon === "lab" || /^eventos?\b/.test(type)) return "event";
  return null;
}

export type GrantValue = { user: string; edit: boolean; comment: boolean };
export type ActionDetail = ActionRow & {
  territory: Territory | null;
  description: string | null; commonNotes: string | null; objective: string | null; audience: string | null; people: string | null;
  execution: string | null; budgetPlan: number | null; comarketingFunds: number | null; budgetActual: number | null; blockingReason: string | null;
  blockingPerson: string | null; blockingNotes: string | null; reviewOn: string | null;
  visibility: Visibility | null; shareCommon: boolean | null; grants: GrantValue[];
  related: { id: string; name: string }[];
  links: { id: string; name: string; url: string; shared: boolean }[];
  comments: { id: string; body: string; author: string; date: string; shared: boolean }[];
  history: { id: number; event: string; author: string | null; date: string }[];
};
export type Visibility = "private" | "areas" | "selected";
export type Filters = {
  area: string; sub: string; type: string; lead: string; status: string; priority: string; tag: string;
  precision: string; quarter: string; month: string; from: string; to: string; archive: string;
};
export const defaultFilters: Filters = {
  area: "", sub: "", type: "", lead: "", status: "", priority: "", tag: "", precision: "",
  quarter: "", month: "", from: "", to: "", archive: "",
};
export type AreaVisorFilter = { actions: string[]; series: string[] };
export type CalendarPreferences = {
  areaVisor?: Record<string,AreaVisorFilter>;
  view?: View; homeView?: View; defaultView?: View; period?: string; filters?: Filters; collapsed?: boolean;
};
export type NewAction = { year?: number; date?: string; month?: number; scopes?: Scope[] };
export type ActionInput = {
  territory?: Territory | null;
  name: string; year: number; date: string | null; end: string | null; month: number | null; typeId: string | null;
  status: Status; priority: Priority | null; approved: boolean; scopes: Scope[]; lead: string | null;
  description: string | null; commonNotes: string | null; objective: string | null; audience: string | null;
  people: string | null; execution: string | null; budgetPlan: number | null; comarketingFunds?: number | null; budgetActual: number | null;
  blockingReason: string | null; blockingPerson: string | null; blockingNotes: string | null; reviewOn: string | null;
  visibility: Visibility; shareCommon: boolean; grants?: GrantValue[]; tags: string[]; related?: string[];
  copyLinks?: boolean; leadId?: string | null; preserveLead?: boolean;
};

export function isoDate(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
function utc(iso: string) { return new Date(iso + "T00:00:00Z"); }
export const dateYear = (iso: string) => Number(iso.slice(0, 4));
export const dateMonth = (iso: string) => Number(iso.slice(5, 7));
export const monthStart = (iso: string) => iso.slice(0, 8) + "01";
export function validDate(iso: string) {
  return /^(20\d\d|21\d\d|2200)-\d\d-\d\d$/.test(iso) &&
    Number.isFinite(utc(iso).getTime()) && utc(iso).toISOString().slice(0, 10) === iso;
}
export function plusDays(iso: string, days: number) {
  const d = utc(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function plusMonths(iso: string, months: number) {
  const d = utc(monthStart(iso));
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}
export const monthEnd = (iso: string) => plusDays(plusMonths(iso, 1), -1);
export function monday(iso: string) { return plusDays(iso, -((utc(iso).getUTCDay() + 6) % 7)); }
export function monthGrid(iso: string) {
  const first = monthStart(iso);
  const last = monthEnd(first);
  const start = monday(first);
  const length = Math.round((utc(plusDays(monday(last), 7)).getTime() - utc(start).getTime()) / 86400000);
  return Array.from({ length }, (_, index) => {
    const day = plusDays(start, index);
    return day >= first && day <= last ? day : null;
  });
}
export function madridToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(now);
  return ["year","month","day"].map(type => parts.find(part => part.type === type)?.value).join("-");
}
export const fmtDate = (date: string) => date.split("-").reverse().join("/");
export function monthLabel(iso: string) { return monthNames[dateMonth(iso) - 1] + " " + dateYear(iso); }
export function dateLabel(row: Pick<ActionRow, "date" | "end" | "month" | "year">) {
  if (row.date) return fmtDate(row.date) + (row.end && row.end !== row.date ? " – " + fmtDate(row.end) : "");
  return row.month ? monthNames[row.month - 1] + " " + row.year + " · Día por confirmar" : "Sin mes · " + row.year;
}
export const scopeCode = (scope: Scope) => scope.areaId + (scope.subId ? "/" + scope.subId : "");
export function parseScope(value: string): Scope {
  const [areaId, subId = null] = value.split("/");
  return { areaId, subId };
}
export function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}
export function compareDate(a: ActionRow, b: ActionRow) {
  const key = (row: ActionRow) => row.date ?? isoDate(row.year, row.month ?? 99, 99);
  return key(a).localeCompare(key(b)) || a.name.localeCompare(b.name, "es");
}
export function dateMatches(row: ActionRow, from: string, to: string, overlap = false) {
  if (row.date) return row.date <= to && (overlap ? row.end ?? row.date : row.date) >= from;
  if (!row.month) return false;
  const start = isoDate(row.year, row.month, 1);
  return start <= to && monthEnd(start) >= from;
}
export function filterRows(rows: ActionRow[], filters: Filters, undated = false) {
  return rows.filter(row => {
    if (row.archived !== (filters.archive === "archived") && filters.archive !== "all") return false;
    if ((filters.area || filters.sub) && !row.scopes.some(scope =>
      (!filters.area || scope.areaId === filters.area) && (!filters.sub || scope.subId === filters.sub))) return false;
    if (filters.type && (row.typeId ?? "none") !== filters.type) return false;
    if (filters.lead && row.lead !== filters.lead) return false;
    if (filters.status && row.status !== filters.status) return false;
    if (filters.priority && row.priority !== filters.priority) return false;
    if (filters.tag && !row.tags.includes(filters.tag)) return false;
    if (filters.precision === "pending" && row.precision === "day") return false;
    if (filters.precision && filters.precision !== "pending" && row.precision !== filters.precision) return false;
    if (!row.month && undated) return true;
    if (filters.quarter && (!row.month || Math.ceil(row.month / 3) !== Number(filters.quarter))) return false;
    if (filters.month && row.month !== Number(filters.month)) return false;
    if ((filters.from || filters.to) && !dateMatches(row, filters.from || "2000-01-01", filters.to || "2200-12-31")) return false;
    return true;
  });
}
export const activePlan = (rows: ActionRow[]) => rows.filter(row => row.approved && !row.archived && row.status !== "cancelled");
export function planSummary(rows: ActionRow[]) {
  const plan = activePlan(rows);
  const done = plan.filter(row => row.status === "done");
  return {
    plan, done, pending: plan.filter(row => row.status !== "done"),
    cancelled: rows.filter(row => !row.archived && row.status === "cancelled"),
    undated: plan.filter(row => row.precision !== "day"),
    rate: plan.length ? Math.round(done.length / plan.length * 100) : null,
  };
}
export function indexDays(rows: ActionRow[], start: string, end: string) {
  const days = new Map<string, ActionRow[]>();
  for (const row of rows) {
    if (!row.date || !dateMatches(row, start, end, true)) continue;
    const finish = (row.end ?? row.date) < end ? row.end ?? row.date : end;
    for (let day = row.date < start ? start : row.date; day <= finish; day = plusDays(day, 1)) {
      const current = days.get(day);
      if (current) current.push(row);
      else days.set(day, [row]);
    }
  }
  return days;
}
