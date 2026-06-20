/* =============================================================
   LIFE DASHBOARD — script.js
   Stack: Vanilla JS, no frameworks, no build tools.
   All state is persisted to localStorage. Works on file:// protocol.
   ============================================================= */

'use strict';

/* =============================================================
   STORAGE MODULE
   Thin synchronous wrapper around localStorage.
   - get(key)        → parsed value or null (never throws)
   - set(key, value) → throws on failure (callers handle rollback)
   - remove(key)     → swallows errors
   ============================================================= */
const Storage = (function () {

  /**
   * Read and JSON-parse a value from localStorage.
   * Returns null if the key is absent or the value is corrupt.
   * @param {string} key
   * @returns {*} parsed value or null
   */
  function get(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? null : JSON.parse(raw);
    } catch {
      return null;
    }
  }

  /**
   * JSON-stringify and store a value in localStorage.
   * Propagates exceptions (QuotaExceededError, SecurityError, etc.)
   * so callers can roll back and show an error notification.
   * @param {string} key
   * @param {*} value
   */
  function set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  /**
   * Remove a key from localStorage. Errors are silently swallowed.
   * @param {string} key
   */
  function remove(key) {
    try {
      localStorage.removeItem(key);
    } catch { /* ignore */ }
  }

  return { get, set, remove };
})();

/* =============================================================
   NOTIFICATION MODULE
   Controls #global-notification — the global fixed banner.
   - show(message, options) → display banner, optionally auto-dismiss
   - hide()                 → hide banner immediately
   DOM IDs: global-notification, global-notification-text,
            global-notification-close
   ============================================================= */
const Notification = (function () {

  let _autoHideTimer = null;  // setTimeout handle for auto-dismiss

  /**
   * Show the global notification banner.
   * If already visible, replaces the message and resets the timer.
   * @param {string} message        Text to display.
   * @param {object} [options]
   * @param {number} [options.autoDismiss=5000]  ms before auto-hide; 0 = never.
   */
  function show(message, { autoDismiss = 5000 } = {}) {
    const banner = document.getElementById('global-notification');
    const textEl = document.getElementById('global-notification-text');
    if (!banner || !textEl) return;

    textEl.textContent = message;
    banner.removeAttribute('hidden');

    // Reset any existing timer and start a new one if needed
    clearTimeout(_autoHideTimer);
    _autoHideTimer = null;
    if (autoDismiss > 0) {
      _autoHideTimer = setTimeout(hide, autoDismiss);
    }
  }

  /**
   * Hide the global notification banner.
   */
  function hide() {
    const banner = document.getElementById('global-notification');
    if (banner) banner.setAttribute('hidden', '');
    clearTimeout(_autoHideTimer);
    _autoHideTimer = null;
  }

  /**
   * Bind the close button.
   * Called once during App.init().
   */
  function init() {
    const closeBtn = document.getElementById('global-notification-close');
    if (closeBtn) closeBtn.addEventListener('click', hide);
  }

  return { init, show, hide };
})();

/* =============================================================
   THEME MODULE
   Manages light ↔ dark theme switching.
   - Reads/writes 'dashboard_theme' in localStorage.
   - Sets data-theme attribute on <html> to drive CSS custom props.
   - Note: the inline <head> script already set data-theme before
     first paint; Theme.init() syncs JS state with that value.
   DOM IDs: theme-toggle
   ============================================================= */
const Theme = (function () {

  const STORAGE_KEY = 'dashboard_theme';
  let _currentTheme = 'light';   // 'light' | 'dark'

  /**
   * Apply `theme` to the DOM and update the toggle button label.
   * @param {'light'|'dark'} theme
   */
  function _applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.setAttribute(
        'aria-label',
        theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'
      );
    }
  }

  /**
   * Initialise theme from storage and bind the toggle button.
   * Called first in App.init() after Notification.init().
   */
  function init() {
    const stored = Storage.get(STORAGE_KEY);
    _currentTheme = (stored === 'dark') ? 'dark' : 'light';
    _applyTheme(_currentTheme);

    const btn = document.getElementById('theme-toggle');
    if (btn) btn.addEventListener('click', toggle);
  }

  /**
   * Flip the current theme, persist it, and update the DOM.
   * On storage failure, keeps the new theme for this session only
   * and shows a notification.
   */
  function toggle() {
    _currentTheme = (_currentTheme === 'light') ? 'dark' : 'light';
    _applyTheme(_currentTheme);

    try {
      Storage.set(STORAGE_KEY, _currentTheme);
    } catch {
      Notification.show(
        'Theme preference could not be saved. Changes apply for this session only.',
        { autoDismiss: 5000 }
      );
    }
  }

  return { init, toggle };
})();

/* =============================================================
   GREETING MODULE
   Live clock, date, time-of-day greeting, custom user name.
   localStorage key: 'dashboard_username'
   DOM IDs: greeting-time, greeting-date, greeting-prefix,
            greeting-name, name-form, name-input
   ============================================================= */
const Greeting = (function () {

  const STORAGE_KEY = 'dashboard_username';
  const DAY_NAMES   = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const MONTH_NAMES = ['January','February','March','April','May','June',
                       'July','August','September','October','November','December'];

  let _userName   = 'there';
  let _intervalId = null;

  /** Zero-pad a number to 2 digits. */
  function _pad(n) { return String(n).padStart(2, '0'); }

  /** Format a Date as HH:MM:SS (24-hour). */
  function formatTime(date) {
    return _pad(date.getHours()) + ':' + _pad(date.getMinutes()) + ':' + _pad(date.getSeconds());
  }

  /** Format a Date as "DayName, DD Month YYYY". */
  function formatDate(date) {
    return DAY_NAMES[date.getDay()] + ', ' +
           _pad(date.getDate()) + ' ' +
           MONTH_NAMES[date.getMonth()] + ' ' +
           date.getFullYear();
  }

  /** Return greeting prefix based on hour [0-23]. */
  function getGreetingPrefix(hour) {
    if (hour >= 5 && hour <= 11) return 'Good Morning';
    if (hour >= 12 && hour <= 17) return 'Good Afternoon';
    return 'Good Evening';
  }

  /** Update clock, date, and greeting prefix every tick. */
  function _tick() {
    const now = new Date();
    const timeEl   = document.getElementById('greeting-time');
    const dateEl   = document.getElementById('greeting-date');
    const prefixEl = document.getElementById('greeting-prefix');
    if (timeEl)   timeEl.textContent   = formatTime(now);
    if (dateEl)   dateEl.textContent   = formatDate(now);
    if (prefixEl) prefixEl.textContent = getGreetingPrefix(now.getHours());
  }

  /** Persist and display a new user name. */
  function setName(rawInput) {
    const trimmed = rawInput.trim().slice(0, 50);
    if (!trimmed) return;                        // blank — keep previous
    _userName = trimmed;
    try { Storage.set(STORAGE_KEY, _userName); } catch {
      Notification.show('Name could not be saved.', { autoDismiss: 4000 });
    }
    const nameEl = document.getElementById('greeting-name');
    if (nameEl) nameEl.textContent = _userName;
  }

  function init() {
    const stored = Storage.get(STORAGE_KEY);
    if (stored && stored.trim()) _userName = stored.trim().slice(0, 50);

    const nameEl = document.getElementById('greeting-name');
    if (nameEl) nameEl.textContent = _userName;

    // Render immediately, then every second
    _tick();
    _intervalId = setInterval(_tick, 1000);

    // Name form
    const form  = document.getElementById('name-form');
    const input = document.getElementById('name-input');
    if (form && input) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        setName(input.value);
        input.value = '';
      });
    }
  }

  return { init, setName, formatTime, formatDate, getGreetingPrefix };
})();

/* =============================================================
   TIMER MODULE
   Pomodoro countdown timer with custom duration.
   localStorage key: 'dashboard_timer_duration'
   DOM IDs: timer-display, timer-start, timer-stop, timer-reset,
            duration-form, duration-input, duration-error,
            timer-notification, timer-notification-close
   ============================================================= */
const Timer = (function () {

  const STORAGE_KEY    = 'dashboard_timer_duration';
  const DEFAULT_MINS   = 25;
  const MIN_DURATION   = 1;
  const MAX_DURATION   = 180;

  let _durationMinutes  = DEFAULT_MINS;
  let _remainingSeconds = DEFAULT_MINS * 60;
  let _isRunning        = false;
  let _intervalId       = null;

  /** Zero-pad helper */
  function _pad(n) { return String(n).padStart(2, '0'); }

  /** Format total seconds as MM:SS */
  function formatMMSS(totalSeconds) {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return _pad(m) + ':' + _pad(s);
  }

  function _updateDisplay() {
    const el = document.getElementById('timer-display');
    if (el) el.textContent = formatMMSS(_remainingSeconds);
  }

  function _updateControls() {
    const startBtn = document.getElementById('timer-start');
    const stopBtn  = document.getElementById('timer-stop');
    if (startBtn) startBtn.disabled = _isRunning;
    if (stopBtn)  stopBtn.disabled  = !_isRunning;
  }

  function _render() { _updateDisplay(); _updateControls(); }

  function _showDurationError(msg) {
    const el = document.getElementById('duration-error');
    if (!el) return;
    el.textContent = msg;
    el.removeAttribute('hidden');
  }

  function _clearDurationError() {
    const el = document.getElementById('duration-error');
    if (el) { el.textContent = ''; el.setAttribute('hidden', ''); }
  }

  function _onSessionComplete() {
    clearInterval(_intervalId);
    _isRunning = false;
    _remainingSeconds = 0;
    _render();
    // Show in-widget notification
    const notif = document.getElementById('timer-notification');
    if (notif) notif.removeAttribute('hidden');
  }

  function _tick() {
    _remainingSeconds -= 1;
    if (_remainingSeconds <= 0) { _onSessionComplete(); return; }
    _updateDisplay();
  }

  function start() {
    if (_isRunning) return;
    _isRunning  = true;
    _intervalId = setInterval(_tick, 1000);
    _updateControls();
  }

  function stop() {
    if (!_isRunning) return;
    clearInterval(_intervalId);
    _isRunning = false;
    _updateControls();
  }

  function reset() {
    clearInterval(_intervalId);
    _isRunning        = false;
    _remainingSeconds = _durationMinutes * 60;
    _render();
    const notif = document.getElementById('timer-notification');
    if (notif) notif.setAttribute('hidden', '');
  }

  function setDuration(rawInput) {
    if (_isRunning) {
      _showDurationError('Cannot change duration while timer is running. Stop it first.');
      return;
    }
    const parsed = parseInt(rawInput, 10);
    if (!Number.isInteger(parsed) || parsed < MIN_DURATION || parsed > MAX_DURATION) {
      _showDurationError('Please enter a whole number between 1 and 180.');
      return;
    }
    _clearDurationError();
    _durationMinutes  = parsed;
    _remainingSeconds = _durationMinutes * 60;
    try { Storage.set(STORAGE_KEY, _durationMinutes); } catch {
      Notification.show('Timer duration could not be saved.', { autoDismiss: 4000 });
    }
    _render();
  }

  function init() {
    const stored = Storage.get(STORAGE_KEY);
    if (typeof stored === 'number' && stored >= MIN_DURATION && stored <= MAX_DURATION) {
      _durationMinutes = stored;
    }
    _remainingSeconds = _durationMinutes * 60;
    _render();

    document.getElementById('timer-start')
      ?.addEventListener('click', start);
    document.getElementById('timer-stop')
      ?.addEventListener('click', stop);
    document.getElementById('timer-reset')
      ?.addEventListener('click', reset);

    const durationForm = document.getElementById('duration-form');
    const durationInput = document.getElementById('duration-input');
    if (durationForm && durationInput) {
      durationForm.addEventListener('submit', function (e) {
        e.preventDefault();
        setDuration(durationInput.value);
      });
    }

    document.getElementById('timer-notification-close')
      ?.addEventListener('click', function () {
        document.getElementById('timer-notification')?.setAttribute('hidden', '');
      });
  }

  return { init, start, stop, reset, setDuration, formatMMSS };
})();

/* =============================================================
   TODO MODULE
   Full task CRUD: add (with duplicate check), edit, toggle
   completion, delete, sort by status or alphabetically.
   localStorage key: 'dashboard_tasks'
   Task shape: { id, label, status: 'pending'|'done' }
   DOM IDs: todo-form, todo-input, todo-error, todo-sort-select,
            todo-list
   ============================================================= */
const Todo = (function () {

  const STORAGE_KEY = 'dashboard_tasks';

  let _tasks     = [];           // source of truth (in-memory)
  let _sortMode  = 'status';     // 'status' | 'alpha'
  let _editingId = null;         // task id currently being edited

  /** Generate a unique ID. */
  function _generateId() {
    return (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  /** Persist the current task array. Throws on failure. */
  function _save() { Storage.set(STORAGE_KEY, _tasks); }

  /** Show / hide the inline todo error. */
  function _showError(msg) {
    const el = document.getElementById('todo-error');
    if (!el) return;
    el.textContent = msg;
    el.removeAttribute('hidden');
  }
  function _clearError() {
    const el = document.getElementById('todo-error');
    if (el) { el.textContent = ''; el.setAttribute('hidden', ''); }
  }

  /** Sort a copy of tasks without mutating the array or storage. */
  function _sortTasks(tasks, mode) {
    const copy = tasks.slice();
    if (mode === 'alpha') {
      copy.sort((a, b) => a.label.toLowerCase().localeCompare(b.label.toLowerCase()));
    } else {
      // status: pending first; secondary sort alphabetical
      copy.sort((a, b) => {
        if (a.status !== b.status) return a.status === 'pending' ? -1 : 1;
        return a.label.toLowerCase().localeCompare(b.label.toLowerCase());
      });
    }
    return copy;
  }

  /** Build and inject the task list DOM. */
  function _render() {
    const listEl = document.getElementById('todo-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    const sorted = _sortTasks(_tasks, _sortMode);

    if (sorted.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty-state';
      li.textContent = 'No tasks yet. Add one above!';
      listEl.appendChild(li);
      return;
    }

    sorted.forEach(function (task) {
      const li = document.createElement('li');
      li.dataset.id = task.id;

      if (task.id === _editingId) {
        // ---- EDIT MODE ----
        const editInput = document.createElement('input');
        editInput.type      = 'text';
        editInput.className = 'input';
        editInput.value     = task.label;
        editInput.setAttribute('aria-label', 'Edit task');
        editInput.setAttribute('maxlength', '200');

        const saveBtn = document.createElement('button');
        saveBtn.className = 'btn btn--primary';
        saveBtn.textContent = 'Save';
        saveBtn.setAttribute('aria-label', 'Confirm edit');

        const cancelBtn = document.createElement('button');
        cancelBtn.className = 'btn btn--ghost';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.setAttribute('aria-label', 'Cancel edit');

        saveBtn.addEventListener('click', function () {
          confirmEdit(task.id, editInput.value);
        });
        cancelBtn.addEventListener('click', function () {
          cancelEdit();
        });
        editInput.addEventListener('keydown', function (e) {
          if (e.key === 'Enter')  { e.preventDefault(); confirmEdit(task.id, editInput.value); }
          if (e.key === 'Escape') { cancelEdit(); }
        });

        li.appendChild(editInput);
        li.appendChild(saveBtn);
        li.appendChild(cancelBtn);

        // Focus the input after render
        requestAnimationFrame(function () { editInput.focus(); });

      } else {
        // ---- DISPLAY MODE ----
        const checkbox = document.createElement('input');
        checkbox.type    = 'checkbox';
        checkbox.checked = task.status === 'done';
        checkbox.setAttribute('aria-label', 'Mark "' + task.label + '" as done');
        checkbox.addEventListener('change', function () {
          toggleComplete(task.id);
        });

        const label = document.createElement('span');
        label.className = 'todo-label' + (task.status === 'done' ? ' done' : '');
        label.textContent = task.label;

        const editBtn = document.createElement('button');
        editBtn.className = 'btn btn--ghost btn--edit';
        editBtn.textContent = 'Edit';
        editBtn.setAttribute('aria-label', 'Edit "' + task.label + '"');
        editBtn.addEventListener('click', function () { startEdit(task.id); });

        const delBtn = document.createElement('button');
        delBtn.className = 'btn btn--ghost';
        delBtn.textContent = '✕';
        delBtn.setAttribute('aria-label', 'Delete "' + task.label + '"');
        delBtn.addEventListener('click', function () { deleteTask(task.id); });

        li.appendChild(checkbox);
        li.appendChild(label);
        li.appendChild(editBtn);
        li.appendChild(delBtn);
      }

      listEl.appendChild(li);
    });
  }

  /* ---------- PUBLIC API ---------- */

  function addTask(rawLabel) {
    const label = rawLabel.trim();
    if (!label) { _showError('Task cannot be empty.'); return; }

    // Duplicate check (case-insensitive, any status)
    const isDuplicate = _tasks.some(
      t => t.label.toLowerCase() === label.toLowerCase()
    );
    if (isDuplicate) {
      _showError('A task with this name already exists.');
      return;
    }

    const newTask = { id: _generateId(), label: label, status: 'pending' };
    try {
      Storage.set(STORAGE_KEY, _tasks.concat([newTask]));
    } catch {
      Notification.show('Task could not be saved. Storage may be full.', { autoDismiss: 5000 });
      return;
    }
    _tasks.push(newTask);
    _clearError();
    const input = document.getElementById('todo-input');
    if (input) input.value = '';
    _render();
  }

  function deleteTask(id) {
    const snapshot = _tasks.slice();
    _tasks = _tasks.filter(t => t.id !== id);
    try { _save(); } catch {
      _tasks = snapshot;
      Notification.show('Could not delete task. Please try again.', { autoDismiss: 5000 });
      _render();
      return;
    }
    _render();
  }

  function toggleComplete(id) {
    const task = _tasks.find(t => t.id === id);
    if (!task) return;
    const prevStatus = task.status;
    task.status = (task.status === 'pending') ? 'done' : 'pending';
    try { _save(); } catch {
      task.status = prevStatus;
      Notification.show('Could not update task status.', { autoDismiss: 5000 });
      _render();
      return;
    }
    _render();
  }

  function startEdit(id) {
    // Cancel any other in-progress edit first
    if (_editingId !== null && _editingId !== id) {
      _editingId = null;
    }
    _editingId = id;
    _render();
  }

  function confirmEdit(id, rawLabel) {
    const label = rawLabel.trim();
    if (!label) { cancelEdit(); return; }

    // Duplicate check (exclude self)
    const isDuplicate = _tasks.some(
      t => t.id !== id && t.label.toLowerCase() === label.toLowerCase()
    );
    if (isDuplicate) {
      _showError('A task with this name already exists.');
      cancelEdit();
      return;
    }

    const task = _tasks.find(t => t.id === id);
    if (!task) { cancelEdit(); return; }

    const originalLabel = task.label;
    task.label = label;
    try { _save(); } catch {
      task.label = originalLabel;
      Notification.show('Could not save edit.', { autoDismiss: 5000 });
    }
    _editingId = null;
    _render();
  }

  function cancelEdit() {
    _editingId = null;
    _render();
  }

  function init() {
    const stored = Storage.get(STORAGE_KEY);
    if (Array.isArray(stored)) {
      _tasks = stored;
    } else if (stored !== null) {
      Notification.show('Could not load tasks from storage.', { autoDismiss: 5000 });
      _tasks = [];
    }
    _sortMode = 'status';
    _render();

    // Add task form
    const form  = document.getElementById('todo-form');
    const input = document.getElementById('todo-input');
    if (form && input) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        addTask(input.value);
      });
    }

    // Sort select
    const sortSelect = document.getElementById('todo-sort-select');
    if (sortSelect) {
      sortSelect.addEventListener('change', function () {
        _sortMode = sortSelect.value;
        _render();
      });
    }
  }

  return { init, addTask, deleteTask, toggleComplete, startEdit, confirmEdit, cancelEdit };
})();

/* =============================================================
   LINKS MODULE
   Quick-link CRUD: add (validate URL), delete, open in new tab.
   Max 20 links. localStorage key: 'dashboard_links'
   Link shape: { id, label, url }
   DOM IDs: links-form, link-label-input, link-url-input,
            links-error, links-list
   ============================================================= */
const Links = (function () {

  const STORAGE_KEY = 'dashboard_links';
  const MAX_LINKS   = 20;

  let _links = [];

  function _generateId() {
    return (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  function _save() { Storage.set(STORAGE_KEY, _links); }

  function _showError(msg) {
    const el = document.getElementById('links-error');
    if (!el) return;
    el.textContent = msg;
    el.removeAttribute('hidden');
  }
  function _clearError() {
    const el = document.getElementById('links-error');
    if (el) { el.textContent = ''; el.setAttribute('hidden', ''); }
  }

  function _render() {
    const container = document.getElementById('links-list');
    if (!container) return;
    container.innerHTML = '';

    if (_links.length === 0) {
      const msg = document.createElement('p');
      msg.className   = 'empty-state';
      msg.textContent = 'No quick links yet. Add one above!';
      container.appendChild(msg);
      return;
    }

    _links.forEach(function (link) {
      const card = document.createElement('div');
      card.className  = 'link-card';
      card.dataset.id = link.id;

      const anchor = document.createElement('a');
      anchor.href             = link.url;
      anchor.target           = '_blank';
      anchor.rel              = 'noopener noreferrer';
      anchor.className        = 'btn btn--link';
      anchor.textContent      = link.label;
      anchor.title            = link.url;

      const delBtn = document.createElement('button');
      delBtn.type      = 'button';
      delBtn.className = 'btn btn--icon';
      delBtn.textContent = '✕';
      delBtn.setAttribute('aria-label', 'Delete "' + link.label + '"');
      delBtn.addEventListener('click', function () { deleteLink(link.id); });

      card.appendChild(anchor);
      card.appendChild(delBtn);
      container.appendChild(card);
    });
  }

  function addLink(rawLabel, rawUrl) {
    const label = rawLabel.trim();
    const url   = rawUrl.trim();

    if (!label || !url) {
      _showError('Both a label and a URL are required.');
      return;
    }
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      _showError('URL must start with http:// or https://');
      return;
    }
    if (_links.length >= MAX_LINKS) {
      _showError('Maximum of ' + MAX_LINKS + ' quick links reached.');
      return;
    }

    const newLink = { id: _generateId(), label: label, url: url };
    try {
      Storage.set(STORAGE_KEY, _links.concat([newLink]));
    } catch {
      Notification.show('Link could not be saved. Storage may be full.', { autoDismiss: 5000 });
      return;
    }
    _links.push(newLink);
    _clearError();

    const labelInput = document.getElementById('link-label-input');
    const urlInput   = document.getElementById('link-url-input');
    if (labelInput) labelInput.value = '';
    if (urlInput)   urlInput.value   = '';

    _render();
  }

  function deleteLink(id) {
    const snapshot = _links.slice();
    _links = _links.filter(l => l.id !== id);
    try { _save(); } catch {
      _links = snapshot;
      Notification.show('Could not delete link. Please try again.', { autoDismiss: 5000 });
      _render();
      return;
    }
    _render();
  }

  function init() {
    const stored = Storage.get(STORAGE_KEY);
    if (Array.isArray(stored)) {
      _links = stored;
    } else if (stored !== null) {
      Notification.show('Could not load quick links from storage.', { autoDismiss: 5000 });
      _links = [];
    }
    _render();

    const form       = document.getElementById('links-form');
    const labelInput = document.getElementById('link-label-input');
    const urlInput   = document.getElementById('link-url-input');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        addLink(labelInput ? labelInput.value : '',
                urlInput   ? urlInput.value   : '');
      });
    }
  }

  return { init, addLink, deleteLink };
})();

/* =============================================================
   APP BOOT
   Initialises all modules in dependency order:
   Notification → Theme → Greeting → Timer → Todo → Links
   ============================================================= */
(function App() {
  Notification.init();   // bind global banner close button
  Theme.init();          // sync data-theme & bind toggle
  Greeting.init();       // start clock, load name
  Timer.init();          // load duration, bind controls
  Todo.init();           // load tasks, bind form
  Links.init();          // load links, bind form
})();
