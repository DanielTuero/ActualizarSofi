import React from "react";
import { Briefcase, LayoutDashboard, Plus } from "lucide-react";
import { formatHours, formatMoney, getDeadlineStatus, getProjectTotals } from "../lib/formatters";

function ProjectButton({ project, state, isSelected, onSelect, alertCount }) {
  const totals = getProjectTotals(project, state.entries, state.expenses);
  return (
    <button
      type="button"
      className={isSelected ? "nav-project selected" : "nav-project"}
      onClick={() => onSelect(project.id)}
    >
      <span className="nav-project-name">
        {project.name}
        {alertCount > 0 && (
          <span className="nav-badge" title={`${alertCount} plazos urgentes o vencidos`}>
            {alertCount}
          </span>
        )}
      </span>
      <small>
        {formatHours(totals.totalSeconds)} hrs · {formatMoney(totals.grandTotal, project.currency)}
      </small>
    </button>
  );
}

function Sidebar({ state, view, selectedProjectId, isDefaultProject, onSelectProject, onShowDashboard, onNewProject }) {
  const baseProjects = state.projects.filter((project) => isDefaultProject(project));
  const clientProjects = state.projects.filter((project) => !isDefaultProject(project));

  function alertCountFor(projectId) {
    return state.deadlines.filter((deadline) => {
      if (deadline.projectId !== projectId) return false;
      const status = getDeadlineStatus(deadline);
      return status === "overdue" || status === "soon";
    }).length;
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <img className="brand-logo" src="/sgr-arbitration.png" alt="SGR Arbitration" />
      </div>

      <button
        type="button"
        className={view === "dashboard" ? "nav-link selected" : "nav-link"}
        onClick={onShowDashboard}
      >
        <LayoutDashboard size={17} />
        Panel general
      </button>

      <div className="nav-group">
        <div className="nav-group-title">
          <span>Despacho</span>
        </div>
        {baseProjects.map((project) => (
          <ProjectButton
            key={project.id}
            project={project}
            state={state}
            isSelected={view === "project" && project.id === selectedProjectId}
            onSelect={onSelectProject}
            alertCount={alertCountFor(project.id)}
          />
        ))}
      </div>

      <div className="nav-group">
        <div className="nav-group-title">
          <span>Clientes y asuntos</span>
          <button type="button" className="nav-add" title="Nuevo cliente o asunto" onClick={onNewProject}>
            <Plus size={15} />
          </button>
        </div>
        {clientProjects.length === 0 ? (
          <button type="button" className="nav-empty" onClick={onNewProject}>
            <Briefcase size={16} />
            Registra tu primer asunto
          </button>
        ) : (
          clientProjects.map((project) => (
            <ProjectButton
              key={project.id}
              project={project}
              state={state}
              isSelected={view === "project" && project.id === selectedProjectId}
              onSelect={onSelectProject}
              alertCount={alertCountFor(project.id)}
            />
          ))
        )}
      </div>
    </aside>
  );
}

export default Sidebar;
