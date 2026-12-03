import { createInitialState, DEFAULT_LABELS, PRIORITIES, STATUSES } from './logic.js';

export const STORAGE_KEY = 'neon-tasks-state';

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeLabel(label) {
  if (!isObject(label) || typeof label.id !== 'string' || typeof label.name !== 'string') {
    return null;
  }
  return { id: label.id, name: label.name };
}

function normalizeTask(task) {
  if (!isObject(task)) return null;
  if (typeof task.id !== 'string' || !task.id) return null;
  if (typeof task.title !== 'string') return null;

  const status = STATUSES.includes(task.status) ? task.status : 'todo';
  const priority = PRIORITIES.includes(task.priority) ? task.priority : 'medium';
  const dueDate = typeof task.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate) ? task.dueDate : '';
  const labelId = typeof task.labelId === 'string' ? task.labelId : '';
  const description = typeof task.description === 'string' ? task.description : '';
  const createdAt = typeof task.createdAt === 'string' ? task.createdAt : new Date(0).toISOString();
  const completedAt = typeof task.completedAt === 'string' ? task.completedAt : '';

  return {
    id: task.id,
    title: task.title,
    description,
    priority,
    dueDate,
    labelId,
    status,
    createdAt,
    completedAt: status === 'done' ? (completedAt || createdAt) : '',
  };
}

function normalizeState(raw) {
  if (!isObject(raw)) {
    return { ok: false, error: 'Данные повреждены: ожидается объект.' };
  }

  const version = raw.version === 1 ? 1 : 1;
  const tasks = Array.isArray(raw.tasks) ? raw.tasks.map(normalizeTask).filter(Boolean) : null;
  const labelsRaw = Array.isArray(raw.labels) ? raw.labels.map(normalizeLabel).filter(Boolean) : null;
  const settings = isObject(raw.settings) ? { ...raw.settings } : {};

  if (!tasks || !labelsRaw) {
    return { ok: false, error: 'Данные повреждены: неверный формат задач или меток.' };
  }

  const labels = labelsRaw.length > 0 ? labelsRaw : DEFAULT_LABELS.map((l) => ({ ...l }));

  return {
    ok: true,
    state: { version, tasks, labels, settings },
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ok: true, state: createInitialState() };
    }
    const parsed = JSON.parse(raw);
    const normalized = normalizeState(parsed);
    if (!normalized.ok) {
      return { ok: false, error: normalized.error, state: createInitialState() };
    }
    return normalized;
  } catch {
    return {
      ok: false,
      error: 'Данные повреждены: не удалось прочитать сохранённое состояние.',
      state: createInitialState(),
    };
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
