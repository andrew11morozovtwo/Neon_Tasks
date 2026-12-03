import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createTask,
  updateTask,
  deleteTask,
  moveTask,
  isOverdue,
  validateTask,
  filterTasks,
  getSummary,
  validateImportedData,
  addLabel,
  renameLabel,
  deleteLabel,
  createSeedState,
} from '../js/logic.js';

test('createTask: создаёт задачу с ожидаемыми полями', () => {
  const task = createTask(
    {
      title: '  Написать отчёт  ',
      description: 'Подготовить итоговый отчёт',
      priority: 'high',
      dueDate: '2026-12-10',
      labelId: 'label-work',
      status: 'todo',
    },
    { id: 'task-1', now: '2026-12-03T10:00:00.000Z' },
  );

  assert.deepEqual(task, {
    id: 'task-1',
    title: 'Написать отчёт',
    description: 'Подготовить итоговый отчёт',
    priority: 'high',
    dueDate: '2026-12-10',
    labelId: 'label-work',
    status: 'todo',
    createdAt: '2026-12-03T10:00:00.000Z',
    completedAt: '',
  });
});

test('updateTask: возвращает новую задачу и не изменяет исходную', () => {
  const original = {
    id: 'task-1',
    title: 'Старая задача',
    description: 'Описание',
    priority: 'low',
    dueDate: '2026-12-05',
    labelId: 'label-home',
    status: 'todo',
    createdAt: '2026-12-01T09:00:00.000Z',
    completedAt: '',
  };
  const originalCopy = structuredClone(original);

  const updated = updateTask(original, {
    title: 'Новая задача',
    description: 'Новое описание',
    priority: 'medium',
    dueDate: '2026-12-06',
    labelId: 'label-study',
  });

  assert.deepEqual(updated, {
    id: 'task-1',
    title: 'Новая задача',
    description: 'Новое описание',
    priority: 'medium',
    dueDate: '2026-12-06',
    labelId: 'label-study',
    status: 'todo',
    createdAt: '2026-12-01T09:00:00.000Z',
    completedAt: '',
  });
  assert.deepEqual(original, originalCopy);
  assert.notEqual(updated, original);
});

test('deleteTask: удаляет задачу по id и не изменяет исходный массив', () => {
  const tasks = [
    { id: 'task-1', title: 'A' },
    { id: 'task-2', title: 'B' },
    { id: 'task-3', title: 'C' },
  ];
  const tasksCopy = structuredClone(tasks);

  const result = deleteTask(tasks, 'task-2');

  assert.deepEqual(result, [
    { id: 'task-1', title: 'A' },
    { id: 'task-3', title: 'C' },
  ]);
  assert.deepEqual(tasks, tasksCopy);
});

test('moveTask: перенос в done ставит completedAt', () => {
  const task = {
    id: 'task-1',
    title: 'Задача',
    description: '',
    priority: 'medium',
    dueDate: '',
    labelId: '',
    status: 'doing',
    createdAt: '2026-12-01T09:00:00.000Z',
    completedAt: '',
  };

  const moved = moveTask(task, 'done', '2026-12-03T12:00:00.000Z');

  assert.deepEqual(moved, {
    id: 'task-1',
    title: 'Задача',
    description: '',
    priority: 'medium',
    dueDate: '',
    labelId: '',
    status: 'done',
    createdAt: '2026-12-01T09:00:00.000Z',
    completedAt: '2026-12-03T12:00:00.000Z',
  });
  assert.notEqual(moved, task);
});

test('moveTask: выход из done очищает completedAt', () => {
  const task = {
    id: 'task-1',
    title: 'Задача',
    description: '',
    priority: 'medium',
    dueDate: '',
    labelId: '',
    status: 'done',
    createdAt: '2026-12-01T09:00:00.000Z',
    completedAt: '2026-12-02T12:00:00.000Z',
  };

  const moved = moveTask(task, 'todo', '2026-12-03T12:00:00.000Z');

  assert.deepEqual(moved, {
    id: 'task-1',
    title: 'Задача',
    description: '',
    priority: 'medium',
    dueDate: '',
    labelId: '',
    status: 'todo',
    createdAt: '2026-12-01T09:00:00.000Z',
    completedAt: '',
  });
});

test('isOverdue: граница по дате и статусу', () => {
  const today = '2026-12-03';
  const base = {
    id: 'task-1',
    title: 'Задача',
    description: '',
    priority: 'medium',
    labelId: '',
    createdAt: '2026-12-01T09:00:00.000Z',
    completedAt: '',
  };

  assert.equal(isOverdue({ ...base, dueDate: '2026-12-02', status: 'todo' }, today), true); // вчера
  assert.equal(isOverdue({ ...base, dueDate: '2026-12-03', status: 'todo' }, today), false); // сегодня
  assert.equal(isOverdue({ ...base, dueDate: '2026-12-04', status: 'todo' }, today), false); // завтра
  assert.equal(isOverdue({ ...base, dueDate: '2026-12-02', status: 'done', completedAt: '2026-12-02T10:00:00.000Z' }, today), false); // выполненная не просрочена
});

test('validateTask: проверяет название', () => {
  const empty = validateTask({ title: '   ' });
  assert.equal(empty.valid, false);
  assert.equal(empty.errors.title, 'Название обязательно');

  const tooLong = validateTask({ title: 'a'.repeat(101) });
  assert.equal(tooLong.valid, false);
  assert.equal(tooLong.errors.title, 'Название не должно быть длиннее 100 символов');

  const ok = validateTask({ title: 'a'.repeat(100) });
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.errors, {});
});

test('filterTasks: поиск, фильтры и комбинации', () => {
  const today = '2026-12-03';
  const tasks = [
    { id: 't1', title: 'Купить молоко', description: 'магазин', priority: 'low', dueDate: '2026-12-02', labelId: 'l-home', status: 'todo', createdAt: '2026-12-01T00:00:00.000Z', completedAt: '' },
    { id: 't2', title: 'Сдать отчёт', description: 'Молоко не нужно', priority: 'high', dueDate: '2026-12-03', labelId: 'l-work', status: 'doing', createdAt: '2026-12-01T00:00:00.000Z', completedAt: '' },
    { id: 't3', title: 'Прочитать книгу', description: 'учёба', priority: 'medium', dueDate: '2026-12-04', labelId: 'l-study', status: 'done', createdAt: '2026-12-01T00:00:00.000Z', completedAt: '2026-12-02T00:00:00.000Z' },
  ];

  assert.deepEqual(filterTasks(tasks, { query: 'мОЛоко' }, today).map((t) => t.id), ['t1', 't2']);
  assert.deepEqual(filterTasks(tasks, { priority: 'high' }, today).map((t) => t.id), ['t2']);
  assert.deepEqual(filterTasks(tasks, { labelId: 'l-study' }, today).map((t) => t.id), ['t3']);
  assert.deepEqual(filterTasks(tasks, { overdueOnly: true }, today).map((t) => t.id), ['t1']);
  assert.deepEqual(filterTasks(tasks, { dueTodayOnly: true }, today).map((t) => t.id), ['t2']);
  assert.deepEqual(
    filterTasks(tasks, { query: 'отчёт', priority: 'high', labelId: 'l-work', dueTodayOnly: true }, today).map((t) => t.id),
    ['t2'],
  );
  assert.deepEqual(filterTasks(tasks, { query: 'нет такого' }, today), []);
});

test('getSummary: считает показатели по переданной дате', () => {
  const today = '2026-12-03';
  const tasks = [
    { id: 't1', status: 'todo', dueDate: '2026-12-02', completedAt: '' },
    { id: 't2', status: 'doing', dueDate: '2026-12-03', completedAt: '' },
    { id: 't3', status: 'done', dueDate: '2026-12-01', completedAt: '2026-11-26T23:59:59.000Z' }, // 7 дней назад - не входит
    { id: 't4', status: 'done', dueDate: '2026-12-01', completedAt: '2026-11-27T00:00:00.000Z' }, // входит (6 дней назад)
    { id: 't5', status: 'done', dueDate: '2026-12-01', completedAt: '2026-12-03T12:00:00.000Z' }, // сегодня
    { id: 't6', status: 'done', dueDate: '2026-12-01', completedAt: '2026-12-04T12:00:00.000Z' }, // будущее - не входит
  ];

  assert.deepEqual(getSummary(tasks, today), {
    total: 6,
    inProgress: 1,
    completedLast7Days: 2,
    overdue: 1,
  });
});

test('validateImportedData: принимает корректные данные', () => {
  const data = {
    version: 1,
    tasks: [
      {
        id: 'task-1',
        title: 'Задача',
        description: 'Описание',
        priority: 'high',
        dueDate: '2026-12-03',
        labelId: 'label-work',
        status: 'done',
        createdAt: '2026-12-01T10:00:00.000Z',
        completedAt: '2026-12-02T10:00:00.000Z',
      },
    ],
    labels: [{ id: 'label-work', name: 'Работа' }],
    settings: { theme: 'dark' },
  };

  const result = validateImportedData(data);
  assert.equal(result.ok, true);
  assert.deepEqual(result.state, data);
});

test('validateImportedData: отклоняет неверный формат и не меняет смысл', () => {
  const invalidCases = [
    [{}, 'Неверный формат файла: неподдерживаемая версия.'],
    [{ version: 1, tasks: 'no', labels: [] }, 'Неверный формат файла: tasks должен быть массивом.'],
    [{ version: 1, tasks: [], labels: 'no' }, 'Неверный формат файла: labels должен быть массивом.'],
    [{ version: 2, tasks: [], labels: [] }, 'Неверный формат файла: неподдерживаемая версия.'],
  ];

  for (const [input, expectedError] of invalidCases) {
    const copy = structuredClone(input);
    const result = validateImportedData(input);
    assert.equal(result.ok, false);
    assert.equal(result.error, expectedError);
    assert.deepEqual(input, copy);
  }
});

test('label management: add/rename/delete', () => {
  const labels = [{ id: 'l1', name: 'Работа' }];

  const added = addLabel(labels, 'Дом', 'l2');
  assert.equal(added.ok, true);
  assert.deepEqual(added.labels, [{ id: 'l1', name: 'Работа' }, { id: 'l2', name: 'Дом' }]);

  const renamed = renameLabel(added.labels, 'l2', 'Домашнее');
  assert.equal(renamed.ok, true);
  assert.deepEqual(renamed.labels, [{ id: 'l1', name: 'Работа' }, { id: 'l2', name: 'Домашнее' }]);

  const state = {
    version: 1,
    labels: renamed.labels,
    tasks: [
      { id: 't1', title: 'A', description: '', priority: 'low', dueDate: '', labelId: 'l2', status: 'todo', createdAt: '2026-12-01T00:00:00.000Z', completedAt: '' },
      { id: 't2', title: 'B', description: '', priority: 'low', dueDate: '', labelId: 'l1', status: 'todo', createdAt: '2026-12-01T00:00:00.000Z', completedAt: '' },
    ],
    settings: {},
  };
  const deleted = deleteLabel(state, 'l2');
  assert.deepEqual(deleted.labels, [{ id: 'l1', name: 'Работа' }]);
  assert.deepEqual(deleted.tasks.map((t) => t.labelId), ['', 'l1']);
});

test('createSeedState: создаёт 12-15 задач с нужными свойствами', () => {
  const today = '2026-12-03';
  const seed = createSeedState(today);
  assert.equal(seed.version, 1);
  assert.ok(seed.tasks.length >= 12 && seed.tasks.length <= 15);
  assert.ok(seed.tasks.some((t) => t.dueDate === '2026-12-02'));
  assert.ok(seed.tasks.some((t) => t.dueDate === '2026-12-03'));
  assert.ok(seed.tasks.some((t) => t.dueDate === '2026-12-04'));
  assert.ok(seed.tasks.some((t) => t.status === 'done'));
  const priorities = new Set(seed.tasks.map((t) => t.priority));
  assert.deepEqual(priorities, new Set(['low', 'medium', 'high']));
});
