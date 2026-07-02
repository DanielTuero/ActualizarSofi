import React, { useEffect, useMemo, useState } from "react";
import { AlarmClock, ArrowRight, CalendarDays, ChevronDown, ChevronUp, Clock3, FolderOpen, Landmark, LockKeyhole, Receipt, Save, TrendingUp } from "lucide-react";
import {
  describeDeadlineDays,
  formatDateLong,
  formatHours,
  formatMoney,
  getAnnualWorkTotals,
  getDeadlineStatus,
  getDeadlineTypeLabel,
  getFeesByCurrency,
  getMonthWorkTotals,
  isInCurrentMonth,
  sortDeadlines,
} from "../lib/formatters";

function CurrencyList({ rows, emptyLabel }) {
  if (rows.length === 0) return <strong className="stat-value">{emptyLabel}</strong>;
  return (
    <div className="stat-currency-list">
      {rows.map((row) => (
        <strong className="stat-value" key={row.currency}>
          {formatMoney(row.amount, row.currency)}
        </strong>
      ))}
    </div>
  );
}

function Dashboard({ state, reportProfile, reportProfileFileName, onSelectProject, onSaveReportProfile, onChooseReportProfileFile, onOpenReportProfileFile }) {
  const [reportSettingsOpen, setReportSettingsOpen] = useState(false);
  const [reportDraft, setReportDraft] = useState(() => ({ ...reportProfile }));

  useEffect(() => {
    if (!reportSettingsOpen) setReportDraft({ ...reportProfile });
  }, [reportProfile, reportSettingsOpen]);

  function setReportField(field, value) {
    setReportDraft((current) => ({ ...current, [field]: value }));
  }

  async function saveReportSettings(event) {
    event.preventDefault();
    if (await onSaveReportProfile(reportDraft)) setReportSettingsOpen(false);
  }

  async function toggleReportSettings() {
    if (reportSettingsOpen) {
      setReportSettingsOpen(false);
      return;
    }
    const loadedProfile = await onOpenReportProfileFile();
    if (loadedProfile) setReportDraft({ ...loadedProfile });
    setReportSettingsOpen(true);
  }
  const monthTotals = useMemo(() => getMonthWorkTotals(state.entries), [state.entries]);
  const monthFees = useMemo(
    () => getFeesByCurrency(state.projects, state.entries, { monthOnly: true }),
    [state.projects, state.entries],
  );
  const pendingFees = useMemo(
    () => getFeesByCurrency(state.projects, state.entries, { onlyPending: true }),
    [state.projects, state.entries],
  );
  const annualTotals = useMemo(() => getAnnualWorkTotals(state.entries), [state.entries]);

  const upcomingDeadlines = useMemo(
    () => sortDeadlines(state.deadlines.filter((deadline) => !deadline.done)).slice(0, 8),
    [state.deadlines],
  );

  const monthByProject = useMemo(() => {
    return state.projects
      .map((project) => {
        const seconds = state.entries
          .filter((entry) => entry.projectId === project.id && isInCurrentMonth(entry.startAt))
          .reduce((sum, entry) => sum + Number(entry.durationSeconds || 0), 0);
        return { project, seconds };
      })
      .filter((row) => row.seconds > 0)
      .sort((a, b) => b.seconds - a.seconds)
      .slice(0, 6);
  }, [state.projects, state.entries]);

  const maxProjectSeconds = monthByProject[0]?.seconds || 1;

  function projectName(projectId) {
    return state.projects.find((project) => project.id === projectId)?.name || "Asunto eliminado";
  }

  return (
    <div className="dashboard">
      <div className="view-heading">
        <div>
          <span className="view-kicker">Panel general</span>
          <h2>Tu despacho de un vistazo</h2>
        </div>
      </div>

      <div className="stat-grid">
        <article className="stat-card">
          <div className="stat-icon">
            <Clock3 size={18} />
          </div>
          <span className="stat-label">Horas este mes</span>
          <strong className="stat-value">{formatHours(monthTotals.totalSeconds)}</strong>
          <small>{formatHours(monthTotals.billableSeconds)} cobrables</small>
        </article>
        <article className="stat-card">
          <div className="stat-icon">
            <TrendingUp size={18} />
          </div>
          <span className="stat-label">Honorarios del mes</span>
          <CurrencyList rows={monthFees} emptyLabel="—" />
          <small>Tiempo facturable generado</small>
        </article>
        <article className="stat-card accent">
          <div className="stat-icon">
            <Receipt size={18} />
          </div>
          <span className="stat-label">Por facturar</span>
          <CurrencyList rows={pendingFees} emptyLabel="Todo facturado" />
          <small>Honorarios pendientes de cobro</small>
        </article>
        <article className="stat-card">
          <div className="stat-icon">
            <AlarmClock size={18} />
          </div>
          <span className="stat-label">Plazos activos</span>
          <strong className="stat-value">{upcomingDeadlines.length}</strong>
          <small>
            {upcomingDeadlines.filter((deadline) => getDeadlineStatus(deadline) === "overdue").length} vencidos ·{" "}
            {upcomingDeadlines.filter((deadline) => getDeadlineStatus(deadline) === "soon").length} urgentes
          </small>
        </article>
      </div>

      <section className="data-panel report-settings-panel">
        <button
          type="button"
          className="report-settings-toggle"
          aria-expanded={reportSettingsOpen}
          onClick={toggleReportSettings}
        >
          <h3>
            <Landmark size={16} />
            Datos para reportes y transferencias
          </h3>
          <span className="report-settings-status">
            <LockKeyhole size={14} />
            {reportProfileFileName || "Este navegador"}
            {reportSettingsOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </span>
        </button>

        {reportSettingsOpen && (
          <form className="report-settings-grid" onSubmit={saveReportSettings}>
            <label>
              Professional name
              <input
                value={reportDraft.professionalName || ""}
                onChange={(event) => setReportField("professionalName", event.target.value)}
                placeholder="Sofía Gómez Ruano"
              />
            </label>
            <label>
              Firm name
              <input
                value={reportDraft.firmName || ""}
                onChange={(event) => setReportField("firmName", event.target.value)}
                placeholder="SGR Arbitration"
              />
            </label>
            <div className="form-kicker report-settings-section">Payments by wire transfer to:</div>
            <label>
              Beneficiary
              <input
                value={reportDraft.beneficiary || ""}
                onChange={(event) => setReportField("beneficiary", event.target.value)}
              />
            </label>
            <label>
              Account No.
              <input
                value={reportDraft.accountNumber || ""}
                onChange={(event) => setReportField("accountNumber", event.target.value)}
              />
            </label>
            <label>
              Bank
              <input value={reportDraft.bank || ""} onChange={(event) => setReportField("bank", event.target.value)} />
            </label>
            <label>
              Branch
              <input value={reportDraft.branch || ""} onChange={(event) => setReportField("branch", event.target.value)} />
            </label>
            <label className="routing-field">
              Domestic wire routing number
              <input
                value={reportDraft.domesticRouting || ""}
                onChange={(event) => setReportField("domesticRouting", event.target.value)}
              />
            </label>
            <div className="report-settings-actions">
              <button
                type="button"
                className="ghost-button"
                onClick={() => {
                  setReportDraft({ ...reportProfile });
                  setReportSettingsOpen(false);
                }}
              >
                Cerrar sin guardar
              </button>
              <button type="button" className="ghost-button" onClick={() => onChooseReportProfileFile(reportDraft)}>
                <FolderOpen size={16} />
                {reportProfileFileName ? "Cambiar archivo" : "Elegir archivo"}
              </button>
              <button type="submit" className="text-button compact">
                <Save size={16} />
                Guardar
              </button>
            </div>
          </form>
        )}
      </section>

      <div className="dashboard-columns">
        <section className="data-panel">
          <div className="panel-title">
            <h3>
              <CalendarDays size={16} />
              Próximos plazos y audiencias
            </h3>
          </div>
          {upcomingDeadlines.length === 0 ? (
            <div className="muted-cell standalone">Sin plazos pendientes. Agrégalos desde cada asunto.</div>
          ) : (
            <div className="deadline-list compact">
              {upcomingDeadlines.map((deadline) => {
                const status = getDeadlineStatus(deadline);
                return (
                  <button
                    type="button"
                    key={deadline.id}
                    className={`deadline-row status-${status} clickable`}
                    onClick={() => onSelectProject(deadline.projectId, "plazos")}
                  >
                    <span className="deadline-date">
                      <strong>{formatDateLong(deadline.dueDate)}</strong>
                      <small>{describeDeadlineDays(deadline)}</small>
                    </span>
                    <span className="deadline-info">
                      <strong>{deadline.title}</strong>
                      <small>
                        {getDeadlineTypeLabel(deadline.type)} · {projectName(deadline.projectId)}
                      </small>
                    </span>
                    <ArrowRight size={15} className="deadline-go" />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <div className="dashboard-side">
          <section className="data-panel">
            <div className="panel-title">
              <h3>
                <Clock3 size={16} />
                Horas del mes por asunto
              </h3>
            </div>
            {monthByProject.length === 0 ? (
              <div className="muted-cell standalone">Aún no hay horas este mes.</div>
            ) : (
              <div className="ranking-list">
                {monthByProject.map(({ project, seconds }) => (
                  <button
                    type="button"
                    className="ranking-row"
                    key={project.id}
                    onClick={() => onSelectProject(project.id)}
                  >
                    <span className="ranking-name">{project.name}</span>
                    <span className="ranking-bar">
                      <span style={{ width: `${Math.max(6, (seconds / maxProjectSeconds) * 100)}%` }} />
                    </span>
                    <span className="ranking-value">{formatHours(seconds)} h</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="data-panel">
            <div className="panel-title">
              <h3>
                <TrendingUp size={16} />
                Horas por año
              </h3>
            </div>
            {annualTotals.length === 0 ? (
              <div className="muted-cell standalone">Sin horas registradas.</div>
            ) : (
              <div className="annual-list">
                {annualTotals.map((yearTotal) => (
                  <article className="annual-row" key={yearTotal.year}>
                    <strong>{yearTotal.year}</strong>
                    <span>{formatHours(yearTotal.totalSeconds)} reales</span>
                    <span>{formatHours(yearTotal.billableSeconds)} cobrables</span>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
