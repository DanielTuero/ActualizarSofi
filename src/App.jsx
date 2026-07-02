import React, { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Check, Clock3, DatabaseBackup, Pause, Play, Receipt, Save, Settings, Timer, Upload, X } from "lucide-react";
import ActivitiesPanel from "./components/ActivitiesPanel";
import Dashboard from "./components/Dashboard";
import DeadlinesPanel from "./components/DeadlinesPanel";
import EntriesPanel from "./components/EntriesPanel";
import ExpenseCategoriesPanel from "./components/ExpenseCategoriesPanel";
import ExpensesPanel from "./components/ExpensesPanel";
import { ConfirmDialog, NewProjectModal } from "./components/Modals";
import ProjectConfig from "./components/ProjectConfig";
import ReportDownloadControl from "./components/ReportDownloadControl";
import Sidebar from "./components/Sidebar";
import TimerCard from "./components/TimerCard";
import {
  exportBackup,
  exportExpenseCsv,
  exportExpenseReport,
  exportProfessionalTable,
  exportTimeCsv,
  exportTimeReport,
} from "./lib/exporters";
import {
  createId,
  formatDuration,
  formatHours,
  formatMoney,
  getDeadlineStatus,
  getProjectTotals,
  parseMoney,
  secondsBetween,
} from "./lib/formatters";
import {
  activateAutomaticBackupFile,
  chooseReportProfileFile,
  getAutomaticBackupFileStatus,
  loadReportProfile,
  loadReportProfileFromFile,
  loadState,
  openReportProfileFile,
  parseBackup,
  persistState,
  pickProjectFolder,
  saveReportProfileFile,
  saveAutomaticBackupFile,
  saveProjectSnapshot,
} from "./lib/storage";

const DEFAULT_PROJECTS = [
  { id: "default-promocion", rubro: "promocion", name: "Promoción" },
  { id: "default-pro-bono", rubro: "pro-bono", name: "Pro Bono" },
  { id: "default-administracion", rubro: "administracion", name: "Administración de despacho" },
];

function createDefaultProject(template) {
  const now = new Date().toISOString();
  return {
    id: template.id,
    rubro: template.rubro,
    name: template.name,
    client: "",
    matterNumber: "",
    hourlyRate: 250,
    currency: "USD",
    chargeIva: false,
    createdAt: now,
    updatedAt: now,
    folderName: "",
    isDefaultProject: true,
  };
}

function isDefaultWorkspaceProject(project) {
  return Boolean(project?.isDefaultProject) || DEFAULT_PROJECTS.some((item) => item.id === project?.id);
}

function getTimerElapsed(timer, now = new Date()) {
  if (!timer) return 0;
  const elapsed = Number(timer.elapsedSeconds || 0);
  if (!timer.running || !timer.lastStartedAt) return elapsed;
  return elapsed + secondsBetween(timer.lastStartedAt, now.toISOString());
}

function App() {
  const [state, setState] = useState(loadState);
  const [reportProfile, setReportProfile] = useState(loadReportProfile);
  const [reportProfileFileName, setReportProfileFileName] = useState("");
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [backupSaveStatus, setBackupSaveStatus] = useState({ state: "saved", savedAt: null });
  const [automaticBackup, setAutomaticBackup] = useState({ fileName: "", permission: "prompt", savedAt: "" });
  const [now, setNow] = useState(new Date());
  const [notice, setNotice] = useState("");
  const [view, setView] = useState("dashboard");
  const [activeTab, setActiveTab] = useState("tiempos");
  const [showNewProject, setShowNewProject] = useState(false);
  const [projectDeleteTargetId, setProjectDeleteTargetId] = useState(null);
  const importInputRef = useRef(null);
  const stateRef = useRef(state);
  const automaticBackupInFlightRef = useRef(false);
  const userHasInteractedRef = useRef(false);
  const initialBackupLoadedRef = useRef(false);

  async function writeAutomaticBackup(currentState, notify = false) {
    if (automaticBackupInFlightRef.current) return null;
    automaticBackupInFlightRef.current = true;
    try {
      const result = await saveAutomaticBackupFile(currentState);
      setAutomaticBackup((current) => ({
        ...current,
        fileName: result.fileName || current.fileName,
        permission: result.permission || current.permission,
        savedAt: result.savedAt || current.savedAt,
      }));
      if (notify && result.saved) setNotice(`Respaldo automático actualizado: ${result.fileName}.`);
      return result;
    } catch (error) {
      if (notify) setNotice(error.message || "No se pudo actualizar el respaldo automático.");
      return null;
    } finally {
      automaticBackupInFlightRef.current = false;
    }
  }

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 500);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/backup", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("No hay un respaldo disponible.");
        return response.json();
      })
      .then((backup) => {
        const restoredState = parseBackup(JSON.stringify(backup));
        setState(restoredState);
        setAutomaticBackup((current) => ({
          ...current,
          fileName: "Respaldo.json",
          permission: "granted",
          savedAt: backup.exportedAt || "",
        }));
        setBackupSaveStatus({ state: "saved", savedAt: backup.exportedAt || null });
        initialBackupLoadedRef.current = true;
      })
      .catch((error) => {
        initialBackupLoadedRef.current = true;
        if (error.name !== "AbortError" && error.message !== "No hay un respaldo disponible.") {
          setNotice("No se pudo cargar el último respaldo; se conservaron los datos locales.");
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    stateRef.current = state;
    try {
      persistState(state);
      setLastSavedAt(new Date());
    } catch (error) {
      setNotice(error.message || "No se pudieron guardar los cambios localmente.");
    }
  }, [state]);

  useEffect(() => {
    const markInteraction = () => {
      userHasInteractedRef.current = true;
    };
    window.addEventListener("pointerdown", markInteraction, { once: true });
    window.addEventListener("keydown", markInteraction, { once: true });
    return () => {
      window.removeEventListener("pointerdown", markInteraction);
      window.removeEventListener("keydown", markInteraction);
    };
  }, []);

  useEffect(() => {
    if (!initialBackupLoadedRef.current || !userHasInteractedRef.current) return undefined;
    setBackupSaveStatus((current) => ({ ...current, state: "saving" }));
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/backup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(state),
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("No se pudo actualizar Respaldo.json.");
        const result = await response.json();
        setAutomaticBackup((current) => ({
          ...current,
          fileName: result.fileName,
          permission: "granted",
          savedAt: result.savedAt,
        }));
        setBackupSaveStatus({ state: "saved", savedAt: result.savedAt });
      } catch (error) {
        if (error.name !== "AbortError") {
          setBackupSaveStatus((current) => ({ ...current, state: "error" }));
          setNotice(error.message || "No se pudo guardar el respaldo automático.");
        }
      }
    }, 750);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [state]);

  useEffect(() => {
    let mounted = true;
    getAutomaticBackupFileStatus()
      .then((status) => {
        if (mounted) {
          setAutomaticBackup((current) => (current.fileName === "Respaldo.json" ? current : { ...current, ...status }));
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (automaticBackup.fileName === "Respaldo.json") return undefined;
    if (!automaticBackup.fileName || automaticBackup.permission !== "granted") return undefined;
    const timeout = window.setTimeout(() => writeAutomaticBackup(state), 10_000);
    return () => window.clearTimeout(timeout);
  }, [state, automaticBackup.fileName, automaticBackup.permission]);

  useEffect(() => {
    let mounted = true;
    loadReportProfileFromFile()
      .then((result) => {
        if (!mounted || !result) return;
        if (result.profile) setReportProfile(result.profile);
        if (result.fileName) setReportProfileFileName(result.fileName);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    setState((current) => {
      const existingIds = new Set(current.projects.map((project) => project.id));
      const missing = DEFAULT_PROJECTS.filter((item) => !existingIds.has(item.id)).map(createDefaultProject);
      if (missing.length === 0) return current;
      return { ...current, projects: [...missing, ...current.projects] };
    });
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = window.setTimeout(() => setNotice(""), 3500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const selectedProject = useMemo(
    () => state.projects.find((project) => project.id === state.selectedProjectId) || null,
    [state.projects, state.selectedProjectId],
  );

  const projectEntries = useMemo(
    () =>
      selectedProject
        ? [...state.entries.filter((entry) => entry.projectId === selectedProject.id)].sort(
            (a, b) => new Date(b.startAt) - new Date(a.startAt),
          )
        : [],
    [selectedProject, state.entries],
  );

  const projectExpenses = useMemo(
    () => (selectedProject ? state.expenses.filter((expense) => expense.projectId === selectedProject.id) : []),
    [selectedProject, state.expenses],
  );

  const projectExpenseCategories = useMemo(
    () =>
      selectedProject
        ? (state.expenseCategories || []).filter((category) => category.projectId === selectedProject.id)
        : [],
    [selectedProject, state.expenseCategories],
  );

  const projectConcepts = useMemo(
    () => (selectedProject ? state.concepts.filter((concept) => concept.projectId === selectedProject.id) : []),
    [selectedProject, state.concepts],
  );

  const projectDeadlines = useMemo(
    () => (selectedProject ? state.deadlines.filter((deadline) => deadline.projectId === selectedProject.id) : []),
    [selectedProject, state.deadlines],
  );

  const totals = useMemo(
    () => (selectedProject ? getProjectTotals(selectedProject, state.entries, state.expenses) : null),
    [selectedProject, state.entries, state.expenses],
  );

  const activeTimers = state.activeTimers || [];
  const selectedTimer = activeTimers.find((timer) => timer.projectId === selectedProject?.id) || null;
  const selectedTimerElapsed = getTimerElapsed(selectedTimer, now);
  const timerChips = activeTimers
    .map((timer) => ({
      timer,
      project: state.projects.find((project) => project.id === timer.projectId),
      elapsedSeconds: getTimerElapsed(timer, now),
    }))
    .filter((item) => item.project);

  function touchProject(projects, projectId) {
    return projects.map((project) =>
      project.id === projectId ? { ...project, updatedAt: new Date().toISOString() } : project,
    );
  }

  function selectProject(projectId, tab = null) {
    setState((current) => ({ ...current, selectedProjectId: projectId }));
    setView("project");
    if (tab) setActiveTab(tab);
  }

  function createProject(form) {
    const name = form.name.trim();
    if (!name) {
      setNotice("Agrega un nombre para el asunto.");
      return;
    }
    const projectId = createId("project");
    const nowIso = new Date().toISOString();
    setState((current) => ({
      ...current,
      projects: [
        {
          id: projectId,
          rubro: "clientes",
          name,
          client: form.client.trim(),
          matterNumber: form.matterNumber.trim(),
          hourlyRate: parseMoney(form.hourlyRate),
          currency: form.currency || "USD",
          chargeIva: form.chargeIva,
          createdAt: nowIso,
          updatedAt: nowIso,
          folderName: "",
        },
        ...current.projects,
      ],
      selectedProjectId: projectId,
    }));
    setShowNewProject(false);
    setView("project");
    setActiveTab("tiempos");
    setNotice("Asunto creado.");
  }

  function updateSelectedProject(field, value) {
    if (!selectedProject) return;
    setState((current) => ({
      ...current,
      projects: current.projects.map((project) =>
        project.id === selectedProject.id
          ? {
              ...project,
              [field]: field === "hourlyRate" ? parseMoney(value) : value,
              updatedAt: new Date().toISOString(),
            }
          : project,
      ),
    }));
  }

  async function saveReportProfile(profile) {
    try {
      const result = await saveReportProfileFile(profile);
      setReportProfile(result.profile);
      if (result.fileName) setReportProfileFileName(result.fileName);
      setNotice(
        result.savedToFile
          ? `Datos de transferencia guardados en ${result.fileName}.`
          : "Datos de transferencia guardados en este navegador.",
      );
      return true;
    } catch (error) {
      if (error?.name !== "AbortError") setNotice(error.message || "No se pudo guardar el archivo privado.");
      return false;
    }
  }

  async function selectReportProfileFile(profile) {
    try {
      const result = await chooseReportProfileFile(profile);
      setReportProfile(result.profile);
      setReportProfileFileName(result.fileName);
      setNotice(`Archivo privado seleccionado: ${result.fileName}.`);
      return true;
    } catch (error) {
      if (error?.name !== "AbortError") setNotice(error.message || "No se pudo elegir el archivo privado.");
      return false;
    }
  }

  async function unlockReportProfileFile() {
    try {
      const result = await openReportProfileFile();
      if (!result) return null;
      setReportProfile(result.profile);
      setReportProfileFileName(result.fileName);
      return result.profile;
    } catch (error) {
      if (error?.name !== "AbortError") setNotice(error.message || "No se pudo abrir el archivo privado.");
      return null;
    }
  }

  function confirmDeleteProject() {
    const projectId = projectDeleteTargetId;
    if (!projectId) return;
    setState((current) => ({
      ...current,
      projects: current.projects.filter((project) => project.id !== projectId),
      entries: current.entries.filter((entry) => entry.projectId !== projectId),
      costItems: current.costItems.filter((item) => item.projectId !== projectId),
      concepts: current.concepts.filter((concept) => concept.projectId !== projectId),
      expenseCategories: (current.expenseCategories || []).filter((category) => category.projectId !== projectId),
      expenses: current.expenses.filter((expense) => expense.projectId !== projectId),
      deadlines: current.deadlines.filter((deadline) => deadline.projectId !== projectId),
      activeTimers: (current.activeTimers || []).filter((timer) => timer.projectId !== projectId),
      selectedProjectId: current.selectedProjectId === projectId ? null : current.selectedProjectId,
    }));
    setProjectDeleteTargetId(null);
    setView("dashboard");
    setNotice("Asunto eliminado.");
  }

  async function chooseFolder() {
    if (!selectedProject) return;
    try {
      const folderName = await pickProjectFolder(selectedProject.id);
      updateSelectedProject("folderName", folderName);
      setNotice(`Carpeta vinculada: ${folderName}`);
    } catch (error) {
      setNotice(error.message || "No se pudo vincular la carpeta.");
    }
  }

  async function saveCurrentProject() {
    if (!selectedProject) return;
    try {
      const result = await saveProjectSnapshot(selectedProject, state);
      setNotice(result.saved ? `Guardado: ${result.fileName}` : result.reason);
    } catch (error) {
      setNotice(error.message || "No se pudo guardar en la carpeta.");
    }
  }

  async function configureAutomaticBackup() {
    try {
      const result = await activateAutomaticBackupFile(stateRef.current);
      setAutomaticBackup({
        fileName: result.fileName,
        permission: result.permission,
        savedAt: result.savedAt,
      });
      setNotice(`Respaldo automático activado: ${result.fileName}.`);
    } catch (error) {
      if (error?.name !== "AbortError") {
        setNotice(error.message || "No se pudo activar el respaldo automático.");
      }
    }
  }

  function createConcept(name, description) {
    if (!selectedProject) return null;
    const trimmed = name.trim();
    if (!trimmed) {
      setNotice("Agrega un nombre para la actividad.");
      return null;
    }
    const concept = {
      id: createId("concept"),
      projectId: selectedProject.id,
      name: trimmed,
      description: description.trim(),
      createdAt: new Date().toISOString(),
    };
    setState((current) => ({
      ...current,
      concepts: [concept, ...current.concepts],
      projects: touchProject(current.projects, selectedProject.id),
    }));
    setNotice("Actividad creada.");
    return concept;
  }

  function deleteConcept(conceptId) {
    const concept = state.concepts.find((item) => item.id === conceptId);
    if (!concept) return;
    const confirmed = window.confirm(`¿Eliminar la actividad "${concept.name}"? Los tiempos quedarán como generales.`);
    if (!confirmed) return;
    setState((current) => ({
      ...current,
      concepts: current.concepts.filter((item) => item.id !== conceptId),
      entries: current.entries.map((entry) => (entry.conceptId === conceptId ? { ...entry, conceptId: "" } : entry)),
      activeTimers: (current.activeTimers || []).map((timer) =>
        timer.conceptId === conceptId ? { ...timer, conceptId: "" } : timer,
      ),
      projects: touchProject(current.projects, concept.projectId),
    }));
    setNotice("Actividad eliminada.");
  }

  function startTimer(draft) {
    if (!selectedProject) return;
    if (activeTimers.some((timer) => timer.projectId === selectedProject.id)) {
      setNotice("Este asunto ya tiene un cronómetro activo.");
      return;
    }
    const startedAt = new Date().toISOString();
    setState((current) => ({
      ...current,
      activeTimers: [
        ...(current.activeTimers || []),
        {
          id: createId("timer"),
          projectId: selectedProject.id,
          notes: draft.notes.trim(),
          conceptId: draft.conceptId,
          billable: draft.billable,
          rateOverride: parseMoney(draft.rateOverride),
          startedAt,
          lastStartedAt: startedAt,
          elapsedSeconds: 0,
          running: true,
        },
      ],
    }));
  }

  function updateActiveTimer(timerId, field, value) {
    setState((current) => ({
      ...current,
      activeTimers: (current.activeTimers || []).map((timer) =>
        timer.id === timerId ? { ...timer, [field]: value } : timer,
      ),
    }));
  }

  function pauseTimer(timerId) {
    setState((current) => ({
      ...current,
      activeTimers: (current.activeTimers || []).map((timer) =>
        timer.id === timerId
          ? { ...timer, elapsedSeconds: getTimerElapsed(timer), running: false, lastStartedAt: null }
          : timer,
      ),
    }));
  }

  function resumeTimer(timerId) {
    setState((current) => ({
      ...current,
      activeTimers: (current.activeTimers || []).map((timer) =>
        timer.id === timerId ? { ...timer, running: true, lastStartedAt: new Date().toISOString() } : timer,
      ),
    }));
  }

  function discardTimer(timerId) {
    if (!window.confirm("¿Descartar este cronómetro?")) return;
    setState((current) => ({
      ...current,
      activeTimers: (current.activeTimers || []).filter((timer) => timer.id !== timerId),
    }));
  }

  function finishTimer(timerId) {
    const timer = activeTimers.find((item) => item.id === timerId);
    if (!timer) return;
    const durationSeconds = getTimerElapsed(timer);
    if (durationSeconds < 1) {
      setNotice("El registro necesita al menos un segundo.");
      return;
    }
    const activity = state.concepts.find((concept) => concept.id === timer.conceptId);
    const entry = {
      id: createId("entry"),
      projectId: timer.projectId,
      title: activity?.name || "General del asunto",
      notes: timer.notes?.trim() || "",
      startAt: timer.startedAt,
      endAt: new Date().toISOString(),
      durationSeconds,
      billable: timer.billable !== false,
      rateOverride: Number(timer.rateOverride || 0),
      conceptId: timer.conceptId || "",
      invoiced: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setState((current) => ({
      ...current,
      entries: [entry, ...current.entries],
      projects: touchProject(current.projects, entry.projectId),
      activeTimers: (current.activeTimers || []).filter((item) => item.id !== timerId),
    }));
    setNotice("Tiempo registrado.");
  }

  function addEntry(form, computed) {
    if (!selectedProject) return;
    const activity = state.concepts.find((concept) => concept.id === form.conceptId);
    const entry = {
      id: createId("entry"),
      projectId: selectedProject.id,
      title: activity?.name || "General del asunto",
      notes: form.notes.trim(),
      startAt: computed.startAt,
      endAt: computed.endAt,
      durationSeconds: computed.durationSeconds,
      billable: form.billable,
      rateOverride: parseMoney(form.rateOverride),
      conceptId: form.conceptId,
      invoiced: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setState((current) => ({
      ...current,
      entries: [entry, ...current.entries],
      projects: touchProject(current.projects, selectedProject.id),
    }));
    setNotice("Registro manual agregado.");
  }

  function updateEntry(entryId, form, computed) {
    setState((current) => {
      const activity = current.concepts.find((concept) => concept.id === form.conceptId);
      return {
        ...current,
        entries: current.entries.map((entry) =>
          entry.id === entryId
            ? {
                ...entry,
                title: activity?.name || "General del asunto",
                notes: form.notes.trim(),
                startAt: computed.startAt,
                endAt: computed.endAt,
                durationSeconds: computed.durationSeconds,
                billable: form.billable,
                rateOverride: parseMoney(form.rateOverride),
                conceptId: form.conceptId,
                updatedAt: new Date().toISOString(),
              }
            : entry,
        ),
      };
    });
    setNotice("Tiempo actualizado.");
  }

  function deleteEntry(entryId) {
    if (!window.confirm("¿Eliminar este registro de tiempo?")) return;
    setState((current) => ({ ...current, entries: current.entries.filter((entry) => entry.id !== entryId) }));
    setNotice("Tiempo eliminado.");
  }

  function toggleInvoiced(entryId) {
    setState((current) => ({
      ...current,
      entries: current.entries.map((entry) =>
        entry.id === entryId ? { ...entry, invoiced: !entry.invoiced, updatedAt: new Date().toISOString() } : entry,
      ),
    }));
  }

  function toggleExcluded(entryId) {
    const target = state.entries.find((entry) => entry.id === entryId);
    setState((current) => ({
      ...current,
      entries: current.entries.map((entry) =>
        entry.id === entryId ? { ...entry, excluded: !entry.excluded, updatedAt: new Date().toISOString() } : entry,
      ),
    }));
    setNotice(target?.excluded ? "El registro vuelve a contar." : "Registro excluido de totales y descargas.");
  }

  function addExpense(data) {
    if (!selectedProject) return;
    setState((current) => ({
      ...current,
      expenses: [
        {
          id: createId("expense"),
          projectId: selectedProject.id,
          categoryId: data.categoryId || "",
          description: data.description,
          amount: data.amount,
          date: data.date,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        ...current.expenses,
      ],
      projects: touchProject(current.projects, selectedProject.id),
    }));
    setNotice("Gasto agregado.");
  }

  function createExpenseCategory(name, description) {
    if (!selectedProject) return null;
    const trimmed = name.trim();
    if (!trimmed) {
      setNotice("Agrega un nombre para la categoría.");
      return null;
    }
    const category = {
      id: createId("expense-category"),
      projectId: selectedProject.id,
      name: trimmed,
      description: description.trim(),
      createdAt: new Date().toISOString(),
    };
    setState((current) => ({
      ...current,
      expenseCategories: [category, ...(current.expenseCategories || [])],
      projects: touchProject(current.projects, selectedProject.id),
    }));
    setNotice("Categoría de gasto creada.");
    return category;
  }

  function deleteExpenseCategory(categoryId) {
    const category = (state.expenseCategories || []).find((item) => item.id === categoryId);
    if (!category) return;
    const confirmed = window.confirm(
      `¿Eliminar la categoría "${category.name}"? Los gastos vinculados quedarán sin categoría.`,
    );
    if (!confirmed) return;
    setState((current) => ({
      ...current,
      expenseCategories: (current.expenseCategories || []).filter((item) => item.id !== categoryId),
      expenses: current.expenses.map((expense) =>
        expense.categoryId === categoryId ? { ...expense, categoryId: "", updatedAt: new Date().toISOString() } : expense,
      ),
      projects: touchProject(current.projects, category.projectId),
    }));
    setNotice("Categoría de gasto eliminada.");
  }

  function deleteExpense(expenseId) {
    if (!window.confirm("¿Eliminar este gasto?")) return;
    setState((current) => ({
      ...current,
      expenses: current.expenses.filter((expense) => expense.id !== expenseId),
    }));
    setNotice("Gasto eliminado.");
  }

  function toggleExpenseExcluded(expenseId) {
    const target = state.expenses.find((expense) => expense.id === expenseId);
    setState((current) => ({
      ...current,
      expenses: current.expenses.map((expense) =>
        expense.id === expenseId ? { ...expense, excluded: !expense.excluded, updatedAt: new Date().toISOString() } : expense,
      ),
    }));
    setNotice(target?.excluded ? "El gasto vuelve a contar." : "Gasto excluido de totales y reportes.");
  }

  function addDeadline(data) {
    if (!selectedProject) return;
    setState((current) => ({
      ...current,
      deadlines: [
        {
          id: createId("deadline"),
          projectId: selectedProject.id,
          done: false,
          createdAt: new Date().toISOString(),
          ...data,
        },
        ...current.deadlines,
      ],
    }));
    setNotice("Plazo agregado.");
  }

  function toggleDeadlineDone(deadlineId) {
    setState((current) => ({
      ...current,
      deadlines: current.deadlines.map((deadline) =>
        deadline.id === deadlineId ? { ...deadline, done: !deadline.done } : deadline,
      ),
    }));
  }

  function deleteDeadline(deadlineId) {
    if (!window.confirm("¿Eliminar este plazo?")) return;
    setState((current) => ({
      ...current,
      deadlines: current.deadlines.filter((deadline) => deadline.id !== deadlineId),
    }));
    setNotice("Plazo eliminado.");
  }

  function handleImportBackup(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const restored = parseBackup(String(reader.result));
        setState(restored);
        setView("dashboard");
        setNotice("Respaldo restaurado correctamente.");
      } catch (error) {
        setNotice(error.message || "No se pudo leer el respaldo.");
      }
    };
    reader.readAsText(file);
  }

  const activeDeadlineAlerts = projectDeadlines.filter((deadline) => {
    const status = getDeadlineStatus(deadline);
    return status === "overdue" || status === "soon";
  }).length;

  const tabs = [
    { id: "tiempos", label: "Tiempos", icon: Timer, count: projectEntries.length },
    { id: "gastos", label: "Gastos", icon: Receipt, count: projectExpenses.length },
    {
      id: "plazos",
      label: "Plazos",
      icon: CalendarDays,
      count: projectDeadlines.filter((deadline) => !deadline.done).length,
      alert: activeDeadlineAlerts > 0,
    },
    { id: "config", label: "Configuración", icon: Settings },
  ];

  return (
    <div className="app">
      <Sidebar
        state={state}
        view={view}
        selectedProjectId={state.selectedProjectId}
        isDefaultProject={isDefaultWorkspaceProject}
        onSelectProject={selectProject}
        onShowDashboard={() => setView("dashboard")}
        onNewProject={() => setShowNewProject(true)}
      />

      <div className="main-column">
        <header className="topbar">
          {timerChips.length > 0 ? (
            <div className="topbar-timers" aria-label="Cronómetros activos">
              {timerChips.map(({ timer, project, elapsedSeconds }) => (
                <div key={timer.id} className={timer.running ? "timer-quick-control running" : "timer-quick-control"}>
                  <button
                    type="button"
                    className="timer-chip"
                    title={`Ir al cronómetro de ${project.name}`}
                    onClick={() => selectProject(project.id, "tiempos")}
                  >
                    <span className="timer-chip-dot" />
                    <strong>{formatDuration(elapsedSeconds)}</strong>
                    <span className="timer-chip-name">{project.name}</span>
                  </button>
                  <div className="timer-chip-actions">
                    <button
                      type="button"
                      className="timer-mini-button"
                      title={timer.running ? `Pausar cronómetro de ${project.name}` : `Continuar cronómetro de ${project.name}`}
                      aria-label={timer.running ? `Pausar cronómetro de ${project.name}` : `Continuar cronómetro de ${project.name}`}
                      onClick={() => (timer.running ? pauseTimer(timer.id) : resumeTimer(timer.id))}
                    >
                      {timer.running ? <Pause size={13} /> : <Play size={13} />}
                    </button>
                    <button
                      type="button"
                      className="timer-mini-button finish"
                      title={`Finalizar y registrar cronómetro de ${project.name}`}
                      aria-label={`Finalizar y registrar cronómetro de ${project.name}`}
                      onClick={() => finishTimer(timer.id)}
                    >
                      <Check size={14} strokeWidth={2.5} />
                    </button>
                    <button
                      type="button"
                      className="timer-mini-button cancel"
                      title={`Cancelar cronómetro de ${project.name}`}
                      aria-label={`Cancelar cronómetro de ${project.name}`}
                      onClick={() => discardTimer(timer.id)}
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <span className="topbar-hint">
              <Clock3 size={15} />
              Sin cronómetro activo
            </span>
          )}
          <div className="topbar-actions">
            <span
              className={`local-save-status ${backupSaveStatus.state}`}
              title={
                backupSaveStatus.savedAt
                  ? `Respaldo actualizado: ${new Date(backupSaveStatus.savedAt).toLocaleString("es-MX")}`
                  : lastSavedAt
                    ? `Guardado local: ${lastSavedAt.toLocaleString("es-MX")}`
                    : "Preparando guardado"
              }
            >
              {backupSaveStatus.state === "error" ? <X size={14} /> : backupSaveStatus.state === "saving" ? <Save size={14} /> : <Check size={14} />}
              {backupSaveStatus.state === "error"
                ? "No se pudieron guardar los cambios"
                : backupSaveStatus.state === "saving"
                  ? "Guardando cambios…"
                  : `Todos los cambios están guardados${
                      backupSaveStatus.savedAt
                        ? ` · ${new Date(backupSaveStatus.savedAt).toLocaleTimeString("es-MX", {
                            hour: "numeric",
                            minute: "2-digit",
                          })}`
                        : ""
                    }`}
            </span>
            <button
              type="button"
              className="ghost-button"
              title={
                automaticBackup.fileName
                  ? `Respaldo automático: ${automaticBackup.fileName}${automaticBackup.savedAt ? ` · ${new Date(automaticBackup.savedAt).toLocaleString("es-MX")}` : ""}`
                  : "Elegir un archivo para el respaldo automático"
              }
              onClick={configureAutomaticBackup}
            >
              <Save size={16} />
              {automaticBackup.fileName && automaticBackup.permission === "granted" ? "Auto-respaldo" : "Activar auto"}
            </button>
            <button
              type="button"
              className="ghost-button"
              title="Descargar respaldo completo"
              onClick={() => exportBackup(state)}
            >
              <DatabaseBackup size={16} />
              Respaldo
            </button>
            <button
              type="button"
              className="ghost-button"
              title="Restaurar desde respaldo"
              onClick={() => importInputRef.current?.click()}
            >
              <Upload size={16} />
              Restaurar
            </button>
            <input ref={importInputRef} type="file" accept="application/json" hidden onChange={handleImportBackup} />
          </div>
        </header>

        <main className="workspace">
          {view === "dashboard" || !selectedProject ? (
            <Dashboard
              state={state}
              reportProfile={reportProfile}
              reportProfileFileName={reportProfileFileName}
              onSelectProject={selectProject}
              onSaveReportProfile={saveReportProfile}
              onChooseReportProfileFile={selectReportProfileFile}
              onOpenReportProfileFile={unlockReportProfileFile}
            />
          ) : (
            <div className="project-view">
              <div className="view-heading">
                <div className="view-heading-copy">
                  <span className="view-kicker">
                    {isDefaultWorkspaceProject(selectedProject)
                      ? "Rubro del despacho"
                      : selectedProject.client || "Sin cliente"}
                    {selectedProject.matterNumber ? ` · Exp. ${selectedProject.matterNumber}` : ""}
                  </span>
                  <h2>{selectedProject.name}</h2>
                  <ReportDownloadControl
                    className="project-report-button"
                    rangeKey={`${selectedProject.id}:all`}
                    dateValues={[
                      ...projectEntries.filter((entry) => !entry.excluded).flatMap((entry) => [entry.startAt, entry.endAt || entry.startAt]),
                      ...projectExpenses.filter((expense) => !expense.excluded).map((expense) => expense.date || expense.createdAt),
                    ]}
                    onExport={(language, invoiceNumber, startDate, endDate) =>
                      exportProfessionalTable(
                        selectedProject,
                        state.entries,
                        state.concepts,
                        state.expenses,
                        state.expenseCategories,
                        reportProfile,
                        language,
                        invoiceNumber,
                        startDate,
                        endDate,
                      )
                    }
                  />
                </div>
                {totals && (
                  <div className="heading-stats">
                    <div>
                      <span>Horas cobrables</span>
                      <strong>{formatHours(totals.billableSeconds)}</strong>
                    </div>
                    <div>
                      <span>Por facturar</span>
                      <strong>{formatMoney(totals.pendingTimeTotal, selectedProject.currency)}</strong>
                    </div>
                    <div className="heading-total">
                      <span>Total del asunto</span>
                      <strong>{formatMoney(totals.grandTotal, selectedProject.currency)}</strong>
                    </div>
                  </div>
                )}
              </div>

              <nav className="tab-bar" aria-label="Secciones del asunto">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={activeTab === tab.id ? "tab selected" : "tab"}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    <tab.icon size={16} />
                    {tab.label}
                    {typeof tab.count === "number" && tab.count > 0 && (
                      <span className={tab.alert ? "tab-count alert" : "tab-count"}>{tab.count}</span>
                    )}
                  </button>
                ))}
              </nav>

              {activeTab === "tiempos" && (
                <div className="times-grid">
                  <div className="times-side">
                    <TimerCard
                      project={selectedProject}
                      concepts={projectConcepts}
                      activeTimer={selectedTimer}
                      elapsedSeconds={selectedTimerElapsed}
                      onStart={startTimer}
                      onPause={pauseTimer}
                      onResume={resumeTimer}
                      onFinish={finishTimer}
                      onDiscard={discardTimer}
                      onUpdateTimer={updateActiveTimer}
                    />
                    <ActivitiesPanel
                      concepts={projectConcepts}
                      entries={projectEntries}
                      onCreate={createConcept}
                      onDelete={deleteConcept}
                    />
                  </div>
                  <EntriesPanel
                    project={selectedProject}
                    entries={projectEntries}
                    concepts={projectConcepts}
                    onAdd={addEntry}
                    onUpdate={updateEntry}
                    onDelete={deleteEntry}
                    onToggleInvoiced={toggleInvoiced}
                    onToggleExcluded={toggleExcluded}
                    onExportCsv={() => exportTimeCsv(selectedProject, state.entries, state.concepts, state.expenses)}
                    onExportReport={(language, invoiceNumber, startDate, endDate) =>
                      exportTimeReport(selectedProject, state.entries, state.concepts, reportProfile, language, invoiceNumber, startDate, endDate)
                    }
                    onNotice={setNotice}
                  />
                </div>
              )}

              {activeTab === "gastos" && (
                <div className="expenses-grid">
                  <ExpenseCategoriesPanel
                    categories={projectExpenseCategories}
                    expenses={projectExpenses}
                    onCreate={createExpenseCategory}
                    onDelete={deleteExpenseCategory}
                  />
                  <ExpensesPanel
                    project={selectedProject}
                    expenses={projectExpenses}
                    categories={projectExpenseCategories}
                    onAdd={addExpense}
                    onDelete={deleteExpense}
                    onToggleExcluded={toggleExpenseExcluded}
                    onExportCsv={() => exportExpenseCsv(selectedProject, state.expenses, state.expenseCategories)}
                    onExportReport={(language, invoiceNumber, startDate, endDate) =>
                      exportExpenseReport(
                        selectedProject,
                        state.expenses,
                        state.expenseCategories,
                        reportProfile,
                        language,
                        invoiceNumber,
                        startDate,
                        endDate,
                      )
                    }
                    onNotice={setNotice}
                  />
                </div>
              )}

              {activeTab === "plazos" && (
                <DeadlinesPanel
                  deadlines={projectDeadlines}
                  onAdd={addDeadline}
                  onToggleDone={toggleDeadlineDone}
                  onDelete={deleteDeadline}
                  onNotice={setNotice}
                />
              )}

              {activeTab === "config" && (
                <ProjectConfig
                  project={selectedProject}
                  isDefaultProject={isDefaultWorkspaceProject(selectedProject)}
                  onUpdateField={updateSelectedProject}
                  onChooseFolder={chooseFolder}
                  onSaveSnapshot={saveCurrentProject}
                  onDeleteProject={() => setProjectDeleteTargetId(selectedProject.id)}
                />
              )}
            </div>
          )}
        </main>
      </div>

      {notice && <div className="toast">{notice}</div>}

      {showNewProject && <NewProjectModal onCreate={createProject} onClose={() => setShowNewProject(false)} />}

      {projectDeleteTargetId && (
        <ConfirmDialog
          title="Eliminar asunto"
          message={`Se eliminará "${state.projects.find((project) => project.id === projectDeleteTargetId)?.name}" junto con sus tiempos, actividades, gastos y plazos.`}
          onConfirm={confirmDeleteProject}
          onCancel={() => setProjectDeleteTargetId(null)}
        />
      )}
    </div>
  );
}

export default App;
