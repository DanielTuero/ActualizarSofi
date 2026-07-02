import React from "react";
import { FolderOpen, Save, Settings, Trash2 } from "lucide-react";
import { supportsProjectFolders } from "../lib/storage";

const CURRENCIES = ["USD", "MXN", "EUR", "COP"];

function ProjectConfig({ project, isDefaultProject, onUpdateField, onChooseFolder, onSaveSnapshot, onDeleteProject }) {
  return (
    <section className="data-panel">
      <div className="panel-title">
        <h3>
          <Settings size={16} />
          Configuración del asunto
        </h3>
        <span className="panel-metric">{isDefaultProject ? "Rubro del despacho" : "Cliente"}</span>
      </div>

      <div className="project-fields">
        <label>
          Nombre del asunto
          <input value={project.name} onChange={(event) => onUpdateField("name", event.target.value)} />
        </label>
        <label>
          Cliente
          <input
            value={project.client}
            onChange={(event) => onUpdateField("client", event.target.value)}
            placeholder="Nombre del cliente"
          />
        </label>
        <label>
          Expediente / Asunto
          <input
            value={project.matterNumber}
            onChange={(event) => onUpdateField("matterNumber", event.target.value)}
            placeholder="Número de expediente"
          />
        </label>
        <label>
          Tarifa por hora
          <input
            value={project.hourlyRate}
            onChange={(event) => onUpdateField("hourlyRate", event.target.value)}
            inputMode="decimal"
          />
        </label>
        <label>
          Moneda
          <select value={project.currency} onChange={(event) => onUpdateField("currency", event.target.value)}>
            {CURRENCIES.map((currency) => (
              <option key={currency} value={currency}>
                {currency}
              </option>
            ))}
          </select>
        </label>
        <label className="check-field">
          <input
            type="checkbox"
            checked={Boolean(project.chargeIva)}
            onChange={(event) => onUpdateField("chargeIva", event.target.checked)}
          />
          Cobrar IVA 16%
        </label>
      </div>

      <div className="config-actions">
        <span>
          {project.folderName
            ? `Carpeta vinculada: ${project.folderName}`
            : supportsProjectFolders()
              ? "Sin carpeta vinculada"
              : "Tu navegador no soporta carpetas locales"}
        </span>
        <button type="button" className="ghost-button" onClick={onChooseFolder}>
          <FolderOpen size={16} />
          Vincular carpeta
        </button>
        <button type="button" className="ghost-button" onClick={onSaveSnapshot}>
          <Save size={16} />
          Guardar respaldo del asunto
        </button>
        {!isDefaultProject && (
          <button type="button" className="danger-button" onClick={onDeleteProject}>
            <Trash2 size={16} />
            Eliminar asunto
          </button>
        )}
      </div>
    </section>
  );
}

export default ProjectConfig;
