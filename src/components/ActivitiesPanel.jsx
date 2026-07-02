import React, { useState } from "react";
import { ListTodo, Plus, Trash2 } from "lucide-react";

function ActivitiesPanel({ concepts, entries, onCreate, onDelete }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  function entryCount(conceptId) {
    return entries.filter((entry) => (entry.conceptId || "") === conceptId).length;
  }

  function handleSubmit(event) {
    event.preventDefault();
    const created = onCreate(name, description);
    if (created) {
      setName("");
      setDescription("");
    }
  }

  return (
    <section className="data-panel activities-panel">
      <div className="panel-title">
        <h3>
          <ListTodo size={16} />
          Actividades del asunto
        </h3>
        <span className="panel-metric">{concepts.length}</span>
      </div>

      <div className="activity-list">
        {concepts.length === 0 ? (
          <div className="muted-cell standalone">
            Sin actividades. Crea actividades como demanda, audiencia o alegatos para clasificar tus tiempos.
          </div>
        ) : (
          concepts.map((concept) => (
            <article className="activity-row" key={concept.id}>
              <div>
                <strong>{concept.name}</strong>
                <small>{concept.description || "Sin descripción"}</small>
              </div>
              <span className="activity-count" title="Tiempos registrados con esta actividad">
                {entryCount(concept.id)}
              </span>
              <button
                type="button"
                className="icon-button danger"
                title={`Eliminar actividad ${concept.name}`}
                onClick={() => onDelete(concept.id)}
              >
                <Trash2 size={15} />
              </button>
            </article>
          ))
        )}
      </div>

      <form className="activity-form" onSubmit={handleSubmit}>
        <div className="form-kicker">Nueva actividad</div>
        <label>
          Nombre
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Demanda, audiencia, alegatos…"
          />
        </label>
        <label>
          Descripción
          <input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="En qué consiste esta actividad (opcional)"
          />
        </label>
        <button type="submit" className="text-button compact">
          <Plus size={16} />
          Crear actividad
        </button>
      </form>
    </section>
  );
}

export default ActivitiesPanel;
