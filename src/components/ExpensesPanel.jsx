import React, { useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, FileSpreadsheet, Plus, Receipt, Trash2 } from "lucide-react";
import { formatDate, formatMoney, isCountedEntry, parseMoney, toDateInput } from "../lib/formatters";
import Pagination from "./Pagination";
import ReportDownloadControl from "./ReportDownloadControl";

const emptyForm = { categoryId: "", description: "", amount: "", date: "" };
const VIEW_LIMIT = 100;
const PAGE_SIZE = 20;

function ExpensesPanel({ project, expenses, categories, onAdd, onDelete, onToggleExcluded, onExportCsv, onExportReport, onNotice }) {
  const [form, setForm] = useState(() => ({ ...emptyForm, date: toDateInput(new Date()) }));
  const [page, setPage] = useState(1);
  const recentExpenses = useMemo(() => expenses.slice(0, VIEW_LIMIT), [expenses]);
  const pageCount = Math.max(1, Math.ceil(recentExpenses.length / PAGE_SIZE));
  const pageExpenses = recentExpenses.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => setPage(1), [expenses.length]);
  useEffect(() => setPage((current) => Math.min(current, pageCount)), [pageCount]);

  const total = expenses
    .filter(isCountedEntry)
    .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);

  function handleSubmit(event) {
    event.preventDefault();
    const description = form.description.trim();
    const amount = parseMoney(form.amount);
    if (!description) {
      onNotice("Agrega una descripción específica del gasto.");
      return;
    }
    if (amount <= 0) {
      onNotice("Agrega un monto de gasto mayor a cero.");
      return;
    }
    onAdd({ categoryId: form.categoryId, description, amount, date: form.date });
    setForm({ ...emptyForm, date: toDateInput(new Date()) });
  }

  return (
    <section className="data-panel">
      <div className="panel-title">
        <h3>
          <Receipt size={16} />
          Gastos y desembolsos
        </h3>
        <div className="panel-actions">
          <span className="panel-metric">{formatMoney(total, project.currency)}</span>
          <button type="button" className="ghost-button" title="Descargar CSV de gastos" onClick={onExportCsv}>
            <FileSpreadsheet size={16} />
            CSV
          </button>
          <ReportDownloadControl
            onExport={onExportReport}
            rangeKey={`${project.id}:expenses`}
            dateValues={expenses.filter((expense) => !expense.excluded).map((expense) => expense.date || expense.createdAt)}
          />
        </div>
      </div>

      <form className="expense-form" onSubmit={handleSubmit}>
        <label>
          Categoría
          <select
            value={form.categoryId}
            onChange={(event) => setForm((prev) => ({ ...prev, categoryId: event.target.value }))}
          >
            <option value="">Sin categoría</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label className="expense-description-field">
          Descripción específica
          <input
            value={form.description}
            onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
            placeholder="Ej. copias certificadas del expediente 2845"
          />
        </label>
        <label>
          Fecha
          <input
            type="date"
            value={form.date}
            onChange={(event) => setForm((prev) => ({ ...prev, date: event.target.value }))}
          />
        </label>
        <label>
          Monto
          <input
            value={form.amount}
            onChange={(event) => setForm((prev) => ({ ...prev, amount: event.target.value }))}
            inputMode="decimal"
            placeholder="0.00"
          />
        </label>
        <button type="submit" className="text-button compact">
          <Plus size={16} />
          Agregar
        </button>
      </form>

      <div className="table-wrap paginated-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Categoría</th>
              <th>Descripción específica</th>
              <th>Fecha</th>
              <th className="num">Monto</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {pageExpenses.length === 0 ? (
              <tr>
                <td colSpan="5" className="muted-cell">Sin gastos registrados</td>
              </tr>
            ) : (
              pageExpenses.map((expense) => {
                const category = categories.find((item) => item.id === expense.categoryId);
                return (
                  <tr key={expense.id} className={expense.excluded ? "expense-table-row excluded-row" : "expense-table-row"}>
                    <td>
                      <strong>{category?.name || "Sin categoría"}</strong>
                      {category?.description && <small>{category.description}</small>}
                    </td>
                    <td>
                      <strong>{expense.description || expense.concept || "Sin descripción"}</strong>
                      {expense.excluded && <small className="excluded-note">No cuenta en totales ni reportes</small>}
                    </td>
                    <td>{formatDate(expense.date || expense.createdAt)}</td>
                    <td className="num">{formatMoney(expense.amount, project.currency)}</td>
                    <td className="row-actions">
                      <button
                        type="button"
                        className={expense.excluded ? "icon-button excluded-toggle active" : "icon-button excluded-toggle"}
                        title={expense.excluded ? "Volver a contar este gasto" : "No contar este gasto (se excluye de totales y reportes)"}
                        onClick={() => onToggleExcluded(expense.id)}
                      >
                        {expense.excluded ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                      <button type="button" className="icon-button danger" title="Borrar gasto" onClick={() => onDelete(expense.id)}>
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

      <Pagination page={page} pageCount={pageCount} total={recentExpenses.length} limit={VIEW_LIMIT} onPageChange={setPage} />
    </section>
  );
}

export default ExpensesPanel;
