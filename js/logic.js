export const STATUSES = ['todo', 'doing', 'done'];
export const PRIORITIES = ['low', 'medium', 'high'];

export const DEFAULT_LABELS = [
  { id: 'label-work', name: 'Работа' },
  { id: 'label-home', name: 'Дом' },
  { id: 'label-study', name: 'Учёба' },
  { id: 'label-personal', name: 'Личное' },
];

export function createInitialState() {
  return {
    version: 1,
    tasks: [],
    labels: DEFAULT_LABELS.map((label) => ({ ...label })),
    settings: {},
  };
}

function normalizeTitle(title) {
  return typeof title === 'string' ? title.trim() : '';
}

function normalizeDescription(description) {
  return typeof description === 'string' ? description : '';
}

function normalizePriority(priority) {
  return PRIORITIES.includes(priority) ? priority : 'medium';
}

function normalizeDueDate(dueDate) {
  if (typeof dueDate !== 'string') return '';
  return /^\d{4}-\d{2}-\d{2}$/.test(dueDate) ? dueDate : '';
}

function normalizeLabelId(labelId) {
  return typeof labelId === 'string' ? labelId : '';
}

function normalizeStatus(status) {
  return STATUSES.includes(status) ? status : 'todo';
}

function isIsoDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isIsoDateTime(value) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function toDateUtc(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function fromDateUtc(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(isoDate, days) {
  const date = toDateUtc(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return fromDateUtc(date);
}

function normalizeText(value) {
  return String(value || '').toLocaleLowerCase('ru');
}

export function validateTask(data) {
  const errors = {};
  const title = normalizeTitle(data?.title);
  const description = normalizeDescription(data?.description);
  const priority = data?.priority;
  const dueDate = data?.dueDate;
  const labelId = data?.labelId;
  const status = data?.status;

  if (!title) {
    errors.title = 'Название обязательно';
  } else if (title.length > 100) {
    errors.title = 'Название не должно быть длиннее 100 символов';
  }

  if (data?.description !== undefined && typeof data.description !== 'string') {
    errors.description = 'Описание должно быть строкой';
  }

  if (priority !== undefined && !PRIORITIES.includes(priority)) {
    errors.priority = 'Некорректный приоритет';
  }

  if (dueDate !== undefined && dueDate !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    errors.dueDate = 'Некорректная дата';
  }

  if (labelId !== undefined && typeof labelId !== 'string') {
    errors.labelId = 'Некорректная метка';
  }

  if (status !== undefined && !STATUSES.includes(status)) {
    errors.status = 'Некорректный статус';
  }

  void description;

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function createTask(data, options = {}) {
  const validation = validateTask(data);
  if (!validation.valid) {
    throw new Error(validation.errors.title || 'Некорректные данные задачи');
  }

  const now = typeof options.now === 'string' ? options.now : new Date().toISOString();
  const id = typeof options.id === 'string' && options.id ? options.id : `task-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const status = normalizeStatus(data.status);

  return {
    id,
    title: normalizeTitle(data.title),
    description: normalizeDescription(data.description),
    priority: normalizePriority(data.priority),
    dueDate: normalizeDueDate(data.dueDate),
    labelId: normalizeLabelId(data.labelId),
    status,
    createdAt: now,
    completedAt: status === 'done' ? now : '',
  };
}

export function updateTask(task, patch) {
  const nextData = {
    ...task,
    ...patch,
    id: task.id,
    createdAt: task.createdAt,
    completedAt: task.completedAt,
    status: task.status,
  };

  const validation = validateTask(nextData);
  if (!validation.valid) {
    throw new Error(validation.errors.title || 'Некорректные данные задачи');
  }

  return {
    ...task,
    title: normalizeTitle(nextData.title),
    description: normalizeDescription(nextData.description),
    priority: normalizePriority(nextData.priority),
    dueDate: normalizeDueDate(nextData.dueDate),
    labelId: normalizeLabelId(nextData.labelId),
  };
}

export function deleteTask(tasks, taskId) {
  return tasks.filter((task) => task.id !== taskId);
}

export function moveTask(task, newStatus, now = new Date().toISOString()) {
  if (!STATUSES.includes(newStatus)) {
    throw new Error('Некорректный статус');
  }
  if (task.status === newStatus) {
    return { ...task };
  }

  const completedAt = newStatus === 'done'
    ? (typeof now === 'string' ? now : new Date().toISOString())
    : '';

  return {
    ...task,
    status: newStatus,
    completedAt,
  };
}

export function isOverdue(task, today) {
  if (!task || task.status === 'done') return false;
  const dueDate = normalizeDueDate(task.dueDate);
  if (!dueDate) return false;
  if (!isIsoDate(today)) return false;
  return dueDate < today;
}

export function filterTasks(tasks, filters = {}, today) {
  const query = normalizeText(filters.query).trim();
  const priority = filters.priority || '';
  const labelId = filters.labelId || '';
  const overdueOnly = Boolean(filters.overdueOnly);
  const dueTodayOnly = Boolean(filters.dueTodayOnly);

  return tasks.filter((task) => {
    if (query) {
      const haystack = `${normalizeText(task.title)} ${normalizeText(task.description)}`;
      if (!haystack.includes(query)) return false;
    }
    if (priority && task.priority !== priority) return false;
    if (labelId && task.labelId !== labelId) return false;
    if (overdueOnly && !isOverdue(task, today)) return false;
    if (dueTodayOnly && task.dueDate !== today) return false;
    return true;
  });
}

export function getSummary(tasks, today) {
  const total = tasks.length;
  const inProgress = tasks.filter((task) => task.status === 'doing').length;
  const overdue = tasks.filter((task) => isOverdue(task, today)).length;
  const weekStart = isIsoDate(today) ? addDays(today, -6) : '';
  const completedLast7Days = tasks.filter((task) => {
    if (task.status !== 'done' || !isIsoDateTime(task.completedAt) || !weekStart) return false;
    const completedDate = task.completedAt.slice(0, 10);
    return completedDate >= weekStart && completedDate <= today;
  }).length;

  return { total, inProgress, completedLast7Days, overdue };
}

function validateLabelObject(label, index) {
  if (!label || typeof label !== 'object' || Array.isArray(label)) {
    return `Метка #${index + 1}: неверный формат`;
  }
  if (typeof label.id !== 'string' || !label.id.trim()) {
    return `Метка #${index + 1}: некорректный id`;
  }
  if (typeof label.name !== 'string' || !label.name.trim()) {
    return `Метка #${index + 1}: некорректное название`;
  }
  return '';
}

function validateTaskObject(task, index, labelIds) {
  if (!task || typeof task !== 'object' || Array.isArray(task)) {
    return `Задача #${index + 1}: неверный формат`;
  }
  if (typeof task.id !== 'string' || !task.id.trim()) return `Задача #${index + 1}: некорректный id`;
  if (typeof task.title !== 'string' || !task.title.trim()) return `Задача #${index + 1}: название обязательно`;
  if (task.title.trim().length > 100) return `Задача #${index + 1}: название слишком длинное`;
  if (typeof task.description !== 'string') return `Задача #${index + 1}: некорректное описание`;
  if (!PRIORITIES.includes(task.priority)) return `Задача #${index + 1}: некорректный приоритет`;
  if (!(task.dueDate === '' || isIsoDate(task.dueDate))) return `Задача #${index + 1}: некорректный срок`;
  if (typeof task.labelId !== 'string') return `Задача #${index + 1}: некорректная метка`;
  if (task.labelId && !labelIds.has(task.labelId)) return `Задача #${index + 1}: метка не найдена`;
  if (!STATUSES.includes(task.status)) return `Задача #${index + 1}: некорректный статус`;
  if (!isIsoDateTime(task.createdAt)) return `Задача #${index + 1}: некорректная дата создания`;
  if (!(task.completedAt === '' || isIsoDateTime(task.completedAt))) return `Задача #${index + 1}: некорректная дата выполнения`;
  if (task.status === 'done' && !task.completedAt) return `Задача #${index + 1}: для выполненной задачи нужна дата выполнения`;
  if (task.status !== 'done' && task.completedAt) return `Задача #${index + 1}: completedAt должен быть пустым для невыполненной задачи`;
  return '';
}

export function validateImportedData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, error: 'Неверный формат файла: ожидается JSON-объект.' };
  }
  if (data.version !== 1) {
    return { ok: false, error: 'Неверный формат файла: неподдерживаемая версия.' };
  }
  if (!Array.isArray(data.tasks)) {
    return { ok: false, error: 'Неверный формат файла: tasks должен быть массивом.' };
  }
  if (!Array.isArray(data.labels)) {
    return { ok: false, error: 'Неверный формат файла: labels должен быть массивом.' };
  }

  const labelIds = new Set();
  const labels = [];
  for (let i = 0; i < data.labels.length; i += 1) {
    const err = validateLabelObject(data.labels[i], i);
    if (err) return { ok: false, error: err };
    const label = { id: data.labels[i].id, name: data.labels[i].name.trim() };
    if (labelIds.has(label.id)) {
      return { ok: false, error: `Метка #${i + 1}: дублирующийся id` };
    }
    labelIds.add(label.id);
    labels.push(label);
  }

  const taskIds = new Set();
  const tasks = [];
  for (let i = 0; i < data.tasks.length; i += 1) {
    const err = validateTaskObject(data.tasks[i], i, labelIds);
    if (err) return { ok: false, error: err };
    const task = data.tasks[i];
    if (taskIds.has(task.id)) {
      return { ok: false, error: `Задача #${i + 1}: дублирующийся id` };
    }
    taskIds.add(task.id);
    tasks.push({
      id: task.id,
      title: task.title.trim(),
      description: task.description,
      priority: task.priority,
      dueDate: task.dueDate,
      labelId: task.labelId,
      status: task.status,
      createdAt: task.createdAt,
      completedAt: task.completedAt,
    });
  }

  const settings = data.settings && typeof data.settings === 'object' && !Array.isArray(data.settings)
    ? { ...data.settings }
    : {};

  return {
    ok: true,
    state: {
      version: 1,
      tasks,
      labels,
      settings,
    },
  };
}

export function addLabel(labels, name, id) {
  const trimmed = normalizeTitle(name);
  if (!trimmed) {
    return { ok: false, error: 'Название метки обязательно' };
  }
  if (trimmed.length > 30) {
    return { ok: false, error: 'Название метки не должно быть длиннее 30 символов' };
  }
  if (labels.some((label) => normalizeText(label.name) === normalizeText(trimmed))) {
    return { ok: false, error: 'Метка с таким названием уже существует' };
  }
  const label = { id: id || `label-${Date.now()}-${Math.random().toString(16).slice(2)}`, name: trimmed };
  return { ok: true, labels: [...labels, label], label };
}

export function renameLabel(labels, labelId, name) {
  const trimmed = normalizeTitle(name);
  if (!trimmed) {
    return { ok: false, error: 'Название метки обязательно' };
  }
  if (trimmed.length > 30) {
    return { ok: false, error: 'Название метки не должно быть длиннее 30 символов' };
  }
  const exists = labels.some((label) => label.id === labelId);
  if (!exists) {
    return { ok: false, error: 'Метка не найдена' };
  }
  if (labels.some((label) => label.id !== labelId && normalizeText(label.name) === normalizeText(trimmed))) {
    return { ok: false, error: 'Метка с таким названием уже существует' };
  }
  return {
    ok: true,
    labels: labels.map((label) => (label.id === labelId ? { ...label, name: trimmed } : label)),
  };
}

export function deleteLabel(state, labelId) {
  const labels = state.labels.filter((label) => label.id !== labelId);
  const tasks = state.tasks.map((task) => (task.labelId === labelId ? { ...task, labelId: '' } : task));
  return { ...state, labels, tasks };
}

export function createSeedState(today) {
  const base = isIsoDate(today) ? today : '2026-12-03';
  const yesterday = addDays(base, -1);
  const tomorrow = addDays(base, 1);
  const labels = DEFAULT_LABELS.map((label) => ({ ...label }));

  const tasks = [
    { id: 'seed-1', title: 'Подготовить презентацию', description: 'Слайды для демо проекта', priority: 'high', dueDate: yesterday, labelId: 'label-work', status: 'todo', createdAt: `${addDays(base, -5)}T09:00:00.000Z`, completedAt: '' },
    { id: 'seed-2', title: 'Купить продукты', description: 'Молоко, хлеб, фрукты', priority: 'low', dueDate: base, labelId: 'label-home', status: 'todo', createdAt: `${addDays(base, -2)}T10:00:00.000Z`, completedAt: '' },
    { id: 'seed-3', title: 'Прочитать главу по тестам', description: 'Node.js test runner', priority: 'medium', dueDate: tomorrow, labelId: 'label-study', status: 'doing', createdAt: `${addDays(base, -3)}T11:00:00.000Z`, completedAt: '' },
    { id: 'seed-4', title: 'Отправить отчёт', description: 'Еженедельный статус', priority: 'high', dueDate: base, labelId: 'label-work', status: 'doing', createdAt: `${addDays(base, -1)}T08:30:00.000Z`, completedAt: '' },
    { id: 'seed-5', title: 'Записаться к врачу', description: 'Плановый осмотр', priority: 'medium', dueDate: tomorrow, labelId: 'label-personal', status: 'todo', createdAt: `${addDays(base, -4)}T12:00:00.000Z`, completedAt: '' },
    { id: 'seed-6', title: 'Убрать рабочий стол', description: 'Разобрать документы', priority: 'low', dueDate: yesterday, labelId: 'label-home', status: 'done', createdAt: `${addDays(base, -6)}T09:15:00.000Z`, completedAt: `${addDays(base, -1)}T15:00:00.000Z` },
    { id: 'seed-7', title: 'Сделать домашнее задание', description: 'Задачи по алгоритмам', priority: 'high', dueDate: tomorrow, labelId: 'label-study', status: 'done', createdAt: `${addDays(base, -7)}T13:00:00.000Z`, completedAt: `${addDays(base, -2)}T18:00:00.000Z` },
    { id: 'seed-8', title: 'Позвонить клиенту', description: 'Уточнить требования', priority: 'medium', dueDate: base, labelId: 'label-work', status: 'todo', createdAt: `${addDays(base, -1)}T14:00:00.000Z`, completedAt: '' },
    { id: 'seed-9', title: 'Обновить резюме', description: 'Добавить последний проект', priority: 'low', dueDate: '', labelId: 'label-personal', status: 'doing', createdAt: `${addDays(base, -8)}T16:00:00.000Z`, completedAt: '' },
    { id: 'seed-10', title: 'Проверить тесты', description: 'Запустить npm test перед сдачей', priority: 'high', dueDate: tomorrow, labelId: 'label-study', status: 'todo', createdAt: `${addDays(base, -2)}T17:00:00.000Z`, completedAt: '' },
    { id: 'seed-11', title: 'Оплатить счета', description: 'Интернет и коммунальные услуги', priority: 'medium', dueDate: yesterday, labelId: 'label-home', status: 'doing', createdAt: `${addDays(base, -5)}T07:45:00.000Z`, completedAt: '' },
    { id: 'seed-12', title: 'Спланировать выходные', description: 'Составить список дел', priority: 'low', dueDate: tomorrow, labelId: 'label-personal', status: 'done', createdAt: `${addDays(base, -9)}T19:00:00.000Z`, completedAt: `${addDays(base, -3)}T10:30:00.000Z` },
    { id: 'seed-13', title: 'Рефакторинг кода', description: 'Упростить обработчики событий', priority: 'medium', dueDate: '', labelId: 'label-work', status: 'done', createdAt: `${addDays(base, -10)}T09:00:00.000Z`, completedAt: `${addDays(base, -4)}T14:20:00.000Z` },
  ];

  return {
    version: 1,
    tasks,
    labels,
    settings: {},
  };
}
