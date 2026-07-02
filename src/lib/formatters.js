export const STORAGE_KEY = "legal-time-ledger-v1";

export function createId(prefix) {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

export function slugify(value) {
  return String(value || "proyecto")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70) || "proyecto";
}

export function toDateInput(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

export function toTimeInput(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  return date.toTimeString().slice(0, 5);
}

export function combineDateTime(date, time) {
  if (!date || !time) return null;
  return new Date(`${date}T${time}:00`).toISOString();
}

export function secondsBetween(start, end) {
  if (!start || !end) return 0;
  return Math.max(0, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 1000));
}

export function secondsToHours(seconds) {
  return Math.round((seconds / 3600) * 100) / 100;
}

export function getBillableSeconds(seconds = 0) {
  const actualSeconds = Math.max(0, Number(seconds || 0));
  if (actualSeconds < 10 * 60) return 0;
  const quarterHourSeconds = 15 * 60;
  return Math.max(quarterHourSeconds, Math.round(actualSeconds / quarterHourSeconds) * quarterHourSeconds);
}

export function getEntryBillableSeconds(entry) {
  if (!entry || entry.billable === false) return 0;
  return getBillableSeconds(entry.durationSeconds);
}

export function formatDuration(totalSeconds = 0) {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;
  return [hours, minutes, remainingSeconds].map((part) => String(part).padStart(2, "0")).join(":");
}

export function formatHours(seconds = 0) {
  return new Intl.NumberFormat("es-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(secondsToHours(seconds));
}

export function formatMoney(amount = 0, currency = "USD") {
  return new Intl.NumberFormat("es-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(Number.isFinite(Number(amount)) ? Number(amount) : 0);
}

export function formatDate(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("es-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

export function formatDateTime(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("es-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function parseMoney(value) {
  const parsed = Number.parseFloat(String(value || "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function isCountedEntry(entry) {
  return !entry?.excluded;
}

export function getEntryRate(entry, project) {
  return Number(entry?.rateOverride || project?.hourlyRate || 0);
}

export function getEntryAmount(entry, project) {
  return (getEntryBillableSeconds(entry) / 3600) * getEntryRate(entry, project);
}

export function formatDateLong(value) {
  if (!value) return "";
  const date = String(value).includes("T") ? new Date(value) : new Date(`${value}T00:00:00`);
  return new Intl.DateTimeFormat("es-MX", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatMonthLabel(monthKey) {
  if (!monthKey) return "";
  const [year, month] = monthKey.split("-").map(Number);
  const label = new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric" }).format(
    new Date(year, month - 1, 1),
  );
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function getMonthKey(value) {
  const date = value instanceof Date ? value : new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function isInCurrentMonth(value, reference = new Date()) {
  if (!value) return false;
  const date = new Date(value);
  return date.getFullYear() === reference.getFullYear() && date.getMonth() === reference.getMonth();
}

export const DEADLINE_TYPES = [
  { id: "termino", label: "Término procesal" },
  { id: "audiencia", label: "Audiencia" },
  { id: "presentacion", label: "Presentación / Escrito" },
  { id: "cita", label: "Cita con cliente" },
  { id: "pago", label: "Pago / Facturación" },
  { id: "otro", label: "Otro" },
];

export function getDeadlineTypeLabel(typeId) {
  return DEADLINE_TYPES.find((item) => item.id === typeId)?.label || "Otro";
}

export function daysUntil(dateStr) {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function getDeadlineStatus(deadline) {
  if (deadline?.done) return "done";
  const days = daysUntil(deadline?.dueDate);
  if (days === null) return "upcoming";
  if (days < 0) return "overdue";
  if (days <= 3) return "soon";
  return "upcoming";
}

export function describeDeadlineDays(deadline) {
  if (deadline?.done) return "Cumplido";
  const days = daysUntil(deadline?.dueDate);
  if (days === null) return "";
  if (days < -1) return `Venció hace ${Math.abs(days)} días`;
  if (days === -1) return "Venció ayer";
  if (days === 0) return "Vence hoy";
  if (days === 1) return "Vence mañana";
  return `Faltan ${days} días`;
}

export function sortDeadlines(deadlines) {
  return [...deadlines].sort((a, b) => {
    if (Boolean(a.done) !== Boolean(b.done)) return a.done ? 1 : -1;
    return String(a.dueDate || "").localeCompare(String(b.dueDate || ""));
  });
}

export function getProjectTotals(project, entries, expenses = []) {
  const projectEntries = entries.filter((entry) => entry.projectId === project?.id && isCountedEntry(entry));
  const projectExpenses = expenses.filter((expense) => expense.projectId === project?.id && isCountedEntry(expense));
  const billableEntries = projectEntries.filter((entry) => entry.billable !== false);

  const totalSeconds = projectEntries.reduce((sum, entry) => sum + Number(entry.durationSeconds || 0), 0);
  const roundedBillableSeconds = billableEntries.reduce((sum, entry) => sum + getEntryBillableSeconds(entry), 0);
  const timeTotal = billableEntries.reduce((sum, entry) => {
    const rate = Number(entry.rateOverride || project?.hourlyRate || 0);
    return sum + (getEntryBillableSeconds(entry) / 3600) * rate;
  }, 0);

  const invoicedTimeTotal = billableEntries
    .filter((entry) => entry.invoiced)
    .reduce((sum, entry) => sum + getEntryAmount(entry, project), 0);
  const pendingTimeTotal = timeTotal - invoicedTimeTotal;

  const expenseTotal = projectExpenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
  const subtotal = timeTotal + expenseTotal;
  const ivaAmount = project?.chargeIva ? subtotal * 0.16 : 0;

  return {
    totalSeconds,
    billableSeconds: roundedBillableSeconds,
    invoicedTimeTotal,
    pendingTimeTotal,
    entryCount: projectEntries.length,
    expenseCount: projectExpenses.length,
    timeTotal,
    expenseTotal,
    subtotal,
    ivaAmount,
    grandTotal: subtotal + ivaAmount,
  };
}

export function getConceptBreakdown(project, entries, concepts = []) {
  const projectEntries = entries.filter((entry) => entry.projectId === project?.id && isCountedEntry(entry));
  const conceptMap = new Map();

  conceptMap.set("", {
    id: "",
    name: "General del proyecto",
    description: "Tiempo no asignado a una actividad específica.",
    totalSeconds: 0,
    billableSeconds: 0,
    amount: 0,
    entryCount: 0,
  });

  concepts
    .filter((concept) => concept.projectId === project?.id)
    .forEach((concept) => {
      conceptMap.set(concept.id, {
        id: concept.id,
        name: concept.name || "Actividad",
        description: concept.description || "",
        totalSeconds: 0,
        billableSeconds: 0,
        amount: 0,
        entryCount: 0,
      });
    });

  projectEntries.forEach((entry) => {
    const conceptId = entry.conceptId || "";
    if (!conceptMap.has(conceptId)) {
      conceptMap.set(conceptId, {
        id: conceptId,
        name: "Actividad eliminada",
        description: "",
        totalSeconds: 0,
        billableSeconds: 0,
        amount: 0,
        entryCount: 0,
      });
    }

    const row = conceptMap.get(conceptId);
    const billableSeconds = getEntryBillableSeconds(entry);
    const rate = Number(entry.rateOverride || project?.hourlyRate || 0);
    row.totalSeconds += Number(entry.durationSeconds || 0);
    row.billableSeconds += billableSeconds;
    row.amount += (billableSeconds / 3600) * rate;
    row.entryCount += 1;
  });

  return Array.from(conceptMap.values())
    .filter((row) => row.entryCount > 0 || row.id)
    .sort((a, b) => {
      if (a.id === "") return 1;
      if (b.id === "") return -1;
      return a.name.localeCompare(b.name);
    });
}

export function getAnnualWorkTotals(entries, projectId = null) {
  const filteredEntries = entries.filter(
    (entry) => (!projectId || entry.projectId === projectId) && isCountedEntry(entry),
  );
  const annualMap = filteredEntries.reduce((accumulator, entry) => {
    const year = entry.startAt ? new Date(entry.startAt).getFullYear() : new Date().getFullYear();
    if (!accumulator[year]) {
      accumulator[year] = {
        year,
        totalSeconds: 0,
        billableSeconds: 0,
        entryCount: 0,
      };
    }

    accumulator[year].totalSeconds += Number(entry.durationSeconds || 0);
    accumulator[year].billableSeconds += getEntryBillableSeconds(entry);
    accumulator[year].entryCount += 1;
    return accumulator;
  }, {});

  return Object.values(annualMap).sort((a, b) => b.year - a.year);
}

export function getMonthWorkTotals(entries, projectId = null, reference = new Date()) {
  const filtered = entries.filter(
    (entry) =>
      (!projectId || entry.projectId === projectId) &&
      isInCurrentMonth(entry.startAt, reference) &&
      isCountedEntry(entry),
  );
  return {
    totalSeconds: filtered.reduce((sum, entry) => sum + Number(entry.durationSeconds || 0), 0),
    billableSeconds: filtered.reduce((sum, entry) => sum + getEntryBillableSeconds(entry), 0),
    entryCount: filtered.length,
  };
}

export function getFeesByCurrency(projects, entries, { onlyPending = false, monthOnly = false } = {}) {
  const map = new Map();
  projects.forEach((project) => {
    const currency = project.currency || "USD";
    const amount = entries
      .filter(
        (entry) =>
          entry.projectId === project.id &&
          entry.billable !== false &&
          isCountedEntry(entry) &&
          (!onlyPending || !entry.invoiced) &&
          (!monthOnly || isInCurrentMonth(entry.startAt)),
      )
      .reduce((sum, entry) => sum + getEntryAmount(entry, project), 0);
    map.set(currency, (map.get(currency) || 0) + amount);
  });
  return Array.from(map.entries())
    .map(([currency, amount]) => ({ currency, amount }))
    .filter((row) => row.amount > 0.005)
    .sort((a, b) => b.amount - a.amount);
}
