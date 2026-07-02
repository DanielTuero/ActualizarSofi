import {
  formatDate,
  formatDuration,
  formatHours,
  formatMoney,
  getConceptBreakdown,
  getEntryAmount,
  getEntryBillableSeconds,
  getEntryRate,
  getProjectTotals,
  isCountedEntry,
  slugify,
} from "./formatters";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function downloadBlob(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function getReportLogoSource() {
  const publicLogoUrl = `${import.meta.env.BASE_URL || "/"}sgr-arbitration.png`;

  try {
    const response = await fetch(publicLogoUrl);
    if (!response.ok) throw new Error(`Logo request failed with status ${response.status}`);
    return await blobToDataUrl(await response.blob());
  } catch {
    return publicLogoUrl;
  }
}

function toCsvCell(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const SMALL_NUMBERS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen",
];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function wordsUnderThousand(value) {
  const parts = [];
  let number = value;
  if (number >= 100) {
    parts.push(`${SMALL_NUMBERS[Math.floor(number / 100)]} hundred`);
    number %= 100;
  }
  if (number >= 20) {
    const tensWord = TENS[Math.floor(number / 10)];
    number %= 10;
    if (number > 0) {
      parts.push(`${tensWord}-${SMALL_NUMBERS[number]}`);
      number = 0;
    } else {
      parts.push(tensWord);
    }
  }
  if (number > 0) parts.push(SMALL_NUMBERS[number]);
  return parts.join(" ");
}

function numberToEnglishWords(value) {
  let number = Math.max(0, Math.floor(Number(value) || 0));
  if (number === 0) return "Zero";
  const parts = [];
  const scales = [
    [1_000_000_000, "billion"],
    [1_000_000, "million"],
    [1_000, "thousand"],
  ];
  scales.forEach(([size, name]) => {
    if (number >= size) {
      parts.push(`${wordsUnderThousand(Math.floor(number / size))} ${name}`);
      number %= size;
    }
  });
  if (number > 0) parts.push(wordsUnderThousand(number));
  const words = parts.join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function amountToEnglishWords(amount, currency) {
  const safeAmount = Math.max(0, Number(amount) || 0);
  let whole = Math.floor(safeAmount);
  let cents = Math.round((safeAmount - whole) * 100);
  if (cents === 100) {
    whole += 1;
    cents = 0;
  }
  const currencyNames = {
    USD: "Dollars USD",
    MXN: "Mexican Pesos MXN",
    EUR: "Euros EUR",
    COP: "Colombian Pesos COP",
  };
  return `${numberToEnglishWords(whole)} ${String(cents).padStart(2, "0")}/100 ${currencyNames[currency] || currency}`;
}

const SMALL_NUMBERS_ES = [
  "cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez",
  "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve",
  "veinte", "veintiuno", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve",
];
const TENS_ES = ["", "", "veinte", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];
const HUNDREDS_ES = ["", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"];

function wordsUnderThousandEs(value) {
  if (value === 100) return "cien";
  const parts = [];
  let number = value;
  if (number >= 100) {
    parts.push(HUNDREDS_ES[Math.floor(number / 100)]);
    number %= 100;
  }
  if (number < 30) {
    if (number > 0) parts.push(SMALL_NUMBERS_ES[number]);
  } else {
    const tensWord = TENS_ES[Math.floor(number / 10)];
    const unit = number % 10;
    parts.push(unit ? `${tensWord} y ${SMALL_NUMBERS_ES[unit]}` : tensWord);
  }
  return parts.join(" ");
}

function numberToSpanishWords(value) {
  let number = Math.max(0, Math.floor(Number(value) || 0));
  if (number === 0) return "Cero";
  const parts = [];
  if (number >= 1_000_000) {
    const millions = Math.floor(number / 1_000_000);
    parts.push(millions === 1 ? "un millón" : `${numberToSpanishWords(millions).toLowerCase()} millones`);
    number %= 1_000_000;
  }
  if (number >= 1_000) {
    const thousands = Math.floor(number / 1_000);
    parts.push(thousands === 1 ? "mil" : `${wordsUnderThousandEs(thousands)} mil`);
    number %= 1_000;
  }
  if (number > 0) parts.push(wordsUnderThousandEs(number));
  const words = parts.join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function amountToSpanishWords(amount, currency) {
  const safeAmount = Math.max(0, Number(amount) || 0);
  let whole = Math.floor(safeAmount);
  let cents = Math.round((safeAmount - whole) * 100);
  if (cents === 100) {
    whole += 1;
    cents = 0;
  }
  const currencyNames = {
    USD: "Dólares USD",
    MXN: "Pesos mexicanos MXN",
    EUR: "Euros EUR",
    COP: "Pesos colombianos COP",
  };
  return `${numberToSpanishWords(whole)} ${String(cents).padStart(2, "0")}/100 ${currencyNames[currency] || currency}`;
}

function toReportDate(value) {
  const text = String(value || "");
  return new Date(/^\d{4}-\d{2}-\d{2}$/.test(text) ? `${text}T12:00:00` : value);
}

function formatEnglishDate(value) {
  return new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" }).format(toReportDate(value));
}

function formatReportDate(value, language) {
  if (language === "es") {
    return new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", year: "numeric" }).format(toReportDate(value));
  }
  return formatEnglishDate(value);
}

function toReportDateKey(value) {
  const text = String(value || "");
  const dateOnly = text.match(/^(\d{4}-\d{2}-\d{2})$/);
  if (dateOnly) return dateOnly[1];
  const date = toReportDate(value);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isWithinReportRange(value, startDate, endDate) {
  const date = toReportDateKey(value);
  return Boolean(date) && (!startDate || date >= startDate) && (!endDate || date <= endDate);
}

export function exportBackup(state) {
  const payload = { ...state, activeTimers: [], exportedAt: new Date().toISOString() };
  delete payload.activeTimer;
  delete payload.reportProfile;
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(`respaldo-despacho-${stamp}.json`, JSON.stringify(payload, null, 2), "application/json");
}

export function exportTimeCsv(project, entries, concepts = [], expenses = []) {
  const projectEntries = entries.filter((entry) => entry.projectId === project.id && isCountedEntry(entry));
  const header = [
    "Fecha",
    "Actividad",
    "Descripcion",
    "Notas",
    "Inicio",
    "Fin",
    "Duracion real",
    "Horas reales",
    "Horas cobrables",
    "Facturable",
    "Facturado",
    "Tarifa",
    "Importe",
  ];

  const rows = projectEntries.map((entry) => {
    const concept = concepts.find((item) => item.id === entry.conceptId);
    return [
      formatDate(entry.startAt),
      concept?.name || entry.title || "General",
      concept?.description || "",
      entry.notes,
      formatDateTime(entry.startAt),
      formatDateTime(entry.endAt),
      formatDuration(entry.durationSeconds),
      formatHours(entry.durationSeconds),
      formatHours(getEntryBillableSeconds(entry)),
      entry.billable === false ? "No" : "Si",
      entry.invoiced ? "Si" : "No",
      getEntryRate(entry, project).toFixed(2),
      getEntryAmount(entry, project).toFixed(2),
    ];
  });

  const totals = getProjectTotals(project, entries, expenses);
  rows.push([]);
  rows.push([
    "Totales",
    "",
    "",
    "",
    "",
    "",
    formatDuration(totals.totalSeconds),
    formatHours(totals.totalSeconds),
    formatHours(totals.billableSeconds),
    "",
    "",
    "",
    totals.timeTotal.toFixed(2),
  ]);

  const content = [header, ...rows].map((row) => row.map(toCsvCell).join(",")).join("\n");
  downloadBlob(`${slugify(project.name)}-tiempos.csv`, content, "text/csv;charset=utf-8");
}

export function exportExpenseCsv(project, expenses = [], expenseCategories = []) {
  const rows = expenses
    .filter((expense) => expense.projectId === project.id && isCountedEntry(expense))
    .map((expense) => {
      const category = expenseCategories.find((item) => item.id === expense.categoryId);
      return [
        formatDate(expense.date || expense.createdAt),
        category?.name || "Sin categoría",
        category?.description || "",
        expense.description || expense.concept || "",
        Number(expense.amount || 0).toFixed(2),
      ];
    });
  const total = rows.reduce((sum, row) => sum + Number(row[4] || 0), 0);
  rows.push([]);
  rows.push(["Total", "", "", "", total.toFixed(2)]);
  const content = [["Fecha", "Categoría", "Descripción general", "Descripción específica", "Monto"], ...rows]
    .map((row) => row.map(toCsvCell).join(","))
    .join("\n");
  downloadBlob(`${slugify(project.name)}-gastos.csv`, content, "text/csv;charset=utf-8");
}

async function exportScopedReport(project, entries, concepts = [], expenses = [], expenseCategories = [], reportProfile = {}, scope = "all", language = "en", reportInvoiceNumber = "", reportStartDate = "", reportEndDate = "") {
  const reportLanguage = language === "es" ? "es" : "en";
  const copy = {
    en: {
      reportTitles: { times: "Statement of time and activities", expenses: "Statement of expenses", all: "Statement of time, activities and expenses" },
      serviceTitle: (start, end) => `Description of professional services from ${start} to ${end}.`,
      timeDetail: "Time detail", date: "Date", activityNotes: "Activity / Notes", actualHours: "Actual hours",
      billableHours: "Billable hours", rate: "Rate", amount: "Amount",
      noTimes: "No time entries recorded", summaryActivity: "Summary by activity", activity: "Activity",
      entries: "Entries", noSummary: "No time entries to summarize", expensesTitle: "Expenses and disbursements",
      generalProject: "General project", unassignedTime: "Time not assigned to a specific activity.",
      category: "Category", specificDescription: "Specific description", noExpenses: "No expenses recorded",
      noCategory: "Uncategorized", noDescription: "No description", professionalFees: "Professional fees", expenses: "Expenses",
      subtotal: "Subtotal", vat: "VAT", total: "Total", currency: "Currency", client: "Client", invoiceNumber: "Invoice Number",
      paymentTitle: "Payments by wire transfer to:", beneficiary: "Beneficiary:", account: "Account No.:", bank: "Bank:",
      branch: "Branch:", routing: "Routing numbers:", domestic: "Domestic wire transfers:",
    },
    es: {
      reportTitles: { times: "Relación de tiempos y actividades", expenses: "Relación de gastos", all: "Relación de tiempos, actividades y gastos" },
      serviceTitle: (start, end) => `Descripción de servicios profesionales del ${start} al ${end}.`,
      timeDetail: "Detalle de tiempos", date: "Fecha", activityNotes: "Actividad / Notas", actualHours: "Horas reales",
      billableHours: "Horas cobrables", rate: "Tarifa", amount: "Importe",
      noTimes: "Sin tiempos registrados", summaryActivity: "Resumen por actividad", activity: "Actividad",
      entries: "Registros", noSummary: "Sin tiempos para desglosar", expensesTitle: "Gastos y desembolsos",
      generalProject: "General del proyecto", unassignedTime: "Tiempo no asignado a una actividad específica.",
      category: "Categoría", specificDescription: "Descripción específica", noExpenses: "Sin gastos registrados",
      noCategory: "Sin categoría", noDescription: "Sin descripción", professionalFees: "Honorarios profesionales", expenses: "Gastos",
      subtotal: "Subtotal", vat: "IVA", total: "Total", currency: "Moneda", client: "Cliente", invoiceNumber: "Número de factura",
      paymentTitle: "Pagos mediante transferencia bancaria a:", beneficiary: "Beneficiario:", account: "N.º de cuenta:", bank: "Banco:",
      branch: "Sucursal:", routing: "Números de ruta:", domestic: "Domestic wire transfers:",
    },
  }[reportLanguage];
  const includeTimes = scope !== "expenses";
  const includeExpenses = scope !== "times";
  const selectedStartDate = /^\d{4}-\d{2}-\d{2}$/.test(reportStartDate) ? reportStartDate : "";
  const selectedEndDate = /^\d{4}-\d{2}-\d{2}$/.test(reportEndDate) ? reportEndDate : "";
  const allProjectEntries = entries.filter((entry) => entry.projectId === project.id && isCountedEntry(entry));
  const allProjectExpenses = expenses.filter((expense) => expense.projectId === project.id && isCountedEntry(expense));
  const projectEntries = [...allProjectEntries.filter((entry) =>
    isWithinReportRange(entry.startAt, selectedStartDate, selectedEndDate),
  )].sort(
    (a, b) => new Date(a.startAt) - new Date(b.startAt),
  );
  const projectExpenses = allProjectExpenses.filter((expense) =>
    isWithinReportRange(expense.date || expense.createdAt, selectedStartDate, selectedEndDate),
  );
  const totals = getProjectTotals(project, projectEntries, projectExpenses);
  const conceptBreakdown = getConceptBreakdown(project, projectEntries, concepts);
  const currency = project.currency || "USD";
  const scopedSubtotal = scope === "times" ? totals.timeTotal : scope === "expenses" ? totals.expenseTotal : totals.subtotal;
  const scopedIva = project.chargeIva ? scopedSubtotal * 0.16 : 0;
  const scopedTotal = scopedSubtotal + scopedIva;
  const vatRate = project.chargeIva ? 16 : 0;
  const reportDates = [
    ...projectEntries.flatMap((entry) => [entry.startAt, entry.endAt || entry.startAt]),
    ...projectExpenses.map((expense) => expense.date || expense.createdAt),
  ]
    .map(toReportDate)
    .filter((value) => !Number.isNaN(value.getTime()));
  const today = new Date();
  const serviceStart = selectedStartDate
    ? toReportDate(selectedStartDate)
    : reportDates.length ? new Date(Math.min(...reportDates.map((date) => date.getTime()))) : today;
  const serviceEnd = selectedEndDate
    ? toReportDate(selectedEndDate)
    : reportDates.length ? new Date(Math.max(...reportDates.map((date) => date.getTime()))) : today;
  const serviceTitle = copy.serviceTitle(
    formatReportDate(serviceStart, reportLanguage),
    formatReportDate(serviceEnd, reportLanguage),
  );
  const invoiceNumber = String(reportInvoiceNumber || reportProfile.invoiceNumber || "2/2026").trim();
  const currencyLabels = reportLanguage === "es"
    ? { USD: "Dólares estadounidenses", MXN: "Pesos mexicanos", EUR: "Euros", COP: "Pesos colombianos" }
    : { USD: "US Dollars", MXN: "Mexican Pesos", EUR: "Euros", COP: "Colombian Pesos" };
  const currencyLabel = currencyLabels[currency] || currency;
  const reportTitle = copy.reportTitles[scope];
  const fileSuffix = scope === "times" ? "reporte-tiempos" : scope === "expenses" ? "reporte-gastos" : "relacion-honorarios";
  const logoSource = await getReportLogoSource();

  const timeRows = projectEntries
    .map((entry) => {
      const concept = concepts.find((item) => item.id === entry.conceptId);
      return `
        <tr>
          <td>${escapeHtml(formatReportDate(entry.startAt, reportLanguage))}</td>
          <td><strong>${escapeHtml(concept?.name || entry.title || "General")}</strong>${
            entry.notes ? `<br /><span class="note">${escapeHtml(entry.notes)}</span>` : ""
          }</td>
          <td class="num">${escapeHtml(formatHours(entry.durationSeconds))}</td>
          <td class="num">${escapeHtml(formatHours(getEntryBillableSeconds(entry)))}</td>
          <td class="num">${escapeHtml(formatMoney(getEntryRate(entry, project), currency))}</td>
          <td class="num">${escapeHtml(formatMoney(getEntryAmount(entry, project), currency))}</td>
        </tr>`;
    })
    .join("");

  const breakdownRows = conceptBreakdown
    .map((row) => {
      const rowName = row.id === "" ? copy.generalProject : row.name;
      const rowDescription = row.id === "" ? copy.unassignedTime : row.description;
      return `
        <tr>
          <td><strong>${escapeHtml(rowName)}</strong>${
            rowDescription ? `<br /><span class="note">${escapeHtml(rowDescription)}</span>` : ""
          }</td>
          <td class="num">${escapeHtml(row.entryCount)}</td>
          <td class="num">${escapeHtml(formatHours(row.totalSeconds))}</td>
          <td class="num">${escapeHtml(formatHours(row.billableSeconds))}</td>
          <td class="num">${escapeHtml(formatMoney(row.amount, currency))}</td>
        </tr>`;
    })
    .join("");

  const expenseRows = projectExpenses
    .map((expense) => {
      const category = expenseCategories.find((item) => item.id === expense.categoryId);
      return `
        <tr>
          <td><strong>${escapeHtml(category?.name || copy.noCategory)}</strong>${
            category?.description ? `<br /><span class="note">${escapeHtml(category.description)}</span>` : ""
          }</td>
          <td>${escapeHtml(expense.description || expense.concept || copy.noDescription)}</td>
          <td>${escapeHtml(formatReportDate(expense.date || expense.createdAt, reportLanguage))}</td>
          <td class="num">${escapeHtml(formatMoney(expense.amount || 0, currency))}</td>
        </tr>`;
    })
    .join("");

  const timeSections = includeTimes
    ? `
  <h2>${copy.timeDetail}</h2>
  <table>
    <thead>
      <tr>
        <th>${copy.date}</th>
        <th>${copy.activityNotes}</th>
        <th class="num">${copy.actualHours}</th>
        <th class="num">${copy.billableHours}</th>
        <th class="num">${copy.rate}</th>
        <th class="num">${copy.amount}</th>
      </tr>
    </thead>
    <tbody>${timeRows || `<tr><td colspan="6">${copy.noTimes}</td></tr>`}</tbody>
  </table>

  <h2>${copy.summaryActivity}</h2>
  <table>
    <thead>
      <tr>
        <th>${copy.activity}</th>
        <th class="num">${copy.entries}</th>
        <th class="num">${copy.actualHours}</th>
        <th class="num">${copy.billableHours}</th>
        <th class="num">${copy.amount}</th>
      </tr>
    </thead>
    <tbody>${breakdownRows || `<tr><td colspan="5">${copy.noSummary}</td></tr>`}</tbody>
  </table>`
    : "";

  const expenseSection = includeExpenses
    ? `
  <h2>${copy.expensesTitle}</h2>
  <table>
    <thead>
      <tr>
        <th>${copy.category}</th>
        <th>${copy.specificDescription}</th>
        <th>${copy.date}</th>
        <th class="num">${copy.amount}</th>
      </tr>
    </thead>
    <tbody>${expenseRows || `<tr><td colspan="4">${copy.noExpenses}</td></tr>`}</tbody>
  </table>`
    : "";

  const totalsRows = `
      ${includeTimes ? `<tr><td>${copy.actualHours}</td><td class="num">${escapeHtml(formatHours(totals.totalSeconds))}</td></tr>` : ""}
      ${includeTimes ? `<tr><td>${copy.billableHours}</td><td class="num">${escapeHtml(formatHours(totals.billableSeconds))}</td></tr>` : ""}
      ${includeTimes ? `<tr><td>${copy.professionalFees}</td><td class="num">${escapeHtml(formatMoney(totals.timeTotal, currency))}</td></tr>` : ""}
      ${includeExpenses ? `<tr><td>${copy.expenses}</td><td class="num">${escapeHtml(formatMoney(totals.expenseTotal, currency))}</td></tr>` : ""}
      <tr><td>${copy.subtotal}</td><td class="num">${escapeHtml(formatMoney(scopedSubtotal, currency))}</td></tr>
      <tr><td>${copy.vat} (${vatRate.toFixed(1)}%)</td><td class="num">${escapeHtml(formatMoney(scopedIva, currency))}</td></tr>
      <tr class="grand"><td>${copy.total}</td><td class="num">
        ${escapeHtml(formatMoney(scopedTotal, currency))}
        <span class="amount-words">(${escapeHtml(
          reportLanguage === "es" ? amountToSpanishWords(scopedTotal, currency) : amountToEnglishWords(scopedTotal, currency),
        )})</span>
      </td></tr>`;

  const html = `<!doctype html>
<html lang="${reportLanguage}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(reportTitle)} — ${escapeHtml(project.name)}</title>
  <style>
    :root { color-scheme: light; }
    body { font-family: Georgia, "Times New Roman", serif; color: #1f2733; margin: 34px 48px; background: #fff; }
    header { margin-bottom: 28px; }
    .masthead { display: flex; justify-content: space-between; align-items: flex-end; gap: 28px;
      border-bottom: 3px double #1b2a4a; padding-bottom: 16px; }
    .title-accent { width: 54px; height: 4px; background: #c9a227; margin-bottom: 12px; }
    .report-heading { margin: 0; color: #1b2a4a; font-size: 25px; line-height: 1.25;
      letter-spacing: 0.02em; white-space: nowrap; }
    .logo-frame { flex: 0 0 auto; width: 132px; height: 94px; overflow: hidden;
      background: #fff; display: flex; justify-content: flex-end; }
    .identity-logo { display: block; width: 132px; height: 110px; object-fit: contain;
      object-position: right center; background: #fff; filter: brightness(1.055); }
    .matter-block { text-align: center; margin-top: 22px; }
    .matter-name { color: #1b2a4a; font-size: 20px; font-weight: bold; letter-spacing: 0.03em; }
    .matter-number { margin-top: 5px; font-family: Arial, sans-serif; color: #a07d1c; font-size: 11.5px;
      font-weight: bold; letter-spacing: 0.2em; text-transform: uppercase; }
    .client-line { margin-top: 9px; font-family: Arial, sans-serif; color: #55606e; font-size: 12.5px; }
    .client-line strong { color: #1f2733; }
    .service-title { margin: 13px auto 0; max-width: 64ch; text-align: center; font-style: italic;
      color: #3d4655; font-size: 14px; line-height: 1.45; }
    .meta-band { display: grid; grid-template-columns: repeat(3, 1fr); margin-top: 22px;
      border-top: 1px solid #d8d2c4; border-bottom: 1px solid #d8d2c4; background: #faf8f3; }
    .meta-band > div { padding: 11px 14px; text-align: center; border-left: 1px solid #e4e0d5; min-width: 0; }
    .meta-band > div:first-child { border-left: 0; }
    .meta-band span { display: block; font-family: Arial, sans-serif; font-size: 9.5px; letter-spacing: 0.18em;
      text-transform: uppercase; color: #a07d1c; margin-bottom: 4px; }
    .meta-band strong { color: #1b2a4a; font-size: 13.5px; }
    h1 { font-size: 26px; margin: 0 0 4px; color: #1b2a4a; }
    h2 { font-size: 15px; margin: 30px 0 8px; color: #1b2a4a; letter-spacing: 0.04em;
      text-transform: uppercase; border-bottom: 1px solid #d8d2c4; padding-bottom: 6px; }
    table { border-collapse: collapse; width: 100%; margin-top: 8px; font-family: Arial, sans-serif; }
    th { background: #1b2a4a; color: #fff; text-align: left; font-size: 10.5px; letter-spacing: 0.06em;
      text-transform: uppercase; padding: 8px 10px; }
    td { border-bottom: 1px solid #e4e0d5; padding: 8px 10px; font-size: 12px; vertical-align: top; }
    tbody tr:nth-child(even) { background: #faf8f3; }
    .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .note { color: #6b7280; font-size: 11px; }
    .closing-grid { display: flex; align-items: flex-start; gap: 32px; margin-top: 28px; }
    .totals { flex: 0 1 58%; width: 58%; max-width: 540px; margin: 0 0 0 auto; }
    .totals td { padding: 7px 10px; }
    .totals td:first-child { font-weight: bold; color: #3d4655; }
    .totals .grand td { background: #1b2a4a; color: #fff; font-weight: bold; font-size: 13px; }
    .amount-words { display: block; margin-top: 5px; white-space: normal; font-size: 11px; font-weight: normal; line-height: 1.35; }
    .payment-instructions { flex: 1 1 0; min-width: 0; padding-top: 5px;
      font-family: Arial, sans-serif; font-size: 12px; line-height: 1.7; }
    .payment-instructions h3 { margin: 0 0 8px; color: #1b2a4a; font-family: Georgia, "Times New Roman", serif; font-size: 15px; }
    .payment-instructions strong { display: inline-block; min-width: 92px; color: #3d4655; }
    .routing-line { padding-left: 18px; }
    @media (max-width: 720px) {
      .masthead { flex-direction: column-reverse; align-items: flex-start; gap: 16px; }
      .report-heading { max-width: none; }
      .meta-band { grid-template-columns: 1fr; }
      .meta-band > div { border-left: 0; border-top: 1px solid #e4e0d5; }
      .meta-band > div:first-child { border-top: 0; }
      .closing-grid { display: block; }
      .totals { width: 100%; margin-top: 24px; }
    }
    @media print { body { margin: 18px 24px 24px; } }
  </style>
</head>
<body>
  <header>
    <div class="masthead">
      <div>
        <div class="title-accent"></div>
        <h1 class="report-heading">${escapeHtml(reportTitle)}</h1>
      </div>
      <div class="logo-frame">
        <img class="identity-logo" src="${escapeHtml(logoSource)}" alt="SGR Arbitration" />
      </div>
    </div>

    <div class="matter-block">
      <div class="matter-name">${escapeHtml(project.name)}</div>
      ${project.matterNumber ? `<div class="matter-number">${escapeHtml(project.matterNumber)}</div>` : ""}
      ${project.client ? `<div class="client-line">${copy.client}: <strong>${escapeHtml(project.client)}</strong></div>` : ""}
      <p class="service-title">${escapeHtml(serviceTitle)}</p>
    </div>

    <div class="meta-band">
      <div><span>${copy.date}</span><strong>${escapeHtml(formatReportDate(today, reportLanguage))}</strong></div>
      <div><span>${copy.currency}</span><strong>${escapeHtml(currencyLabel)}</strong></div>
      <div><span>${copy.invoiceNumber}</span><strong>${escapeHtml(invoiceNumber)}</strong></div>
    </div>
  </header>

  ${timeSections}
  ${expenseSection}

  <div class="closing-grid">
    <section class="payment-instructions">
      <h3>${copy.paymentTitle}</h3>
      <div><strong>${copy.beneficiary}</strong> ${escapeHtml(reportProfile.beneficiary || "—")}</div>
      <div><strong>${copy.account}</strong> ${escapeHtml(reportProfile.accountNumber || "—")}</div>
      <div><strong>${copy.bank}</strong> ${escapeHtml(reportProfile.bank || "—")}</div>
      <div><strong>${copy.branch}</strong> ${escapeHtml(reportProfile.branch || "—")}</div>
      <div><strong>${copy.routing}</strong></div>
      <div class="routing-line">● ${copy.domestic} ${escapeHtml(reportProfile.domesticRouting || "—")}</div>
    </section>

    <table class="totals">
      <tbody>${totalsRows}</tbody>
    </table>
  </div>
</body>
</html>`;

  downloadBlob(`${slugify(project.name)}-${fileSuffix}-${reportLanguage}.html`, html, "text/html;charset=utf-8");
}

export function exportProfessionalTable(project, entries, concepts = [], expenses = [], expenseCategories = [], reportProfile = {}, language = "en", invoiceNumber = "", startDate = "", endDate = "") {
  exportScopedReport(project, entries, concepts, expenses, expenseCategories, reportProfile, "all", language, invoiceNumber, startDate, endDate);
}

export function exportTimeReport(project, entries, concepts = [], reportProfile = {}, language = "en", invoiceNumber = "", startDate = "", endDate = "") {
  exportScopedReport(project, entries, concepts, [], [], reportProfile, "times", language, invoiceNumber, startDate, endDate);
}

export function exportExpenseReport(project, expenses = [], expenseCategories = [], reportProfile = {}, language = "en", invoiceNumber = "", startDate = "", endDate = "") {
  exportScopedReport(project, [], [], expenses, expenseCategories, reportProfile, "expenses", language, invoiceNumber, startDate, endDate);
}
