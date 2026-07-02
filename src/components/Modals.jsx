import React, { useState } from "react";
import { Briefcase, Trash2, X } from "lucide-react";

const emptyProjectForm = {
  name: "",
  client: "",
  matterNumber: "",
  hourlyRate: "250",
  currency: "USD",
  chargeIva: false,
};

export function NewProjectModal({ onCreate, onClose }) {
  const [form, setForm] = useState(emptyProjectForm);

  function setField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    onCreate(form);
  }

  return (
    <div className="confirm-backdrop" role="presentation" onClick={onClose}>
      <section className="modal-dialog" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <h2>
            <Briefcase size={18} />
            Nuevo cliente / asunto
          </h2>
          <button type="button" className="icon-button" title="Cerrar" onClick={onClose}>
            <X size={17} />
          </button>
        </div>
        <form className="modal-form" onSubmit={handleSubmit}>
          <label className="span-2">
            Nombre del asunto
            <input
              value={form.name}
              onChange={(event) => setField("name", event.target.value)}
              placeholder="Juicio mercantil, asesoría corporativa…"
              autoFocus
            />
          </label>
          <label>
            Cliente
            <input
              value={form.client}
              onChange={(event) => setField("client", event.target.value)}
              placeholder="Nombre del cliente"
            />
          </label>
          <label>
            Expediente
            <input
              value={form.matterNumber}
              onChange={(event) => setField("matterNumber", event.target.value)}
              placeholder="Número o referencia"
            />
          </label>
          <label>
            Tarifa por hora
            <input value={form.hourlyRate} onChange={(event) => setField("hourlyRate", event.target.value)} inputMode="decimal" />
          </label>
          <label>
            Moneda
            <select value={form.currency} onChange={(event) => setField("currency", event.target.value)}>
              <option value="USD">USD</option>
              <option value="MXN">MXN</option>
              <option value="EUR">EUR</option>
              <option value="COP">COP</option>
            </select>
          </label>
          <label className="check-field span-2">
            <input
              type="checkbox"
              checked={form.chargeIva}
              onChange={(event) => setField("chargeIva", event.target.checked)}
            />
            Cobrar IVA 16%
          </label>
          <div className="modal-actions span-2">
            <button type="button" className="text-button muted-action" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="text-button">
              <Briefcase size={16} />
              Crear asunto
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel = "Eliminar", onConfirm, onCancel }) {
  return (
    <div className="confirm-backdrop" role="presentation" onClick={onCancel}>
      <section className="confirm-dialog" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
        <h2>{title}</h2>
        <p>{message}</p>
        <div className="confirm-actions">
          <button type="button" className="text-button muted-action" onClick={onCancel}>
            Cancelar
          </button>
          <button type="button" className="danger-button" onClick={onConfirm}>
            <Trash2 size={16} />
            {confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
