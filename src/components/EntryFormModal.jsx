import React, { useState } from "react";
import { Save, X } from "lucide-react";
import { combineDateTime, formatDuration, secondsBetween } from "../lib/formatters";

function EntryFormModal({ title, initialForm, concepts, project, onSubmit, onClose }) {
  const [form, setForm] = useState(initialForm);

  const previewSeconds = secondsBetween(
    combineDateTime(form.date, form.startTime),
    combineDateTime(form.date, form.endTime),
  );

  function setField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit(form);
  }

  return (
    <div className="confirm-backdrop" role="presentation" onClick={onClose}>
      <section
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-button" title="Cerrar" onClick={onClose}>
            <X size={17} />
          </button>
        </div>
        <form className="modal-form" onSubmit={handleSubmit}>
          <label className="span-2">
            Actividad
            <select value={form.conceptId} onChange={(event) => setField("conceptId", event.target.value)}>
              <option value="">General del asunto</option>
              {concepts.map((concept) => (
                <option key={concept.id} value={concept.id}>
                  {concept.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Fecha
            <input type="date" value={form.date} onChange={(event) => setField("date", event.target.value)} />
          </label>
          <label>
            Duración
            <input value={formatDuration(previewSeconds)} readOnly tabIndex={-1} className="readonly" />
          </label>
          <label>
            Inicio
            <input type="time" value={form.startTime} onChange={(event) => setField("startTime", event.target.value)} />
          </label>
          <label>
            Fin
            <input type="time" value={form.endTime} onChange={(event) => setField("endTime", event.target.value)} />
          </label>
          <label>
            Tarifa
            <input
              value={form.rateOverride}
              onChange={(event) => setField("rateOverride", event.target.value)}
              placeholder={String(project.hourlyRate)}
              inputMode="decimal"
            />
          </label>
          <label className="check-field">
            <input
              type="checkbox"
              checked={form.billable}
              onChange={(event) => setField("billable", event.target.checked)}
            />
            Facturable
          </label>
          <label className="span-2">
            Descripción del trabajo — {concepts.find((concept) => concept.id === form.conceptId)?.name || "General del asunto"}
            <textarea
              value={form.notes}
              onChange={(event) => setField("notes", event.target.value)}
              rows={3}
              placeholder="Ej. traslado, revisión de expediente…"
            />
          </label>
          <div className="modal-actions span-2">
            <button type="button" className="text-button muted-action" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="text-button">
              <Save size={16} />
              Guardar
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default EntryFormModal;
