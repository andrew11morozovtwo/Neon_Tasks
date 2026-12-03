import { filterTasks, getSummary, isOverdue, STATUSES } from './logic.js';

const PRIORITY_LABELS = {
  low: 'Низкий приоритет',
  medium: 'Средний приоритет',
  high: 'Высокий приоритет',
};

function getToday() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDate(isoDate) {
  if (!isoDate) return '';
  const [year, month, day] = isoDate.split('-');
  if (!year || !month || !day) return isoDate;
  return `${day}.${month}.${year}`;
}

function createIconButton(text, label, className, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = className;
  btn.textContent = text;
  btn.setAttribute('aria-label', label);
  btn.addEventListener('click', (event) => {
    event.stopPropagation();
    onClick();
  });
  return btn;
}

function hasActiveFilters(filters) {
  return Boolean(
    filters.query?.trim()
    || filters.priority
    || filters.labelId
    || filters.overdueOnly
    || filters.dueTodayOnly,
  );
}

export function createUI(handlers) {
  const newTaskBtn = document.getElementById('new-task-btn');
  const mobileNewTaskBtn = document.getElementById('mobile-new-task-btn');
  const statusMessage = document.getElementById('status-message');

  const searchInput = document.getElementById('search-input');
  const filterPriority = document.getElementById('filter-priority');
  const filterLabel = document.getElementById('filter-label');
  const filterOverdue = document.getElementById('filter-overdue');
  const filterToday = document.getElementById('filter-today');
  const resetFiltersBtn = document.getElementById('reset-filters-btn');

  const labelsBtn = document.getElementById('labels-btn');
  const seedBtn = document.getElementById('seed-btn');
  const exportBtn = document.getElementById('export-btn');
  const importBtn = document.getElementById('import-btn');
  const importInput = document.getElementById('import-input');
  const deleteAllBtn = document.getElementById('delete-all-btn');
  const themeSelect = document.getElementById('theme-select');

  const summaryEls = {
    total: document.getElementById('summary-total'),
    inProgress: document.getElementById('summary-in-progress'),
    completedLast7Days: document.getElementById('summary-completed-week'),
    overdue: document.getElementById('summary-overdue'),
  };

  const modal = document.getElementById('task-modal');
  const modalTitle = document.getElementById('modal-title');
  const modalCloseBtn = document.getElementById('modal-close-btn');
  const modalCancelBtn = document.getElementById('modal-cancel-btn');
  const form = document.getElementById('task-form');
  const taskIdInput = document.getElementById('task-id');
  const titleInput = document.getElementById('task-title');
  const descriptionInput = document.getElementById('task-description');
  const priorityInput = document.getElementById('task-priority');
  const dueDateInput = document.getElementById('task-due-date');
  const labelInput = document.getElementById('task-label');

  const errorEls = {
    title: document.getElementById('error-title'),
    description: document.getElementById('error-description'),
    priority: document.getElementById('error-priority'),
    dueDate: document.getElementById('error-dueDate'),
    labelId: document.getElementById('error-labelId'),
  };

  const labelsModal = document.getElementById('labels-modal');
  const labelsCloseBtn = document.getElementById('labels-close-btn');
  const labelForm = document.getElementById('label-form');
  const labelIdInput = document.getElementById('label-id');
  const labelNameInput = document.getElementById('label-name-input');
  const labelFormError = document.getElementById('error-label-name');
  const labelCancelEditBtn = document.getElementById('label-cancel-edit-btn');
  const labelSaveBtn = document.getElementById('label-save-btn');
  const labelsList = document.getElementById('labels-list');

  const countEls = {
    todo: document.getElementById('count-todo'),
    doing: document.getElementById('count-doing'),
    done: document.getElementById('count-done'),
  };

  const columnEls = {
    todo: document.querySelector('[data-column="todo"]'),
    doing: document.querySelector('[data-column="doing"]'),
    done: document.querySelector('[data-column="done"]'),
  };

  const columnCards = {
    todo: document.querySelector('.column[data-status="todo"]'),
    doing: document.querySelector('.column[data-status="doing"]'),
    done: document.querySelector('.column[data-status="done"]'),
  };

  const boardTabs = Array.from(document.querySelectorAll('.board-tabs__tab'));
  let activeTab = 'todo';
  let lastFocus = null;
  let lastLabelsFocus = null;
  let currentFilters = { query: '', priority: '', labelId: '', overdueOnly: false, dueTodayOnly: false };

  function showStatus(message, type = 'error') {
    if (!message) {
      statusMessage.hidden = true;
      statusMessage.textContent = '';
      statusMessage.className = 'status-message';
      return;
    }
    statusMessage.hidden = false;
    statusMessage.textContent = message;
    statusMessage.className = `status-message${type === 'info' ? ' status-message--info' : ''}`;
  }

  function clearTaskErrors() {
    for (const key of Object.keys(errorEls)) {
      errorEls[key].textContent = '';
    }
    [titleInput, descriptionInput, priorityInput, dueDateInput, labelInput].forEach((el) => el.removeAttribute('aria-invalid'));
  }

  function showTaskErrors(errors) {
    clearTaskErrors();
    const fieldMap = { title: titleInput, description: descriptionInput, priority: priorityInput, dueDate: dueDateInput, labelId: labelInput };
    for (const [key, message] of Object.entries(errors || {})) {
      if (errorEls[key]) errorEls[key].textContent = message;
      if (fieldMap[key]) fieldMap[key].setAttribute('aria-invalid', 'true');
    }
  }

  function fillLabelSelect(selectEl, labels, selected = '', includeAll = false) {
    selectEl.replaceChildren();
    const first = document.createElement('option');
    first.value = '';
    first.textContent = includeAll ? 'Все' : 'Без метки';
    selectEl.append(first);
    for (const label of labels) {
      const option = document.createElement('option');
      option.value = label.id;
      option.textContent = label.name;
      selectEl.append(option);
    }
    selectEl.value = selected || '';
  }

  function syncLabelFilters(labels) {
    const current = filterLabel.value || currentFilters.labelId || '';
    fillLabelSelect(filterLabel, labels, current, true);
    if (filterLabel.value !== current) {
      filterLabel.value = '';
      currentFilters.labelId = '';
      handlers.onFiltersChange(getFilters());
    }
  }

  function openTaskModal(mode, task, labels) {
    lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    clearTaskErrors();
    fillLabelSelect(labelInput, labels, task?.labelId || '', false);

    if (mode === 'edit' && task) {
      modalTitle.textContent = 'Редактирование задачи';
      taskIdInput.value = task.id;
      titleInput.value = task.title;
      descriptionInput.value = task.description || '';
      priorityInput.value = task.priority || 'medium';
      dueDateInput.value = task.dueDate || '';
      labelInput.value = task.labelId || '';
    } else {
      modalTitle.textContent = 'Новая задача';
      form.reset();
      taskIdInput.value = '';
      priorityInput.value = 'medium';
      labelInput.value = '';
    }

    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    titleInput.focus();
  }

  function closeTaskModal() {
    if (modal.hidden) return;
    modal.hidden = true;
    if (labelsModal.hidden) document.body.style.overflow = '';
    clearTaskErrors();
    form.reset();
    taskIdInput.value = '';
    if (lastFocus) lastFocus.focus();
  }

  function openLabelsModal() {
    lastLabelsFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    labelsModal.hidden = false;
    document.body.style.overflow = 'hidden';
    labelNameInput.focus();
  }

  function closeLabelsModal() {
    if (labelsModal.hidden) return;
    labelsModal.hidden = true;
    if (modal.hidden) document.body.style.overflow = '';
    resetLabelForm();
    if (lastLabelsFocus) lastLabelsFocus.focus();
  }

  function resetLabelForm() {
    labelIdInput.value = '';
    labelNameInput.value = '';
    labelFormError.textContent = '';
    labelNameInput.removeAttribute('aria-invalid');
    labelCancelEditBtn.hidden = true;
    labelSaveBtn.textContent = 'Добавить метку';
  }

  function setLabelFormError(message) {
    labelFormError.textContent = message || '';
    if (message) labelNameInput.setAttribute('aria-invalid', 'true');
    else labelNameInput.removeAttribute('aria-invalid');
  }

  function getTaskFormData() {
    return {
      id: taskIdInput.value,
      title: titleInput.value,
      description: descriptionInput.value,
      priority: priorityInput.value,
      dueDate: dueDateInput.value,
      labelId: labelInput.value,
    };
  }

  function getFilters() {
    return { ...currentFilters };
  }

  function setFilters(filters) {
    currentFilters = { ...currentFilters, ...filters };
    searchInput.value = currentFilters.query || '';
    filterPriority.value = currentFilters.priority || '';
    filterLabel.value = currentFilters.labelId || '';
    filterOverdue.checked = Boolean(currentFilters.overdueOnly);
    filterToday.checked = Boolean(currentFilters.dueTodayOnly);
  }

  function emitFiltersChange() {
    currentFilters = {
      query: searchInput.value,
      priority: filterPriority.value,
      labelId: filterLabel.value,
      overdueOnly: filterOverdue.checked,
      dueTodayOnly: filterToday.checked,
    };
    handlers.onFiltersChange(getFilters());
  }

  function setActiveTab(status) {
    activeTab = STATUSES.includes(status) ? status : 'todo';
    for (const tab of boardTabs) {
      const isActive = tab.dataset.tab === activeTab;
      tab.classList.toggle('is-active', isActive);
      tab.setAttribute('aria-selected', String(isActive));
      tab.tabIndex = isActive ? 0 : -1;
    }
    for (const statusKey of STATUSES) {
      columnCards[statusKey].classList.toggle('is-hidden-mobile', statusKey !== activeTab);
    }
  }

  function renderSummary(state, today) {
    const summary = getSummary(state.tasks, today);
    summaryEls.total.textContent = String(summary.total);
    summaryEls.inProgress.textContent = String(summary.inProgress);
    summaryEls.completedLast7Days.textContent = String(summary.completedLast7Days);
    summaryEls.overdue.textContent = String(summary.overdue);
  }

  function createTaskCard(task, labelsById, today) {
    const card = document.createElement('article');
    card.className = 'task-card';
    card.draggable = true;
    card.dataset.taskId = task.id;
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', `Редактировать задачу: ${task.title}`);

    card.addEventListener('click', (event) => {
      if (event.target.closest('button')) return;
      handlers.onEdit(task.id);
    });
    card.addEventListener('keydown', (event) => {
      if ((event.key === 'Enter' || event.key === ' ') && !event.target.closest('button')) {
        event.preventDefault();
        handlers.onEdit(task.id);
      }
    });
    card.addEventListener('dragstart', (event) => {
      card.classList.add('is-dragging');
      event.dataTransfer?.setData('text/plain', task.id);
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
    });
    card.addEventListener('dragend', () => card.classList.remove('is-dragging'));

    const priorityStrip = document.createElement('span');
    priorityStrip.className = `task-card__priority task-card__priority--${task.priority}`;
    priorityStrip.setAttribute('aria-hidden', 'true');
    priorityStrip.title = PRIORITY_LABELS[task.priority] || '';
    card.append(priorityStrip);

    const topActions = document.createElement('div');
    topActions.className = 'task-card__top-actions';
    topActions.append(
      createIconButton('✎', `Редактировать: ${task.title}`, 'task-card__icon-btn', () => handlers.onEdit(task.id)),
      createIconButton('🗑', `Удалить: ${task.title}`, 'task-card__icon-btn task-card__icon-btn--danger', () => handlers.onDelete(task.id)),
    );
    card.append(topActions);

    const title = document.createElement('h3');
    title.className = 'task-card__title';
    title.textContent = task.title;
    card.append(title);

    const meta = document.createElement('div');
    meta.className = 'task-card__meta';
    const priorityText = document.createElement('span');
    priorityText.textContent = PRIORITY_LABELS[task.priority] || task.priority;
    meta.append(priorityText);

    if (task.dueDate) {
      const due = document.createElement('span');
      due.textContent = `Срок: ${formatDate(task.dueDate)}`;
      meta.append(due);
    }
    const label = labelsById.get(task.labelId);
    if (label) {
      const labelEl = document.createElement('span');
      labelEl.textContent = label.name;
      meta.append(labelEl);
    }
    card.append(meta);

    if (isOverdue(task, today)) {
      const overdue = document.createElement('span');
      overdue.className = 'task-card__overdue';
      const dot = document.createElement('span');
      dot.className = 'task-card__overdue-dot';
      dot.setAttribute('aria-hidden', 'true');
      const text = document.createElement('span');
      text.textContent = 'Просрочено';
      overdue.append(dot, text);
      card.append(overdue);
    }

    const actions = document.createElement('div');
    actions.className = 'task-card__actions';
    const statusIndex = STATUSES.indexOf(task.status);
    const leftBtn = createIconButton('←', `Переместить влево: ${task.title}`, 'task-card__icon-btn', () => {
      if (statusIndex > 0) handlers.onMove(task.id, STATUSES[statusIndex - 1]);
    });
    leftBtn.disabled = statusIndex <= 0;
    const rightBtn = createIconButton('→', `Переместить вправо: ${task.title}`, 'task-card__icon-btn', () => {
      if (statusIndex < STATUSES.length - 1) handlers.onMove(task.id, STATUSES[statusIndex + 1]);
    });
    rightBtn.disabled = statusIndex >= STATUSES.length - 1;
    actions.append(leftBtn, rightBtn);
    card.append(actions);

    return card;
  }

  function renderLabelsModal(labels) {
    labelsList.replaceChildren();
    if (labels.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-column';
      empty.textContent = 'Меток пока нет';
      labelsList.append(empty);
      return;
    }

    for (const label of labels) {
      const item = document.createElement('div');
      item.className = 'label-item';

      const name = document.createElement('span');
      name.className = 'label-item__name';
      name.textContent = label.name;
      item.append(name);

      const actions = document.createElement('div');
      actions.className = 'label-item__actions';
      actions.append(
        createIconButton('✎', `Переименовать метку: ${label.name}`, 'task-card__icon-btn', () => {
          labelIdInput.value = label.id;
          labelNameInput.value = label.name;
          labelSaveBtn.textContent = 'Сохранить метку';
          labelCancelEditBtn.hidden = false;
          setLabelFormError('');
          labelNameInput.focus();
        }),
        createIconButton('🗑', `Удалить метку: ${label.name}`, 'task-card__icon-btn task-card__icon-btn--danger', () => handlers.onLabelDelete(label.id)),
      );
      item.append(actions);
      labelsList.append(item);
    }
  }

  function renderBoard(state, filters) {
    currentFilters = { ...currentFilters, ...filters };
    searchInput.value = currentFilters.query || '';
    filterPriority.value = currentFilters.priority || '';
    filterOverdue.checked = Boolean(currentFilters.overdueOnly);
    filterToday.checked = Boolean(currentFilters.dueTodayOnly);

    const today = getToday();
    renderSummary(state, today);
    syncLabelFilters(state.labels);
    renderLabelsModal(state.labels);

    const labelsById = new Map(state.labels.map((l) => [l.id, l]));
    const filtered = filterTasks(state.tasks, currentFilters, today);
    const active = hasActiveFilters(filters);
    const byStatus = { todo: [], doing: [], done: [] };
    for (const task of filtered) {
      if (byStatus[task.status]) byStatus[task.status].push(task);
    }

    for (const status of STATUSES) {
      const column = columnEls[status];
      const tasks = byStatus[status];
      countEls[status].textContent = String(tasks.length);
      column.replaceChildren();
      if (tasks.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'empty-column';
        empty.textContent = active ? 'Задач не найдено' : 'Нет задач';
        column.append(empty);
        continue;
      }
      for (const task of tasks) {
        column.append(createTaskCard(task, labelsById, today));
      }
    }

    setActiveTab(activeTab);
  }

  function bindEvents() {
    const openCreate = () => handlers.onCreateRequest();
    newTaskBtn.addEventListener('click', openCreate);
    mobileNewTaskBtn.addEventListener('click', openCreate);

    modalCloseBtn.addEventListener('click', closeTaskModal);
    modalCancelBtn.addEventListener('click', closeTaskModal);
    labelsCloseBtn.addEventListener('click', closeLabelsModal);

    modal.addEventListener('click', (event) => {
      const target = event.target;
      if (target instanceof HTMLElement && target.dataset.close === 'task-modal') closeTaskModal();
    });
    labelsModal.addEventListener('click', (event) => {
      const target = event.target;
      if (target instanceof HTMLElement && target.dataset.close === 'labels-modal') closeLabelsModal();
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (!labelsModal.hidden) {
        event.preventDefault();
        closeLabelsModal();
        return;
      }
      if (!modal.hidden) {
        event.preventDefault();
        closeTaskModal();
      }
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      handlers.onTaskSubmit(getTaskFormData());
    });

    searchInput.addEventListener('input', emitFiltersChange);
    filterPriority.addEventListener('change', emitFiltersChange);
    filterLabel.addEventListener('change', emitFiltersChange);
    filterOverdue.addEventListener('change', emitFiltersChange);
    filterToday.addEventListener('change', emitFiltersChange);
    resetFiltersBtn.addEventListener('click', () => handlers.onResetFilters());

    labelsBtn.addEventListener('click', () => openLabelsModal());
    seedBtn.addEventListener('click', () => handlers.onSeed());
    exportBtn.addEventListener('click', () => handlers.onExport());
    importBtn.addEventListener('click', () => importInput.click());
    importInput.addEventListener('change', () => {
      const file = importInput.files?.[0];
      if (file) handlers.onImport(file);
      importInput.value = '';
    });
    deleteAllBtn.addEventListener('click', () => handlers.onDeleteAll());

    themeSelect.addEventListener('change', () => handlers.onThemeChange(themeSelect.value));

    labelForm.addEventListener('submit', (event) => {
      event.preventDefault();
      setLabelFormError('');
      handlers.onLabelSubmit({ id: labelIdInput.value, name: labelNameInput.value });
    });
    labelCancelEditBtn.addEventListener('click', () => resetLabelForm());

    for (const tab of boardTabs) {
      tab.addEventListener('click', () => {
        setActiveTab(tab.dataset.tab || 'todo');
      });
    }

    for (const status of STATUSES) {
      const column = columnEls[status];
      column.addEventListener('dragover', (event) => {
        event.preventDefault();
        column.classList.add('is-drag-over');
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      });
      column.addEventListener('dragleave', (event) => {
        if (event.currentTarget.contains(event.relatedTarget)) return;
        column.classList.remove('is-drag-over');
      });
      column.addEventListener('drop', (event) => {
        event.preventDefault();
        column.classList.remove('is-drag-over');
        const taskId = event.dataTransfer?.getData('text/plain');
        if (taskId) handlers.onMove(taskId, status);
      });
    }
  }

  bindEvents();

  return {
    render: renderBoard,
    openTaskModal,
    closeTaskModal,
    showTaskErrors,
    showStatus,
    openLabelsModal,
    closeLabelsModal,
    setLabelFormError,
    resetLabelForm,
    getFilters,
    setFilters,
    setTheme(value) {
      themeSelect.value = value;
    },
  };
}
