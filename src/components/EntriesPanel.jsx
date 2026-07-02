import React, { useEffect, useMemo, useState } from "react";
import { BadgeCheck, BadgeDollarSign, Eye, EyeOff, FileSpreadsheet, Pencil, Plus, Search, Trash2 } from "lucide-react";
import {
  combineDateTime,
  formatDate,
  formatDuration,
  formatHours,
  formatMoney,
  formatMonthLabel,
  getEntryAmount,
  getEntryBillableSeconds,
  getMonthKey,
  secondsBetween,
  toDateInput,
  toTimeInput,
} from "../lib/formatters";
import EntryFormModal from "./EntryFormModal";
import Pagination from "./Pagination";
import ReportDownloadControl from "./ReportDownloadControl";

const VIEW_LIMIT = 100;
const PAGE_SIZE = 20;

function buildEntryForm(entry) {
  if (!entry) {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    return {
      date: toDateInput(now),
      startTime: toTimeInput(oneHourAgo),
      endTime: toTimeInput(now),
      conceptId: "",
      notes: "",
      billable: true,
      rateOverride: "",
    };
  }
  return {
    date: toDateInput(entry.startAt),
    startTime: toTimeInput(entry.startAt),
    endTime: toTimeInput(entry.endAt),
    conceptId: entry.conceptId || "",
    notes: entry.notes || "",
    billable: entry.billable !== false,
    rateOverride: entry.rateOverride ? String(entry.rateOverride) : "",
  };
}

function EntriesPanel({ project, entries, concepts, onAdd, onUpdate, onDelete, onToggleInvoiced, onToggleExcluded, onExportCsv, onExportReport, onNotice }) {
  const [filters, setFilters] = useState({ text: "", month: "", conceptId: "", status: "" });
  const [editor, setEditor] = useState(null); // { entryId | null, form }
  const [page, setPage] = useState(1);

  const recentEntries = useMemo(() => entries.slice(0, VIEW_LIMIT), [entries]);

  const months = useMemo(() => {
    const keys = new Set(recentEntries.map((entry) => getMonthKey(entry.startAt)));
    return Array.from(keys).sort().reverse();
  }, [recentEntries]);

  const filtered = useMemo(() => {
    const text = filters.text.trim().toLowerCase();
    return recentEntries.filter((entry) => {
      if (filters.month && getMonthKey(entry.startAt) !== filters.month) return false;
      if (filters.conceptId && (entry.conceptId || "") !== filters.conceptId) return false;
      if (filters.status === "pendiente" && (entry.invoiced || entry.billable === false || entry.excluded)) return false;
      if (filters.status === "facturado" && !entry.invoiced) return false;
      if (filters.status === "no-facturable" && entry.billable !== false) return false;
      if (filters.status === "excluido" && !entry.excluded) return false;
      if (text) {
        const concept = concepts.find((item) => item.id === entry.conceptId);
        const haystack = `${concept?.name || ""} ${entry.title || ""} ${entry.notes || ""}`.toLowerCase();
        if (!haystack.includes(text)) return false;
      }
      return true;
    });
  }, [recentEntries, filters, concepts]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageEntries = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => setPage(1), [filters]);
  useEffect(() => setPage(1), [entries.length]);
  useEffect(() => setPage((current) => Math.min(current, pageCount)), [pageCount]);

  const filteredTotals = useMemo(() => {
    const counted = filtered.filter((entry) => !entry.excluded);
    const totalSeconds = counted.reduce((sum, entry) => sum + Number(entry.durationSeconds || 0), 0);
    const billableSeconds = counted.reduce((sum, entry) => sum + getEntryBillableSeconds(entry), 0);
    const amount = counted.reduce((sum, entry) => sum + getEntryAmount(entry, project), 0);
    return { totalSeconds, billableSeconds, amount };
  }, [filtered, project]);

  function submitEditor(form) {
    const startAt = combineDateTime(form.date, form.startTime);
    const endAt = combineDateTime(form.date, form.endTime);
    const durationSeconds = secondsBetween(startAt, endAt);
    if (!startAt || !endAt || durationSeconds <= 0) {
      onNotice("Revisa la fecha y las horas del registro.");
      return;
    }
    if (editor.entryId) {
      onUpdate(editor.entryId, form, { startAt, endAt, durationSeconds });
    } else {
      onAdd(form, { startAt, endAt, durationSeconds });
    }
    setEditor(null);
  }

  const hasFilters = filters.text || filters.month || filters.conceptId || filters.status;

  return (
    <section className="data-panel entries-panel">
      <div className="panel-title">
        <h3>Registro de tiempos</h3>
        <div className="panel-actions">
          <button type="button" className="ghost-button" title="Descargar CSV exclusivo de tiempos" onClick={onExportCsv}>
            <FileSpreadsheet size={16} />
            CSV
          </button>
          <ReportDownloadControl
            onExport={onExportReport}
            rangeKey={`${project.id}:times`}
            dateValues={entries.filter((entry) => !entry.excluded).flatMap((entry) => [entry.startAt, entry.endAt || entry.startAt])}
          />
          <button type="button" className="text-button compact" onClick={() => setEditor({ entryId: null, form: buildEntryForm(null) })}>
            <Plus size={16} />
            Registro manual
          </button>
        </div>
      </div>

      <div className="filters-bar">
        <label className="filter-search">
          <Search size={15} />
          <input
            value={filters.text}
            onChange={(event) => setFilters((prev) => ({ ...prev, text: event.target.value }))}
            placeholder="Buscar en actividades y notas…"
          />
        </label>
        <select value={filters.month} onChange={(event) => setFilters((prev) => ({ ...prev, month: event.target.value }))}>
          <option value="">Todos los meses</option>
          {months.map((month) => (
            <option key={month} value={month}>
              {formatMonthLabel(month)}
            </option>
          ))}
        </select>
        <select
          value={filters.conceptId}
          onChange={(event) => setFilters((prev) => ({ ...prev, conceptId: event.target.value }))}
        >
          <option value="">Todas las actividades</option>
          {concepts.map((concept) => (
            <option key={concept.id} value={concept.id}>
              {concept.name}
            </option>
          ))}
        </select>
        <select value={filters.status} onChange={(event) => setFilters((prev) => ({ ...prev, status: event.target.value }))}>
          <option value="">Todos los estados</option>
          <option value="pendiente">Por facturar</option>
          <option value="facturado">Facturados</option>
          <option value="no-facturable">No facturables</option>
          <option value="excluido">No contados</option>
        </select>
      </div>

      {hasFilters && (
        <div className="filter-summary">
          {filtered.length} registros · {formatHours(filteredTotals.totalSeconds)} hrs reales ·{" "}
          {formatHours(filteredTotals.billableSeconds)} cobrables · {formatMoney(filteredTotals.amount, project.currency)}
        </div>
      )}

      <div className="table-wrap paginated-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Actividad</th>
              <th>Duración</th>
              <th>Cobrable</th>
              <th>Importe</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan="7" className="muted-cell">
                  {hasFilters ? "Sin registros con estos filtros" : "Sin tiempos registrados"}
                </td>
              </tr>
            ) : (
              pageEntries.map((entry) => {
                const concept = concepts.find((item) => item.id === entry.conceptId);
                const billableSeconds = getEntryBillableSeconds(entry);
                return (
                  <tr key={entry.id} className={entry.excluded ? "excluded-row" : undefined}>
                    <td>
                      <strong>{formatDate(entry.startAt)}</strong>
                      <small>
                        {toTimeInput(entry.startAt)} – {toTimeInput(entry.endAt)}
                      </small>
                    </td>
                    <td>
                      <strong>{concept?.name || entry.title || "General del asunto"}</strong>
                      {entry.notes && <small>{entry.notes}</small>}
                      {entry.excluded && <small className="excluded-note">No cuenta en totales ni reportes</small>}
                    </td>
                    <td>{formatDuration(entry.durationSeconds)}</td>
                    <td>
                      <strong>{formatHours(billableSeconds)} hrs</strong>
                      {entry.billable === false ? (
                        <small>No facturable</small>
                      ) : (
                        Number(entry.durationSeconds || 0) < 600 && <small>Menos de 10 min</small>
                      )}
                    </td>
                    <td>{formatMoney(getEntryAmount(entry, project), project.currency)}</td>
                    <td>
                      {entry.billable === false ? (
                        <span className="status-chip muted">—</span>
                      ) : (
                        <button
                          type="button"
                          className={entry.invoiced ? "status-chip invoiced" : "status-chip pending"}
                          title={entry.invoiced ? "Marcar como pendiente" : "Marcar como facturado"}
                          onClick={() => onToggleInvoiced(entry.id)}
                        >
                          {entry.invoiced ? <BadgeCheck size={13} /> : <BadgeDollarSign size={13} />}
                          {entry.invoiced ? "Facturado" : "Por facturar"}
                        </button>
                      )}
                    </td>
                    <td className="row-actions">
                      <button
                        type="button"
                        className={entry.excluded ? "icon-button excluded-toggle active" : "icon-button excluded-toggle"}
                        title={entry.excluded ? "Volver a contar este registro" : "No contar este registro (se excluye de totales y descargas)"}
                        onClick={() => onToggleExcluded(entry.id)}
                      >
                        {entry.excluded ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        title="Editar"
                        onClick={() => setEditor({ entryId: entry.id, form: buildEntryForm(entry) })}
                      >
                        <Pencil size={16} />
                      </button>
                      <button type="button" className="icon-button danger" title="Borrar" onClick={() => onDelete(entry.id)}>
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        pageCount={pageCount}
        total={filtered.length}
        limit={VIEW_LIMIT}
        onPageChange={setPage}
      />

      {editor && (
        <EntryFormModal
          title={editor.entryId ? "Editar registro de tiempo" : "Registro manual de tiempo"}
          initialForm={editor.form}
          concepts={concepts}
          project={project}
          onSubmit={submitEditor}
          onClose={() => setEditor(null)}
        />
      )}
    </section>
  );
}

export default EntriesPanel;
