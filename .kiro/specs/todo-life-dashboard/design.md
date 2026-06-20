# Design Document — Life Dashboard

## Overview

The Life Dashboard is a zero-dependency, single-page application delivered as three static files:
`index.html`, `css/style.css`, and `js/script.js`. It runs entirely in the browser — on both `http://`
and `file://` origins — with all state persisted to `localStorage`. There is no build step, no module
bundler, and no server.

`script.js` is organized as a collection of tightly scoped IIFE-style modules (plain objects or
immediately-invoked constructors) that expose a minimal public API. Modules communicate only through
direct calls; there is no event bus. The DOM structure is fixed by `index.html` — JavaScript never
creates or destroys widget container elements, only their inner content.

### Module Responsibility Map

| Module | Responsibility |
|---|---|
| `Storage` | Thin wrapper around `localStorage` — read, write, with try/catch |
| `Notification` | Global banner show/hide/auto-dismiss |
| `Theme` | Toggle `data-theme` on `<html>`, persist, update button label |
| `Greeting` | Clock, date, prefix, user name form |
| `Timer` | Countdown, controls, duration form, in-widget notification |
| `Todo` | Task CRUD, sort, inline edit, persistence |
| `Links` | Quick-link CRUD, persistence |
| `App` | Boot function — calls each module's `init()` in order |


---

## Architecture

```
index.html
├── <head>
│     └── Inline script — reads dashboard_theme from localStorage before paint
├── <body>
│     ├── <header> — theme toggle button
│     ├── #global-notification — global banner (hidden by default)
│     ├── <main class="dashboard"> — CSS Grid host
│     │     ├── #greeting-widget
│     │     ├── #timer-widget
│     │     ├── #todo-widget
│     │     └── #links-widget
│     └── <script src="js/script.js">
│           └── App.init() — bootstraps all modules
```

### Data Flow

```
User action
    │
    ▼
DOM event handler (in module)
    │
    ├─► Validate input
    │       └─► Show inline error (if invalid) → stop
    │
    ├─► Mutate in-memory state
    │
    ├─► Storage.set(key, value)
    │       └─► On error: Notification.show(errorMsg), rollback state → stop
    │
    └─► Re-render affected DOM subtree
```


---

## Data Models

All data is stored as JSON strings in `localStorage`. The table below lists every key and its shape.

| Key | Type | Shape | Default |
|---|---|---|---|
| `dashboard_theme` | `string` | `"light"` \| `"dark"` | `"light"` |
| `dashboard_username` | `string` | Any trimmed string ≤ 50 chars | _(absent)_ |
| `dashboard_timer_duration` | `number` | Integer 1–180 (minutes) | `25` |
| `dashboard_tasks` | `Task[]` | See below | `[]` |
| `dashboard_links` | `Link[]` | See below | `[]` |

### Task

```json
{
  "id": "string",       // crypto.randomUUID() or Date.now().toString()
  "label": "string",    // trimmed, max 200 chars
  "status": "pending" | "done"
}
```

### Link

```json
{
  "id": "string",       // crypto.randomUUID() or Date.now().toString()
  "label": "string",    // trimmed, max 60 chars
  "url": "string"       // must start with http:// or https://
}
```

### Notes

- IDs are generated once at creation and never mutated; they serve as stable keys for DOM and array lookups.
- `dashboard_tasks` and `dashboard_links` are always written as full arrays (no partial patch).
- Reading a key that does not exist returns `null`; modules interpret `null` as the default value.


---

## Components and Interfaces

### Storage Module

A thin synchronous wrapper. Never called directly from HTML.

**Public API**

```js
Storage.get(key)             // returns parsed value or null; swallows errors
Storage.set(key, value)      // JSON.stringify + setItem; throws on failure
Storage.remove(key)          // removeItem; swallows errors
```

**Implementation notes**

- `get` wraps in `try/catch`; returns `null` on any error.
- `set` lets the exception propagate so callers can roll back.
- No in-memory cache — always reads from `localStorage` directly.

---

### Notification Module

Controls the single `#global-notification` banner.

**DOM IDs used**

| ID | Role |
|---|---|
| `global-notification` | Container `<div>` (toggled via `hidden`) |
| `global-notification-text` | `<span>` for message content |
| `global-notification-close` | Dismiss button |

**State variables**

```js
let _autoHideTimer = null;   // holds setTimeout handle for auto-dismiss
```

**Public API**

```js
Notification.show(message, { autoDismiss = 5000 } = {})
// 1. Sets #global-notification-text to message
// 2. Removes `hidden` attribute from #global-notification
// 3. If autoDismiss > 0, sets _autoHideTimer to call Notification.hide() after that delay

Notification.hide()
// 1. Adds `hidden` attribute back
// 2. Clears _autoHideTimer
```

**Event bindings**

- `#global-notification-close` click → `Notification.hide()`


---

### Theme Module

**DOM IDs used**

| ID | Role |
|---|---|
| `theme-toggle` | Toggle button; `aria-label` updated on each toggle |

**State variables**

```js
let _currentTheme = 'light';   // 'light' | 'dark'
```

**Public API**

```js
Theme.init()
// 1. Reads _currentTheme from Storage key `dashboard_theme` (default: 'light')
// 2. Applies to document.documentElement via setAttribute('data-theme', _currentTheme)
//    (Note: the inline script in <head> already does this before paint;
//     Theme.init() ensures the JS state variable is in sync)
// 3. Updates #theme-toggle aria-label and visible icon state
// 4. Binds click handler

Theme.toggle()
// 1. Flips _currentTheme ('light' ↔ 'dark')
// 2. Sets document.documentElement['data-theme'] = _currentTheme
// 3. Tries Storage.set('dashboard_theme', _currentTheme)
//      On error: Notification.show(errorMsg); keeps current in-memory theme (session-only)
// 4. Updates #theme-toggle aria-label: "Switch to light mode" | "Switch to dark mode"
```

**Icon switching logic**

The `#theme-toggle` contains two SVGs: `.icon--sun` (shown when theme is dark) and `.icon--moon`
(shown when theme is light). CSS rules keyed on `[data-theme]` show/hide each icon:

```css
[data-theme="light"] .icon--sun  { display: none; }
[data-theme="dark"]  .icon--moon { display: none; }
```

No JS is needed to swap icons — the attribute change handles it automatically.

**Event bindings**

- `#theme-toggle` click → `Theme.toggle()`


---

### Greeting Module

**DOM IDs used**

| ID | Role |
|---|---|
| `greeting-time` | `<p>` updated every second with `HH:MM:SS` |
| `greeting-date` | `<p>` updated every second with `DayName, DD Month YYYY` |
| `greeting-prefix` | `<span>` inside `<h1>`, shows "Good Morning/Afternoon/Evening" |
| `greeting-name` | `<span>` inside `<h1>`, shows user name or "there" |
| `name-form` | `<form>` for name submission |
| `name-input` | Text input for name entry |

**State variables**

```js
let _userName = 'there';    // displayed name; 'there' if no name stored
let _intervalId = null;     // setInterval handle
```

**Public API**

```js
Greeting.init()
// 1. Load _userName from Storage key `dashboard_username`; fallback to 'there'
// 2. Call _tick() immediately (satisfies R1.7)
// 3. Start setInterval(_tick, 1000) and store handle in _intervalId
// 4. Render _userName to #greeting-name
// 5. Bind name-form submit handler

Greeting.setName(rawInput)
// 1. Trim rawInput
// 2. If trimmed is empty, do nothing (retain _userName unchanged)
// 3. Else: truncate to 50 chars, update _userName, persist to Storage
// 4. Render _userName to #greeting-name
```

**Private helpers**

```js
_tick()
// 1. const now = new Date()
// 2. #greeting-time.textContent = formatTime(now)
// 3. #greeting-date.textContent = formatDate(now)
// 4. #greeting-prefix.textContent = getGreetingPrefix(now.getHours())

formatTime(date) → 'HH:MM:SS'
// pad hours, minutes, seconds with leading zero

formatDate(date) → 'DayName, DD Month YYYY'
// DAY_NAMES[date.getDay()], padded date, MONTH_NAMES[date.getMonth()], full year

getGreetingPrefix(hour) → 'Good Morning' | 'Good Afternoon' | 'Good Evening'
// [5..11] → Morning, [12..17] → Afternoon, else → Evening
```

**Event bindings**

- `#name-form` submit → `Greeting.setName(#name-input.value)`; clear `#name-input` on success


---

### Timer Module

**DOM IDs used**

| ID | Role |
|---|---|
| `timer-display` | Shows remaining time in `MM:SS` |
| `timer-start` | Start button |
| `timer-stop` | Stop button |
| `timer-reset` | Reset button |
| `duration-form` | `<form>` for custom duration |
| `duration-input` | Number input (1–180) |
| `duration-error` | `<p>` for validation/active-session error messages |
| `timer-notification` | In-widget session-complete banner |
| `timer-notification-close` | Dismiss button for in-widget banner |

**State variables**

```js
let _durationMinutes = 25;   // current Pomodoro duration
let _remainingSeconds = 1500; // current countdown value (seconds)
let _isRunning = false;
let _intervalId = null;
```

**Public API**

```js
Timer.init()
// 1. Load _durationMinutes from Storage key `dashboard_timer_duration` (default 25)
// 2. _remainingSeconds = _durationMinutes * 60
// 3. _render() — update display and button states
// 4. Bind all event handlers

Timer.start()
// Guard: if _isRunning, do nothing
// 1. _isRunning = true
// 2. _intervalId = setInterval(_tick, 1000)
// 3. _updateControls()

Timer.stop()
// Guard: if !_isRunning, do nothing
// 1. clearInterval(_intervalId); _isRunning = false
// 2. _updateControls()

Timer.reset()
// 1. clearInterval(_intervalId); _isRunning = false
// 2. _remainingSeconds = _durationMinutes * 60
// 3. _render(); hide #timer-notification

Timer.setDuration(rawInput)
// 1. If _isRunning: show error in #duration-error; return
// 2. Parse rawInput as integer
// 3. If not in [1..180]: show error in #duration-error; return
// 4. _durationMinutes = parsed; try Storage.set(...)
//       On error: Notification.show(errorMsg)
// 5. _remainingSeconds = _durationMinutes * 60
// 6. _render(); clear #duration-error
```

**Private helpers**

```js
_tick()
// 1. _remainingSeconds -= 1
// 2. If _remainingSeconds <= 0: _onSessionComplete(); return
// 3. _updateDisplay()

_onSessionComplete()
// 1. clearInterval(_intervalId); _isRunning = false
// 2. _remainingSeconds = 0
// 3. _updateDisplay()
// 4. _updateControls()
// 5. Show #timer-notification (remove hidden)

_render()
// _updateDisplay() + _updateControls()

_updateDisplay()
// #timer-display.textContent = formatMMSS(_remainingSeconds)

_updateControls()
// #timer-start.disabled = _isRunning
// #timer-stop.disabled = !_isRunning

formatMMSS(totalSeconds) → 'MM:SS'
// Math.floor(totalSeconds / 60) padded, totalSeconds % 60 padded
```

**Event bindings**

- `#timer-start` click → `Timer.start()`
- `#timer-stop` click → `Timer.stop()`
- `#timer-reset` click → `Timer.reset()`
- `#duration-form` submit → `Timer.setDuration(#duration-input.value)` + prevent default
- `#timer-notification-close` click → hide `#timer-notification`


---

### Todo Module

**DOM IDs used**

| ID | Role |
|---|---|
| `todo-form` | Add-task form |
| `todo-input` | Text input for new task |
| `todo-error` | Validation/duplicate error `<p>` |
| `todo-sort-select` | Sort mode `<select>` |
| `todo-list` | `<ul>` — tasks are rendered as `<li>` elements here |

**State variables**

```js
let _tasks = [];              // Task[] — source of truth
let _sortMode = 'status';     // 'status' | 'alpha'
let _editingId = null;        // id of task currently in edit state, or null
```

**Task object shape** (in-memory, mirrors localStorage)

```js
{ id: string, label: string, status: 'pending' | 'done' }
```

**Public API**

```js
Todo.init()
// 1. Load _tasks from Storage key `dashboard_tasks`; on error: show Notification, _tasks = []
// 2. _sortMode = 'status' (always default on load per R9.4)
// 3. _render()
// 4. Bind form submit, sort-select change handlers

Todo.addTask(rawLabel)
// 1. Trim rawLabel; if empty: show error in #todo-error; return
// 2. If trimmed.length > 200: (capped by maxlength attr but guard here too)
// 3. Duplicate check (case-insensitive): if match found, show duplicate warning; return
// 4. Create task: { id: generateId(), label: trimmed, status: 'pending' }
// 5. Try Storage.set('dashboard_tasks', [..._tasks, newTask])
//       On error: Notification.show(errorMsg); return (do NOT mutate _tasks)
// 6. _tasks.push(newTask); clear #todo-input; clear #todo-error; _render()

Todo.deleteTask(id)
// 1. snapshot = [..._tasks]
// 2. _tasks = _tasks.filter(t => t.id !== id)
// 3. Try Storage.set('dashboard_tasks', _tasks)
//       On error: _tasks = snapshot; Notification.show(errorMsg); _render(); return
// 4. _render()

Todo.toggleComplete(id)
// 1. snapshot = deep copy of task
// 2. Toggle task.status ('pending' ↔ 'done')
// 3. Try Storage.set(...)
//       On error: restore snapshot status; Notification.show(errorMsg); _render(); return
// 4. _render()

Todo.startEdit(id)
// 1. If _editingId !== null and _editingId !== id: cancel current edit (restore label, no storage write)
// 2. _editingId = id
// 3. _render() — item renders as inline edit input

Todo.confirmEdit(id, rawLabel)
// 1. Trim rawLabel; if empty: cancel edit; return
// 2. Duplicate check (case-insensitive, exclude self): if match, show warning, cancel edit; return
// 3. Find task, update label
// 4. Try Storage.set(...); on error: restore original, Notification.show(errorMsg)
// 5. _editingId = null; _render()

Todo.cancelEdit()
// 1. _editingId = null
// 2. _render() — restores original label display
```

**Private helpers**

```js
_render()
// 1. sortedTasks = _sortTasks(_tasks, _sortMode)
// 2. If sortedTasks.length === 0: render empty-state <li> message; return
// 3. For each task: _renderTaskItem(task)
//    - If task.id === _editingId: render edit-mode <li>
//    - Else: render display-mode <li>

_sortTasks(tasks, mode)
// mode === 'status':
//   pending tasks first; within each group, sort alphabetically (case-insensitive)
// mode === 'alpha':
//   all tasks sorted alphabetically (case-insensitive) regardless of status

_renderTaskItem(task) → <li> element structure:
// Display mode:
//   <li data-id="{id}">
//     <input type="checkbox" checked={status==='done'} aria-label="Mark {label} as done">
//     <span class="todo-label [done]">{label}</span>
//     <button class="btn btn--ghost" aria-label="Edit {label}">Edit</button>
//     <button class="btn btn--ghost" aria-label="Delete {label}">Delete</button>
//   </li>
// Edit mode:
//   <li data-id="{id}">
//     <input type="text" class="input" value="{label}" aria-label="Edit task">
//     <button class="btn btn--primary" aria-label="Confirm edit">Save</button>
//     <button class="btn btn--ghost" aria-label="Cancel edit">Cancel</button>
//   </li>
```

**Event bindings** (delegated to `#todo-list`)

- Checkbox change → `Todo.toggleComplete(id)`
- Edit button click → `Todo.startEdit(id)`
- Delete button click → `Todo.deleteTask(id)`
- Save button click (edit mode) → `Todo.confirmEdit(id, inputValue)`
- Cancel button click (edit mode) → `Todo.cancelEdit()`
- Edit input keydown `Enter` → confirm; `Escape` → cancel
- `#todo-form` submit → `Todo.addTask(#todo-input.value)` + `preventDefault()`
- `#todo-sort-select` change → `_sortMode = event.target.value; _render()`


---

### Links Module

**DOM IDs used**

| ID | Role |
|---|---|
| `links-form` | Add-link form |
| `link-label-input` | Text input for label (max 60 chars) |
| `link-url-input` | URL input |
| `links-error` | Validation error `<p>` |
| `links-list` | Container `<div>` — link buttons rendered here |

**State variables**

```js
let _links = [];    // Link[]
```

**Link object shape**

```js
{ id: string, label: string, url: string }
```

**Public API**

```js
Links.init()
// 1. Load _links from Storage key `dashboard_links`; on error: Notification.show, _links = []
// 2. _render()
// 3. Bind form submit handler

Links.addLink(rawLabel, rawUrl)
// 1. Trim both; if either empty: show error in #links-error; return
// 2. If _links.length >= 20: show error; return
// 3. Validate URL: must start with http:// or https://; else show error; return
// 4. Create link: { id: generateId(), label: trimmedLabel, url: trimmedUrl }
// 5. Try Storage.set('dashboard_links', [..._links, newLink])
//       On error: Notification.show(errorMsg); return
// 6. _links.push(newLink); clear inputs; clear error; _render()

Links.deleteLink(id)
// 1. snapshot = [..._links]
// 2. _links = _links.filter(l => l.id !== id)
// 3. Try Storage.set('dashboard_links', _links)
//       On error: _links = snapshot; Notification.show(errorMsg); _render(); return
// 4. _render()
```

**Private helpers**

```js
_render()
// If _links.length === 0: show empty-state message in #links-list; return
// For each link: create <div class="link-card">
//   <a href="{url}" target="_blank" rel="noopener noreferrer" class="btn btn--link">
//     {label}
//   </a>
//   <button class="btn btn--icon" aria-label="Delete {label}">&#x2715;</button>
// </div>
// Append all to #links-list (replaces previous content)
```

**Event bindings**

- `#links-form` submit → `Links.addLink(#link-label-input.value, #link-url-input.value)` + `preventDefault()`
- Delegated delete button click in `#links-list` → `Links.deleteLink(id)`

**Security note**: All link `<a>` elements use `rel="noopener noreferrer"` on `target="_blank"` to
prevent tab-napping attacks.


---

### App (Boot)

```js
// Bottom of script.js — runs after all module definitions
(function App() {
  // Modules init in dependency order:
  // Notification first (others may call it), Theme next (already set by inline script),
  // then the four widgets
  Notification.init();
  Theme.init();
  Greeting.init();
  Timer.init();
  Todo.init();
  Links.init();
})();
```

---

## Theming System

Theming is driven entirely by CSS custom properties declared on `:root` (light defaults) and
overridden inside `[data-theme="dark"]`. No JavaScript writes style values — it only sets the
`data-theme` attribute.

### CSS Custom Property Set

```css
:root {
  /* Backgrounds */
  --color-bg:           #f5f5f5;   /* page background */
  --color-surface:      #ffffff;   /* widget card background */
  --color-surface-alt:  #f0f0f0;   /* input backgrounds, hover states */

  /* Text */
  --color-text:         #1a1a1a;   /* primary body text */
  --color-text-muted:   #6b7280;   /* hints, placeholders, secondary labels */

  /* Accent / brand */
  --color-accent:       #4f46e5;   /* primary buttons, focus rings */
  --color-accent-hover: #4338ca;

  /* Status */
  --color-error:        #dc2626;   /* validation errors */
  --color-success:      #16a34a;   /* success states (optional) */

  /* Borders */
  --color-border:       #d1d5db;   /* input borders, card outlines */

  /* Typography */
  --font-size-base:     16px;
  --font-size-sm:       14px;
  --font-size-heading:  18px;

  /* Spacing */
  --radius-sm:          4px;
  --radius-md:          8px;

  /* Shadow */
  --shadow-card:        0 1px 3px rgba(0,0,0,0.08);
}

[data-theme="dark"] {
  --color-bg:           #111827;
  --color-surface:      #1f2937;
  --color-surface-alt:  #374151;
  --color-text:         #f9fafb;
  --color-text-muted:   #9ca3af;
  --color-accent:       #818cf8;
  --color-accent-hover: #a5b4fc;
  --color-error:        #f87171;
  --color-border:       #374151;
  --shadow-card:        0 1px 3px rgba(0,0,0,0.4);
}
```

### Contrast Verification (WCAG 2.1 AA)

| Pair | Light ratio | Dark ratio |
|---|---|---|
| `--color-text` on `--color-bg` | ≥ 12:1 | ≥ 12:1 |
| `--color-text-muted` on `--color-surface` | ≥ 4.5:1 | ≥ 4.5:1 |
| White on `--color-accent` (button text) | ≥ 4.5:1 | ≥ 4.5:1 |
| `--color-error` on `--color-surface` | ≥ 4.5:1 | ≥ 4.5:1 |

Final color values must be validated with a contrast checker before implementation is considered done.


---

## Notification System

The dashboard has two notification surfaces. They are independent and can both be visible simultaneously.

### 1. Global Notification Banner (`#global-notification`)

- Used for: localStorage write/read errors, theme-persist errors, any cross-module errors.
- Triggered by: `Notification.show(message)` from any module.
- Dismissed by: close button (`#global-notification-close`) or auto-dismiss after 5 s.
- Rendered at: top of `<body>`, fixed position above the header.
- ARIA: `role="alert"`, `aria-live="assertive"`, `aria-atomic="true"` — screen readers announce immediately.

### 2. In-Widget Timer Notification (`#timer-notification`)

- Used for: session-complete notification (Pomodoro countdown reached 00:00).
- Triggered by: `Timer._onSessionComplete()` — sets `hidden` attribute to absent.
- Dismissed by: close button (`#timer-notification-close`) — adds `hidden` back.
- No auto-dismiss (the user should explicitly acknowledge the session end).
- Rendered inside `#timer-widget` at the bottom.
- ARIA: `role="status"`, `aria-live="polite"` — announced after any currently-speaking content.

### Notification Banner State Diagram

```
hidden ──show()──► visible ──close btn or timeout──► hidden
         │                                              ▲
         └──────────── new show() resets timer ─────────┘
```

When `Notification.show()` is called while a notification is already visible, the message is replaced
and the auto-dismiss timer is reset.


---

## Error Handling Strategy

### localStorage Failure Modes

| Failure | When it happens | Handling strategy |
|---|---|---|
| Read returns `null` | Key not yet written | Treat as absent; use default value |
| `JSON.parse` throws | Corrupted stored value | Treat as absent; use default value |
| `setItem` throws `QuotaExceededError` | Storage full | Let exception propagate to caller |
| `setItem` throws (other) | Private browsing, security error | Let exception propagate to caller |

### Write Failure Pattern (used by all modules)

All `Storage.set` calls that mutate user data follow this three-step rollback pattern:

```
1. Capture snapshot of current in-memory state BEFORE mutation
2. Optimistically update in-memory state
3. Call Storage.set(...)
   ├── Success: _render() to confirm new state
   └── Error:
         a. Restore in-memory state to snapshot
         b. Notification.show("Could not save. Changes not persisted.")
         c. _render() to confirm rollback is visible
```

**Exception**: `Todo.addTask` and `Links.addLink` do NOT optimistically update the in-memory array.
Instead, they attempt the `Storage.set` first; only on success do they push to the array and re-render.
This avoids the need for rollback in the most common write path.

### Read Failure Pattern (init only)

```
try {
  const raw = localStorage.getItem(key);
  return raw === null ? null : JSON.parse(raw);
} catch {
  return null;    // caller uses default
}
```

On load, if a module's primary data key is unreadable (e.g., tasks), the module renders an empty state
and shows a notification: "Could not load data from storage."


---

## Responsive Layout Strategy

### Dashboard Grid

The four widgets are laid out with CSS Grid on the `.dashboard` container.

```css
.dashboard {
  display: grid;
  gap: 1rem;
  padding: 1rem;
  /* Default: single column for narrow screens */
  grid-template-columns: 1fr;
}
```

#### Breakpoints

| Breakpoint | Columns | Notes |
|---|---|---|
| `< 600px` | 1 | Stack all widgets vertically |
| `600px – 899px` | 2 | `repeat(2, 1fr)` — 2×2 grid |
| `≥ 900px` | `minmax(280px, 1fr)` auto-fill | Fills available space; typically 2–4 across on wide screens |
| `≥ 1400px` | 4 (explicit) | Force single row of all four widgets |

```css
@media (min-width: 600px) {
  .dashboard { grid-template-columns: repeat(2, 1fr); }
}

@media (min-width: 1400px) {
  .dashboard { grid-template-columns: repeat(4, 1fr); }
}
```

### Widget Sizing

- Each `.widget` has `min-height` to prevent collapse when empty.
- `overflow: auto` on `#todo-list` to handle very long task lists without breaking layout.
- Inputs and buttons use `max-width: 100%` so they never cause horizontal overflow.

### Typography

```css
html { font-size: 16px; }     /* base */

body { font-size: var(--font-size-base); /* 16px */ }
.field-hint, .field-error, .field-label { font-size: var(--font-size-sm); /* 14px */ }

h1 { font-size: clamp(18px, 2.5vw, 28px); }
h2 { font-size: clamp(18px, 2vw, 22px); }
```

Using `clamp()` ensures headings stay at or above 18 px on all viewport sizes.

### Touch Targets

All interactive controls have `min-height: 44px` and `min-width: 44px` to meet
touch accessibility guidelines (WCAG 2.5.5 Target Size).


---

## Accessibility Notes

### ARIA Live Regions (already in `index.html`)

| Element | `aria-live` | `aria-atomic` | Used for |
|---|---|---|---|
| `#global-notification` | `assertive` | `true` | Storage errors, critical alerts |
| `#greeting-time` | `polite` | `true` | Clock updates (reader announces periodically, not every second) |
| `#duration-error` | `polite` | — | Timer duration validation errors |
| `#todo-error` | `polite` | — | Task add/edit validation errors |
| `#links-error` | `polite` | — | Link validation errors |
| `#todo-list` | `polite` | — | Task list mutations (additions/removals) |
| `#links-list` | `polite` | — | Link list mutations |
| `#timer-notification` | `polite` | — | Session complete message |

**Note on `#greeting-time`**: `aria-live="polite"` is declared in HTML but the clock updates every
second. Some screen readers may announce every change. Implementation should consider setting
`aria-live="off"` on the clock element and only using `aria-live` for meaningful changes, or using
`aria-label` updates sparingly. The current `index.html` declaration is left as-is per the brief.

### Focus Management — Inline Edit

When `Todo.startEdit(id)` is called:
1. The task `<li>` transitions to edit mode (re-rendered with `<input type="text">`).
2. Immediately after render, focus is programmatically moved to the edit input: `editInput.focus()`.
3. On `cancelEdit()` or `confirmEdit()`, focus is moved back to the task's Edit button:
   `document.querySelector('[data-id="' + id + '"] .btn--edit').focus()`.
   This prevents focus loss after an operation, meeting WCAG 2.4.3 Focus Order.

### Button State Management

- Timer Start/Stop disabled states are set via the `.disabled` property, not just a visual class,
  so they are correctly announced by screen readers.
- All buttons that perform destructive actions (Delete task, Delete link) have descriptive
  `aria-label` attributes that include the item label (e.g., `"Delete Buy groceries"`).
- The theme toggle `aria-label` is updated dynamically on each toggle to describe the action that
  *will* happen: "Switch to dark mode" (when currently light) and "Switch to light mode" (when dark).

### Keyboard Navigation

- Tab order follows DOM order: header → notification → greeting → timer → todo → links.
- Within the Todo widget, each task's controls are part of the natural tab flow.
- The sort `<select>` is keyboard-operable via native browser behavior.
- Inline edit inputs accept `Enter` to confirm and `Escape` to cancel (via `keydown` handler).
- All focusable elements have a visible focus indicator via CSS `:focus-visible` outline.

```css
:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}
```


---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The following properties are derived from testable acceptance criteria identified in the prework analysis. Infrastructure checks (timer intervals, `file://` loading, WCAG contrast), purely visual requirements, and single-instance examples are excluded from property-based testing and handled as smoke/example-based tests instead.

**Property reflection notes**: Several prework items were consolidated:
- R1.3, R1.4, R1.5 (greeting prefix partitions) are combined into one partition-completeness property.
- R3.7 and R3.8 (button states active/inactive) are combined into one invariant property.
- R4.4 and R4.5 (duration persist + load) are combined as a round-trip property.
- R7.1 and R7.2 (toggle pending→done, toggle done→pending) are combined as a round-trip.
- R10.1 (load and render tasks) subsumes R10.2 (empty case is just tasks=[]).

---

### Property 1: Time formatting always produces HH:MM:SS

*For any* `Date` object, `formatTime(date)` shall return a string of exactly the form `HH:MM:SS` where HH is the zero-padded 24-hour hour (00–23), MM is the zero-padded minute (00–59), and SS is the zero-padded second (00–59).

**Validates: Requirements 1.1**

---

### Property 2: Date formatting always produces the correct DayName, DD Month YYYY pattern

*For any* `Date` object, `formatDate(date)` shall return a string whose weekday name, numeric day, month name, and four-digit year exactly correspond to the date's local day-of-week, day-of-month, month, and full year.

**Validates: Requirements 1.2**

---

### Property 3: Greeting prefix covers every possible hour

*For any* integer hour `h` in [0..23], `getGreetingPrefix(h)` shall return exactly one of `"Good Morning"`, `"Good Afternoon"`, or `"Good Evening"`, and the mapping shall be: [5..11] → Morning, [12..17] → Afternoon, [0..4] and [18..23] → Evening.

**Validates: Requirements 1.3, 1.4, 1.5**

---

### Property 4: Timer display format is always MM:SS

*For any* integer `totalSeconds` in [0..10800], `formatMMSS(totalSeconds)` shall return a string matching `/^\d{2}:\d{2}$/` where the minutes component equals `Math.floor(totalSeconds / 60)` (zero-padded) and the seconds component equals `totalSeconds % 60` (zero-padded).

**Validates: Requirements 3.6**

---

### Property 5: Timer button state invariant

*For any* timer state, if the timer is running then the Start button shall be disabled and the Stop button shall be enabled; if the timer is not running then the Start button shall be enabled and the Stop button shall be disabled.

**Validates: Requirements 3.7, 3.8**

---

### Property 6: Timer reset always returns to configured duration

*For any* configured duration `d` minutes and any number of countdown ticks, calling `Timer.reset()` shall always set the display to `d` minutes and `0` seconds (i.e., `formatMMSS(d * 60)`).

**Validates: Requirements 3.4**

---

### Property 7: Valid custom duration round-trip through storage

*For any* integer `d` in [1..180], after `Timer.setDuration(d)` succeeds, `Storage.get('dashboard_timer_duration')` shall equal `d`, and after a subsequent `Timer.init()`, the display shall show `d` minutes and `0` seconds.

**Validates: Requirements 4.2, 4.4, 4.5**

---

### Property 8: Invalid duration is always rejected

*For any* value `v` that is not a positive integer in [1..180] (e.g., 0, 181, -5, 1.5, "abc"), `Timer.setDuration(v)` shall display a validation error in `#duration-error` and the configured duration shall remain unchanged.

**Validates: Requirements 4.3**

---

### Property 9: Active session blocks duration change

*For any* value `v` submitted to `Timer.setDuration(v)` while `_isRunning === true`, the configured duration shall remain unchanged and an error shall be shown.

**Validates: Requirements 4.6**

---

### Property 10: Valid task addition grows the task list

*For any* non-empty, non-whitespace-only string `s` of length ≤ 200 characters that does not case-insensitively match any existing task label, calling `Todo.addTask(s)` shall increase `_tasks.length` by exactly 1 and the new task shall have `label === s.trim()` and `status === 'pending'`.

**Validates: Requirements 5.1**

---

### Property 11: Whitespace-only task input is always rejected

*For any* string composed entirely of whitespace characters (`' '`, `'\t'`, `'\n'`, etc.), `Todo.addTask(s)` shall not add any task to `_tasks` and shall display an error in `#todo-error`.

**Validates: Requirements 5.4**

---

### Property 12: Duplicate task label is always rejected (case-insensitive)

*For any* existing task with label `L`, attempting to add any string whose trimmed, lowercased value equals `L.trim().toLowerCase()` shall be rejected with a duplicate warning and `_tasks.length` shall remain unchanged.

**Validates: Requirements 5.3**

---

### Property 13: Task input is cleared after successful add

*For any* valid task label successfully added, the `#todo-input` value shall equal `""` after the add operation.

**Validates: Requirements 5.5**

---

### Property 14: Task completion is a toggle (round-trip)

*For any* task `t`, applying `Todo.toggleComplete(t.id)` twice in sequence shall result in `t.status` equaling its original value (the operation is its own inverse).

**Validates: Requirements 7.1, 7.2**

---

### Property 15: Completed task has done styling; pending task does not

*For any* task in the `_tasks` array with `status === 'done'`, its rendered `<span>` element shall carry the strikethrough CSS class, and for any task with `status === 'pending'` it shall not.

**Validates: Requirements 7.1, 7.4**

---

### Property 16: Task deletion removes exactly the targeted task

*For any* task list and any task `t` in that list, calling `Todo.deleteTask(t.id)` shall result in a list that contains every task except `t` (all other tasks are preserved, no duplicates introduced).

**Validates: Requirements 8.1**

---

### Property 17: Edit confirm with valid label updates and persists

*For any* task `t` and any valid new label `L` (non-empty after trim, not matching another task case-insensitively), confirming the edit via `Todo.confirmEdit(t.id, L)` shall set `t.label === L.trim()` and `Storage.get('dashboard_tasks')` shall reflect the new label.

**Validates: Requirements 6.2**

---

### Property 18: Edit confirm with empty/whitespace label always discards

*For any* task `t` in edit state, confirming with any whitespace-only string shall leave `t.label` unchanged.

**Validates: Requirements 6.3**

---

### Property 19: Edit confirm with duplicate label always discards

*For any* task `t` in edit state and any existing task `u` (where `u.id !== t.id`), confirming with a string that case-insensitively matches `u.label` shall leave `t.label` unchanged and display a duplicate warning.

**Validates: Requirements 6.4**

---

### Property 20: Only one task can be in edit state at a time

*For any* two distinct tasks `a` and `b`, if `Todo.startEdit(b.id)` is called while task `a` is in edit state, then exactly one task shall be in edit state after the call (task `b`), and task `a`'s displayed label shall be its original value.

**Validates: Requirements 6.6**

---

### Property 21: Sorting does not mutate the stored task array

*For any* task list and any sort mode, after the rendered list is re-ordered, `Storage.get('dashboard_tasks')` shall contain the same task objects in their original insertion order (sort is view-only).

**Validates: Requirements 9.2**

---

### Property 22: Status sort always places pending before done (alpha secondary)

*For any* task list sorted with mode `'status'`, all pending tasks shall appear before all done tasks, and within each group tasks shall be in case-insensitive alphabetical order by label.

**Validates: Requirements 9.1, 9.2**

---

### Property 23: Alpha sort produces case-insensitive ascending order

*For any* task list sorted with mode `'alpha'`, for any adjacent pair of tasks `(tasks[i], tasks[i+1])`, `tasks[i].label.toLowerCase() <= tasks[i+1].label.toLowerCase()` shall hold.

**Validates: Requirements 9.1**

---

### Property 24: Task load round-trip preserves all task data

*For any* array of tasks written to `Storage` under `dashboard_tasks`, calling `Todo.init()` shall render a list containing every stored task with the correct label, status, and id.

**Validates: Requirements 10.1**

---

### Property 25: Valid quick link addition grows the links list

*For any* non-empty, non-whitespace label and valid URL (starting with `http://` or `https://`) when `_links.length < 20`, calling `Links.addLink(label, url)` shall increase `_links.length` by exactly 1.

**Validates: Requirements 11.1**

---

### Property 26: Invalid URL is always rejected

*For any* URL string that does not start with `http://` or `https://`, `Links.addLink(label, url)` shall reject the input, display an error in `#links-error`, and leave `_links` unchanged.

**Validates: Requirements 11.4**

---

### Property 27: Empty label or empty URL is always rejected

*For any* call to `Links.addLink(label, url)` where either `label.trim()` or `url.trim()` is the empty string, the call shall be rejected, an error shown, and `_links` unchanged.

**Validates: Requirements 11.5**

---

### Property 28: Link deletion removes exactly the targeted link

*For any* links list and any link `l` in that list, calling `Links.deleteLink(l.id)` shall result in a list that contains every link except `l`.

**Validates: Requirements 11.3**

---

### Property 29: Theme toggle always flips the current theme

*For any* current `data-theme` value on `<html>` (either `"light"` or `"dark"`), calling `Theme.toggle()` shall set `data-theme` to the opposite value.

**Validates: Requirements 12.1, 12.2**

---

### Property 30: Theme persists and reloads correctly (round-trip)

*For any* theme `T` in `{"light", "dark"}`, after `Theme.toggle()` sets the theme to `T`, `Storage.get('dashboard_theme')` shall equal `T`, and a subsequent read by `Theme.init()` shall apply `T` to `document.documentElement['data-theme']`.

**Validates: Requirements 12.3, 12.5**

---

### Property 31: User name persists and displays correctly (round-trip)

*For any* valid user name `N` (non-empty after trim, length ≤ 50), after `Greeting.setName(N)` succeeds, `Storage.get('dashboard_username')` shall equal `N.trim()`, and `#greeting-name.textContent` shall equal `N.trim()`.

**Validates: Requirements 2.1, 2.3, 2.4**

---

### Property 32: Whitespace-only name submission retains previous name

*For any* whitespace-only string submitted as a name, `_userName` shall remain its previous value and Storage shall not be written with a new value.

**Validates: Requirements 2.5**


---

## Testing Strategy

### Overview

Testing for this project uses a dual approach: property-based tests for the pure logic functions and
universal invariants identified above, plus example-based unit tests for initialization behavior,
UI-state transitions, and error-handling rollback paths.

Since there is no build tooling, tests run in a Node.js environment. All DOM interactions are tested
via **jsdom** (bundled with Jest). Pure helper functions (`formatTime`, `formatDate`,
`getGreetingPrefix`, `formatMMSS`, `_sortTasks`) are tested in isolation.

### Testing Library Choice

- **Test runner**: [Jest](https://jestjs.io/) — zero-config for Node/jsdom, widely supported.
- **Property-based testing**: [fast-check](https://fast-check.dev/) — integrates with Jest,
  rich generators, shrinking support, configurable number of runs.
- Minimum **100 runs** per property test (`{ numRuns: 100 }` passed to `fc.assert`).

### Property Test Tag Format

Each property test is tagged with a comment in the following format so the test can be traced back to
this design document:

```js
// Feature: todo-life-dashboard, Property N: <property title>
```

### Unit Test Coverage Targets

| Category | Test type | Notes |
|---|---|---|
| `formatTime`, `formatDate`, `getGreetingPrefix` | Property | Properties 1–3 |
| `formatMMSS` | Property | Property 4 |
| Timer button state invariant | Property | Property 5 |
| Timer reset | Property | Property 6 |
| Timer duration round-trip | Property | Property 7 |
| Invalid / active-session duration rejection | Property | Properties 8–9 |
| Task add (valid, whitespace, duplicate) | Property | Properties 10–12 |
| Task input cleared after add | Property | Property 13 |
| Task toggle round-trip + styling | Property | Properties 14–15 |
| Task delete | Property | Property 16 |
| Edit confirm / discard / duplicate / concurrent | Property | Properties 17–20 |
| Sort: non-mutation, status order, alpha order | Property | Properties 21–23 |
| Task load round-trip | Property | Property 24 |
| Links add (valid / invalid URL / empty) | Property | Properties 25–27 |
| Link delete | Property | Property 28 |
| Theme toggle / persist / load | Property | Properties 29–30 |
| Name persist / load / whitespace guard | Property | Properties 31–32 |
| Timer init (default 25 min) | Example | R3.1 |
| Timer countdown to zero → notification shown | Example | R3.5 |
| Name default "there" when no storage | Example | R2.2 |
| Todo empty-state message | Example | R8.2 |
| Links empty-state message | Example | R11.7 |
| Links open in new tab (`window.open`) | Example | R11.2 |
| Storage error on task add → no list change | Example | R5.6 |
| Storage error on toggle → revert | Example | R7.5 |
| Storage error on delete → restore task | Example | R8.3 |
| Storage error on load → empty state + error shown | Example | R10.4 |
| Storage error on theme → error shown, DOM updated | Example | R12.4 |
| Sort defaults to status on load | Example | R9.4 |
| Cancel edit restores label, no storage write | Example | R6.5 |

### Unit Testing Balance

Property tests cover the broad input space for core logic functions. Example tests focus on:
- Specific initialization states (defaults, missing keys)
- Error conditions that require mock setup
- UI-only effects (focus placement, `window.open` calls)

Avoid writing example tests for cases already covered by property generators. Property tests
implicitly cover edge cases through shrinking (fast-check will find minimal failing examples
automatically).

