import {
  createTask,
  updateTask,
  deleteTask,
  moveTask,
  validateTask,
  createSeedState,
  validateImportedData,
  addLabel,
  renameLabel,
  deleteLabel,
  createInitialState,
} from './logic.js';
import { loadState, saveState } from './storage.js';
import { createUI } from './ui.js';

let state = null;
let ui = null;
let filters = {
  query: '',
  priority: '',
  labelId: '',
  overdueOnly: false,
  dueTodayOnly: false,
};

function getToday() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function generateId(prefix = 'task') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeTheme(theme) {
  return ['dark', 'light', 'system'].includes(theme) ? theme : 'dark';
}

function applyTheme(theme) {
  const normalized = normalizeTheme(theme);
  document.documentElement.dataset.theme = normalized;
  if (ui) ui.setTheme(normalized);
}

function persistAndRender() {
  saveState(state);
  ui.render(state, filters);
}

function getTaskById(taskId) {
  return state.tasks.find((task) => task.id === taskId) || null;
}

function handleCreateRequest() {
  ui.openTaskModal('create', null, state.labels);
}

function handleEdit(taskId) {
  const task = getTaskById(taskId);
  if (!task) return;
  ui.openTaskModal('edit', task, state.labels);
}

function handleDelete(taskId) {
  const task = getTaskById(taskId);
  if (!task) return;
  const confirmed = window.confirm(`Удалить задачу «${task.title}»?`);
  if (!confirmed) return;
  state = { ...state, tasks: deleteTask(state.tasks, taskId) };
  persistAndRender();
}

function handleMove(taskId, newStatus) {
  const task = getTaskById(taskId);
  if (!task) return;
  const moved = moveTask(task, newStatus, new Date().toISOString());
  if (moved.status === task.status && moved.completedAt === task.completedAt) return;
  state = {
    ...state,
    tasks: state.tasks.map((item) => (item.id === taskId ? moved : item)),
  };
  persistAndRender();
}

function handleTaskSubmit(formData) {
  const payload = {
    title: formData.title,
    description: formData.description,
    priority: formData.priority,
    dueDate: formData.dueDate,
    labelId: formData.labelId,
  };

  const validation = validateTask(payload);
  if (!validation.valid) {
    ui.showTaskErrors(validation.errors);
    return;
  }

  if (formData.id) {
    const existing = getTaskById(formData.id);
    if (!existing) {
      ui.closeTaskModal();
      return;
    }
    const updated = updateTask(existing, payload);
    state = {
      ...state,
      tasks: state.tasks.map((task) => (task.id === existing.id ? updated : task)),
    };
  } else {
    const task = createTask(payload, { id: generateId('task'), now: new Date().toISOString() });
    state = { ...state, tasks: [...state.tasks, task] };
  }

  ui.closeTaskModal();
  persistAndRender();
}

function handleFiltersChange(nextFilters) {
  filters = { ...filters, ...nextFilters };
  ui.render(state, filters);
}

function handleResetFilters() {
  filters = { query: '', priority: '', labelId: '', overdueOnly: false, dueTodayOnly: false };
  ui.setFilters(filters);
  ui.render(state, filters);
}

function handleSeed() {
  const confirmed = window.confirm('Заполнить доску тестовыми данными? Текущие задачи и метки будут заменены.');
  if (!confirmed) return;
  const seed = createSeedState(getToday());
  state = {
    ...seed,
    settings: { ...state.settings, ...seed.settings, theme: normalizeTheme(state.settings?.theme) },
  };
  applyTheme(state.settings.theme);
  ui.showStatus('Тестовые данные загружены.', 'info');
  persistAndRender();
}

function handleExport() {
  try {
    const json = JSON.stringify(state, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'neon-tasks-data.json';
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    ui.showStatus('Данные экспортированы в JSON-файл.', 'info');
  } catch {
    ui.showStatus('Не удалось экспортировать данные.', 'error');
  }
}

async function handleImport(file) {
  try {
    const text = await file.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      ui.showStatus('Ошибка импорта: файл содержит некорректный JSON.', 'error');
      return;
    }

    const result = validateImportedData(parsed);
    if (!result.ok) {
      ui.showStatus(`Ошибка импорта: ${result.error}`, 'error');
      return;
    }

    state = result.state;
    const theme = normalizeTheme(state.settings?.theme);
    state = { ...state, settings: { ...state.settings, theme } };
    applyTheme(theme);
    filters = { ...filters, labelId: '' };
    ui.setFilters(filters);
    ui.showStatus('Данные успешно импортированы.', 'info');
    persistAndRender();
  } catch {
    ui.showStatus('Ошибка импорта: не удалось прочитать файл.', 'error');
  }
}

function handleDeleteAll() {
  const confirmed = window.confirm('Удалить все данные? Это действие нельзя отменить.');
  if (!confirmed) return;
  const theme = normalizeTheme(state.settings?.theme);
  state = createInitialState();
  state = { ...state, settings: { ...state.settings, theme } };
  filters = { query: '', priority: '', labelId: '', overdueOnly: false, dueTodayOnly: false };
  ui.setFilters(filters);
  applyTheme(theme);
  ui.showStatus('Все данные удалены.', 'info');
  persistAndRender();
}

function handleThemeChange(theme) {
  const normalized = normalizeTheme(theme);
  state = { ...state, settings: { ...state.settings, theme: normalized } };
  applyTheme(normalized);
  persistAndRender();
}

function handleLabelSubmit({ id, name }) {
  if (id) {
    const result = renameLabel(state.labels, id, name);
    if (!result.ok) {
      ui.setLabelFormError(result.error);
      return;
    }
    state = { ...state, labels: result.labels };
    ui.resetLabelForm();
    ui.showStatus('Метка переименована.', 'info');
  } else {
    const result = addLabel(state.labels, name, generateId('label'));
    if (!result.ok) {
      ui.setLabelFormError(result.error);
      return;
    }
    state = { ...state, labels: result.labels };
    ui.resetLabelForm();
    ui.showStatus('Метка добавлена.', 'info');
  }
  persistAndRender();
}

function handleLabelDelete(labelId) {
  const label = state.labels.find((item) => item.id === labelId);
  if (!label) return;
  const confirmed = window.confirm(`Удалить метку «${label.name}»? Она будет снята со всех задач.`);
  if (!confirmed) return;
  state = deleteLabel(state, labelId);
  if (filters.labelId === labelId) {
    filters = { ...filters, labelId: '' };
    ui.setFilters(filters);
  }
  ui.showStatus('Метка удалена.', 'info');
  persistAndRender();
}

function init() {
  ui = createUI({
    onCreateRequest: handleCreateRequest,
    onEdit: handleEdit,
    onDelete: handleDelete,
    onMove: handleMove,
    onTaskSubmit: handleTaskSubmit,
    onFiltersChange: handleFiltersChange,
    onResetFilters: handleResetFilters,
    onSeed: handleSeed,
    onExport: handleExport,
    onImport: handleImport,
    onDeleteAll: handleDeleteAll,
    onThemeChange: handleThemeChange,
    onLabelSubmit: handleLabelSubmit,
    onLabelDelete: handleLabelDelete,
  });

  const loaded = loadState();
  state = loaded.state;
  const theme = normalizeTheme(state.settings?.theme);
  state = { ...state, settings: { ...state.settings, theme } };
  applyTheme(theme);

  if (!loaded.ok) {
    ui.showStatus(`${loaded.error} Загружено пустое состояние.`, 'error');
    saveState(state);
  }

  ui.setFilters(filters);
  ui.render(state, filters);
}

init();
