import { STORAGE_KEY, slugify } from "./formatters";

const DB_NAME = "legal-time-ledger-handles";
const STORE_NAME = "projectFolders";
const PRIVATE_REPORT_PROFILE_KEY = `${STORAGE_KEY}-private-report-profile`;
const PRIVATE_REPORT_FILE_HANDLE_KEY = "__sgr_private_report_profile_file__";
const AUTOMATIC_BACKUP_FILE_HANDLE_KEY = "__sgr_automatic_backup_file__";

export const DEFAULT_REPORT_PROFILE = {
  professionalName: "Sofía Gómez Ruano",
  firmName: "SGR Arbitration",
  beneficiary: "",
  accountNumber: "",
  bank: "",
  branch: "",
  domesticRouting: "",
};

export const initialState = {
  projects: [],
  entries: [],
  costItems: [],
  concepts: [],
  expenseCategories: [],
  expenses: [],
  deadlines: [],
  activeTimers: [],
  selectedProjectId: null,
};

function normalizeState(parsed) {
  const normalized = {
    ...initialState,
    ...parsed,
    projects: Array.isArray(parsed.projects) ? parsed.projects : [],
    entries: Array.isArray(parsed.entries) ? parsed.entries : [],
    costItems: Array.isArray(parsed.costItems) ? parsed.costItems : [],
    concepts: Array.isArray(parsed.concepts) ? parsed.concepts : [],
    expenseCategories: Array.isArray(parsed.expenseCategories) ? parsed.expenseCategories : [],
    expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
    deadlines: Array.isArray(parsed.deadlines) ? parsed.deadlines : [],
    activeTimers: Array.isArray(parsed.activeTimers)
      ? parsed.activeTimers
      : parsed.activeTimer
        ? [parsed.activeTimer]
        : [],
  };
  delete normalized.activeTimer;
  delete normalized.reportProfile;
  return normalized;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState;
    const parsed = JSON.parse(raw);
    if (parsed.reportProfile && !localStorage.getItem(PRIVATE_REPORT_PROFILE_KEY)) {
      localStorage.setItem(PRIVATE_REPORT_PROFILE_KEY, JSON.stringify({ ...DEFAULT_REPORT_PROFILE, ...parsed.reportProfile }));
    }
    return normalizeState(parsed);
  } catch {
    return initialState;
  }
}

export function loadReportProfile() {
  try {
    const raw = localStorage.getItem(PRIVATE_REPORT_PROFILE_KEY);
    return raw ? { ...DEFAULT_REPORT_PROFILE, ...JSON.parse(raw) } : { ...DEFAULT_REPORT_PROFILE };
  } catch {
    return { ...DEFAULT_REPORT_PROFILE };
  }
}

export function parseBackup(text) {
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.projects)) {
    throw new Error("El archivo no es un respaldo válido.");
  }
  return normalizeState({ ...parsed, activeTimer: null, activeTimers: [] });
}

export function persistState(state) {
  const cleanState = {
    ...state,
    activeTimers: (state.activeTimers || []).map((timer) => ({
      ...timer,
      lastTickAt: timer.running ? new Date().toISOString() : timer.lastTickAt,
    })),
  };
  delete cleanState.activeTimer;
  delete cleanState.reportProfile;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanState));
}

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore(mode, callback) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, mode);
    const store = transaction.objectStore(STORE_NAME);
    const request = callback(store);

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

export function supportsProjectFolders() {
  return typeof window !== "undefined" && "showDirectoryPicker" in window && "indexedDB" in window;
}

export async function pickProjectFolder(projectId) {
  if (!supportsProjectFolders()) {
    throw new Error("Tu navegador no soporta selección de carpetas para apps locales.");
  }

  const handle = await window.showDirectoryPicker({ mode: "readwrite" });
  await withStore("readwrite", (store) => store.put(handle, projectId));
  return handle.name;
}

export async function getProjectFolder(projectId) {
  if (!supportsProjectFolders()) return null;
  try {
    return await withStore("readonly", (store) => store.get(projectId));
  } catch {
    return null;
  }
}

async function verifyPermission(handle) {
  if (!handle) return false;
  const options = { mode: "readwrite" };
  if ((await handle.queryPermission(options)) === "granted") return true;
  return (await handle.requestPermission(options)) === "granted";
}

async function getReportProfileFileHandle() {
  if (typeof indexedDB === "undefined") return null;
  try {
    return await withStore("readonly", (store) => store.get(PRIVATE_REPORT_FILE_HANDLE_KEY));
  } catch {
    return null;
  }
}

async function getAutomaticBackupFileHandle() {
  if (typeof indexedDB === "undefined") return null;
  try {
    return await withStore("readonly", (store) => store.get(AUTOMATIC_BACKUP_FILE_HANDLE_KEY));
  } catch {
    return null;
  }
}

function buildAutomaticBackupPayload(state) {
  const payload = { ...state, activeTimers: [], exportedAt: new Date().toISOString() };
  delete payload.activeTimer;
  delete payload.reportProfile;
  return payload;
}

async function writeAutomaticBackupFile(handle, state) {
  const writable = await handle.createWritable();
  const payload = buildAutomaticBackupPayload(state);
  await writable.write(JSON.stringify(payload, null, 2));
  await writable.close();
  return { saved: true, fileName: handle.name, savedAt: payload.exportedAt, permission: "granted" };
}

export function supportsAutomaticBackupFile() {
  return typeof window !== "undefined" && "showSaveFilePicker" in window && "indexedDB" in window;
}

export async function getAutomaticBackupFileStatus() {
  const handle = await getAutomaticBackupFileHandle();
  if (!handle) return { fileName: "", permission: "prompt" };
  const permission = await handle.queryPermission({ mode: "readwrite" });
  return { fileName: handle.name, permission };
}

export async function chooseAutomaticBackupFile(state) {
  if (!supportsAutomaticBackupFile()) {
    throw new Error("Tu navegador no permite mantener un archivo de respaldo automático.");
  }
  const handle = await window.showSaveFilePicker({
    suggestedName: "sgr-respaldo-automatico.json",
    startIn: "documents",
    types: [{ description: "Respaldo automático de SGR", accept: { "application/json": [".json"] } }],
  });
  await withStore("readwrite", (store) => store.put(handle, AUTOMATIC_BACKUP_FILE_HANDLE_KEY));
  return writeAutomaticBackupFile(handle, state);
}

export async function activateAutomaticBackupFile(state) {
  const handle = await getAutomaticBackupFileHandle();
  if (!handle) return chooseAutomaticBackupFile(state);
  if (!(await verifyPermission(handle))) {
    throw new Error("No se concedió permiso para actualizar el respaldo automático.");
  }
  return writeAutomaticBackupFile(handle, state);
}

export async function saveAutomaticBackupFile(state) {
  const handle = await getAutomaticBackupFileHandle();
  if (!handle) return { saved: false, fileName: "", permission: "prompt" };
  const permission = await handle.queryPermission({ mode: "readwrite" });
  if (permission !== "granted") return { saved: false, fileName: handle.name, permission };
  return writeAutomaticBackupFile(handle, state);
}

async function writeReportProfileFile(handle, profile) {
  const savedProfile = saveReportProfileLocally(profile);
  const writable = await handle.createWritable();
  await writable.write(JSON.stringify(savedProfile, null, 2));
  await writable.close();
  return { profile: savedProfile, fileName: handle.name, savedToFile: true };
}

export function saveReportProfileLocally(profile) {
  const savedProfile = { ...DEFAULT_REPORT_PROFILE, ...profile };
  localStorage.setItem(PRIVATE_REPORT_PROFILE_KEY, JSON.stringify(savedProfile));
  return savedProfile;
}

export function supportsReportProfileFile() {
  return typeof window !== "undefined" && "showSaveFilePicker" in window && "indexedDB" in window;
}

export async function chooseReportProfileFile(profile) {
  if (!supportsReportProfileFile()) {
    throw new Error("Tu navegador no permite guardar directamente un archivo privado.");
  }
  const handle = await window.showSaveFilePicker({
    suggestedName: "sgr-report-private.json",
    startIn: "documents",
    types: [{ description: "Private SGR report settings", accept: { "application/json": [".json"] } }],
  });
  await withStore("readwrite", (store) => store.put(handle, PRIVATE_REPORT_FILE_HANDLE_KEY));
  return writeReportProfileFile(handle, profile);
}

export async function saveReportProfileFile(profile) {
  const savedProfile = saveReportProfileLocally(profile);
  const handle = await getReportProfileFileHandle();
  if (!handle) return { profile: savedProfile, fileName: "", savedToFile: false };

  try {
    if (!(await verifyPermission(handle))) {
      return { profile: savedProfile, fileName: handle.name, savedToFile: false };
    }
    return writeReportProfileFile(handle, savedProfile);
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    return { profile: savedProfile, fileName: handle.name, savedToFile: false };
  }
}

export async function loadReportProfileFromFile() {
  const handle = await getReportProfileFileHandle();
  if (!handle) return null;
  const permission = await handle.queryPermission({ mode: "read" });
  if (permission !== "granted") return { profile: null, fileName: handle.name };
  const file = await handle.getFile();
  const parsed = JSON.parse(await file.text());
  return { profile: saveReportProfileLocally(parsed), fileName: handle.name };
}

export async function openReportProfileFile() {
  const handle = await getReportProfileFileHandle();
  if (!handle) return null;
  if (!(await verifyPermission(handle))) throw new Error("No se concedió permiso para abrir el archivo privado.");
  const file = await handle.getFile();
  const parsed = JSON.parse(await file.text());
  return { profile: saveReportProfileLocally(parsed), fileName: handle.name };
}

export async function saveProjectSnapshot(project, state) {
  const handle = await getProjectFolder(project.id);
  if (!handle) return { saved: false, reason: "Sin carpeta vinculada" };
  const allowed = await verifyPermission(handle);
  if (!allowed) return { saved: false, reason: "Permiso de carpeta pendiente" };

  const payload = {
    project,
    entries: state.entries.filter((entry) => entry.projectId === project.id),
    costItems: state.costItems.filter((item) => item.projectId === project.id),
    concepts: state.concepts.filter((concept) => concept.projectId === project.id),
    expenseCategories: (state.expenseCategories || []).filter((category) => category.projectId === project.id),
    expenses: state.expenses.filter((expense) => expense.projectId === project.id),
    deadlines: state.deadlines.filter((deadline) => deadline.projectId === project.id),
    exportedAt: new Date().toISOString(),
  };

  const fileName = `${slugify(project.name)}-registro-legal.json`;
  const fileHandle = await handle.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(JSON.stringify(payload, null, 2));
  await writable.close();

  return { saved: true, fileName };
}
