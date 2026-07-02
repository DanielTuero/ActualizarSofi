import React, { useState } from "react";
import { FolderOpen, Plus, Trash2 } from "lucide-react";

function ExpenseCategoriesPanel({ categories, expenses, onCreate, onDelete }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  function expenseCount(categoryId) {
    return expenses.filter((expense) => (expense.categoryId || "") === categoryId).length;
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
    <section className="data-panel expense-categories-panel">
      <div className="panel-title">
        <h3>
          <FolderOpen size={16} />
          Categorías de gastos
        </h3>
        <span className="panel-metric">{categories.length}</span>
      </div>

      <div className="activity-list">
        {categories.length === 0 ? (
          <div className="muted-cell standalone">
            Sin categorías. Crea categorías como traslados, peritos o derechos para organizar tus gastos.
          </div>
        ) : (
          categories.map((category) => (
            <article className="activity-row" key={category.id}>
              <div>
                <strong>{category.name}</strong>
                <small>{category.description || "Sin descripción general"}</small>
              </div>
              <span className="activity-count" title="Gastos registrados en esta categoría">
                {expenseCount(category.id)}
              </span>
              <button
                type="button"
                className="icon-button danger"
                title={`Eliminar categoría ${category.name}`}
                onClick={() => onDelete(category.id)}
              >
                <Trash2 size={15} />
              </button>
            </article>
          ))
        )}
      </div>

      <form className="activity-form" onSubmit={handleSubmit}>
        <div className="form-kicker">Nueva categoría</div>
        <label>
          Nombre
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Traslados, peritos, derechos…"
          />
        </label>
        <label>
          Descripción general
          <input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Qué tipos de gastos pertenecen aquí (opcional)"
          />
        </label>
        <button type="submit" className="text-button compact">
          <Plus size={16} />
          Crear categoría
        </button>
      </form>
    </section>
  );
}

export default ExpenseCategoriesPanel;
