import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";

function toDateInputValue(value) {
  const text = String(value || "");
  const dateOnly = text.match(/^(\d{4}-\d{2}-\d{2})$/);
  if (dateOnly) return dateOnly[1];

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getAvailableRange(dateValues) {
  const dates = dateValues.map(toDateInputValue).filter(Boolean).sort();
  const today = toDateInputValue(new Date());
  return { start: dates[0] || today, end: dates.at(-1) || today };
}

function ReportDownloadControl({ onExport, className = "", dateValues = [], rangeKey = "" }) {
  const [language, setLanguage] = useState("en");
  const availableRange = getAvailableRange(dateValues);
  const [startDate, setStartDate] = useState(availableRange.start);
  const [endDate, setEndDate] = useState(availableRange.end);
  const rangeIdentity = `${rangeKey}|${availableRange.start}|${availableRange.end}`;

  useEffect(() => {
    setStartDate(availableRange.start);
    setEndDate(availableRange.end);
  }, [rangeIdentity]);

  function handleExport() {
    if (!startDate || !endDate) {
      window.alert("Selecciona las fechas de inicio y fin del reporte.");
      return;
    }
    if (startDate > endDate) {
      window.alert("La fecha inicial no puede ser posterior a la fecha final.");
      return;
    }
    const invoiceNumber = window.prompt(
      language === "es" ? "Número de reporte / factura:" : "Report / invoice number:",
      "2/2026",
    );
    if (invoiceNumber === null) return;
    const trimmedNumber = invoiceNumber.trim();
    if (!trimmedNumber) {
      window.alert(language === "es" ? "Agrega el número del reporte o factura." : "Enter the report or invoice number.");
      return;
    }
    onExport(language, trimmedNumber, startDate, endDate);
  }

  return (
    <span className={`report-download-control ${className}`.trim()}>
      <select
        value={language}
        aria-label="Idioma del reporte"
        title="Idioma del reporte"
        onChange={(event) => setLanguage(event.target.value)}
      >
        <option value="en">English</option>
        <option value="es">Español</option>
      </select>
      <span className="report-period">
        <label title="Fecha inicial del reporte">
          <span>Desde</span>
          <input
            type="date"
            value={startDate}
            max={endDate || undefined}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </label>
        <label title="Fecha final del reporte">
          <span>Hasta</span>
          <input
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </label>
      </span>
      <button type="button" className="ghost-button" title="Descargar reporte" onClick={handleExport}>
        <Download size={16} />
        Reporte
      </button>
    </span>
  );
}

export default ReportDownloadControl;
