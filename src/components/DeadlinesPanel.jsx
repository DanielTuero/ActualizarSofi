import React, { useEffect, useMemo, useState } from "react";
import { CalendarDays, Check, Plus, Trash2, Undo2 } from "lucide-react";
import {
  DEADLINE_TYPES,
  describeDeadlineDays,
  formatDateLong,
  getDeadlineStatus,
  getDeadlineTypeLabel,
  sortDeadlines,
  toDateInput,
} from "../lib/formatters";
import Pagination from "./Pagination";

const emptyForm = { title: "", type: "termino", dueDate: "", time: "", notes: "" };
const VIEW_LIMIT = 100;
const PAGE_SIZE = 20;

function DeadlinesPanel({ deadlines, onAdd, onToggleDone, onDelete, onNotice }) {
  const [form, setForm] = useState(() => ({ ...emptyForm, dueDate: toDateInput(new Date()) }));
  const [page, setPage] = useState(1);

  const recentSorted = useMemo(() => sortDeadlines(deadlines.slice(0, VIEW_LIMIT)), [deadlines]);
  const pageCount = Math.max(1, Math.ceil(recentSorted.length / PAGE_SIZE));
  const pageDeadlines = recentSorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => setPage(1), [deadlines.length]);
  useEffect(() => setPage((current) => Math.min(current, pageCount)), [pageCount]);

  function handleSubmit(event) {
    event.preventDefault();
    const title = form.title.trim();
    if (!title) {
      onNotice("Agrega una descripción del plazo.");
      return;
    }
    if (!form.dueDate) {
      onNotice("Agrega la fecha de vencimiento.");
      return;
    }
    onAdd({ title, type: form.type, dueDate: form.dueDate, time: form.time, notes: form.notes.trim() });
    setForm({ ...emptyForm, dueDate: toDateInput(new Date()) });
  }

  return (
    <section className="data-panel">
      <div className="panel-title">
        <h3>
          <CalendarDays size={16} />
          Plazos, audiencias y vencimientos
        </h3>
        <span className="panel-metric">{deadlines.filter((deadline) => !deadline.done).length} activos</span>
      </div>

      <form className="deadline-form" onSubmit={handleSubmit}>
        <label className="span-2">
          Descripción
          <input
            value={form.title}
            onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
            placeholder="Contestar demanda, audiencia inicial, presentar alegatos…"
          />
        </label>
        <label>
          Tipo
          <select value={form.type} onChange={(event) => setForm((prev) => ({ ...prev, type: event.target.value }))}>
            {DEADLINE_TYPES.map((type) => (
              <option key={type.id} value={type.id}>
                {type.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Fecha límite
          <input
            type="date"
            value={form.dueDate}
            onChange={(event) => setForm((prev) => ({ ...prev, dueDate: event.target.value }))}
          />
        </label>
        <label>
          Hora (opcional)
          <input
            type="time"
            value={form.time}
            onChange={(event) => setForm((prev) => ({ ...prev, time: event.target.value }))}
          />
        </label>
        <label className="span-2">
          Notas
          <input
            value={form.notes}
            onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))}
            placeholder="Juzgado, sala, documentos necesarios…"
          />
        </label>
        <button type="submit" className="text-button compact">
          <Plus size={16} />
          Agregar plazo
        </button>
      </form>

      <div className="table-wrap paginated-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Fecha límite</th>
              <th>Plazo / audiencia</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {pageDeadlines.length === 0 ? (
              <tr>
                <td colSpan="4" className="muted-cell">
                  Sin plazos registrados. Registra términos, audiencias y citas para no perder ninguna fecha.
                </td>
              </tr>
            ) : (
              pageDeadlines.map((deadline) => {
                const status = getDeadlineStatus(deadline);
                return (
                  <tr className={`deadline-table-row status-${status}`} key={deadline.id}>
                    <td>
                      <strong>{formatDateLong(deadline.dueDate)}</strong>
                      {deadline.time && <small>{deadline.time} hrs</small>}
                    </td>
                    <td>
                      <strong className={deadline.done ? "done-text" : ""}>{deadline.title}</strong>
                      <small>
                        {getDeadlineTypeLabel(deadline.type)}
                        {deadline.notes ? ` · ${deadline.notes}` : ""}
                      </small>
                    </td>
                    <td>
                      <strong>{deadline.done ? "Cumplido" : describeDeadlineDays(deadline)}</strong>
                    </td>
                    <td className="row-actions">
                      <button
                        type="button"
                        className={deadline.done ? "icon-button" : "icon-button ok"}
                        title={deadline.done ? "Marcar como pendiente" : "Marcar como cumplido"}
                        onClick={() => onToggleDone(deadline.id)}
                      >
                        {deadline.done ? <Undo2 size={16} /> : <Check size={16} />}
                      </button>
                      <button type="button" className="icon-button danger" title="Eliminar plazo" onClick={() => onDelete(deadline.id)}>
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

      <Pagination page={page} pageCount={pageCount} total={recentSorted.length} limit={VIEW_LIMIT} onPageChange={setPage} />
    </section>
  );
}

export default DeadlinesPanel;
