# Implementation Plan: Life Dashboard

## Overview

Implement `css/style.css` and `js/script.js` for the Life Dashboard. `index.html` is already complete and must not be modified. The implementation follows a dependency-first order: CSS foundations → JS utility modules → JS widget modules → App boot wiring. All state is persisted to `localStorage`; no build step or test setup is required for the core app (NFR-1). Property-based and unit tests use Jest + fast-check and run in Node/jsdom.

---

## Tasks

- [x] 1. Implement CSS foundations
  - [x] 1.1 Write CSS custom properties and reset/base styles
    - Declare all `--color-*`, `--font-size-*`, `--radius-*`, `--shadow-card` variables on `:root` (light theme)
    - Declare `[data-theme="dark"]` overrides for every custom property
    - Write box-sizing reset (`*, *::before, *::after { box-sizing: border-box }`) and `body` base styles (margin, font-family, background, color, font-size)
    - Write `html { font-size: 16px }` base and `:focus-visible` outline rule (`2px solid var(--color-accent)`, `outline-offset: 2px`)
    - Write `.sr-only` utility class
    - _Requirements: 12.1, 12.2, 14.2, 14.4_

  - [x] 1.2 Write top bar, notification banner, and theme-icon styles
    - Style `.top-bar` (flex, space-between, padding, background `var(--color-surface)`, border-bottom)
    - Style `.app-title` (font-size, font-weight)
    - Style `#global-notification` / `.notification` (fixed position, full-width banner, background, padding, flex row with close button)
    - Write icon-switching CSS: `[data-theme="light"] .icon--sun { display: none }` and `[data-theme="dark"] .icon--moon { display: none }`
    - Write transition rule for theme switch (`background-color`, `color`, `border-color` on `body` and `.widget`)
    - _Requirements: 12.1, 12.2, 14.1_

  - [x] 1.3 Write dashboard grid and widget card styles
    - Style `.dashboard` as CSS Grid (`display: grid; gap: 1rem; padding: 1rem; grid-template-columns: 1fr`)
    - Add responsive breakpoints: `@media (min-width: 600px)` → `repeat(2, 1fr)`; `@media (min-width: 1400px)` → `repeat(4, 1fr)`
    - Style `.widget` card (background `var(--color-surface)`, border-radius, padding, box-shadow, `min-height`)
    - Style `.widget__title` (font-size using `clamp(18px, 2vw, 22px)`, margin)
    - _Requirements: 14.1, 14.2_

  - [x] 1.4 Write shared form, input, button, and field styles
    - Style `.input` (display block, width 100%, padding, border, border-radius, background `var(--color-surface-alt)`, color, font-size; `:focus-visible` inherits global outline)
    - Style `.select` (same base as `.input`, with appearance reset for cross-browser)
    - Style `.input--short` (width cap for narrow number inputs)
    - Write button variants: `.btn--primary` (background `var(--color-accent)`, white text, hover state), `.btn--secondary` (border-based), `.btn--ghost` (transparent bg, border), `.btn--icon` (square, `min-width/height: 44px`), `.btn--link` (text-link style for quick-link anchors)
    - Apply `min-height: 44px; min-width: 44px` to all `.btn` variants for touch targets
    - Style `.field-label`, `.field-hint`, `.field-error` (font-size `var(--font-size-sm)`, color, margin; `.field-error` uses `var(--color-error)`)
    - _Requirements: 14.2, 14.3, 14.4_

- [x] 2. Implement greeting widget and timer widget CSS
  - [x] 2.1 Write greeting widget styles
    - Style `.greeting__time` (`font-size: clamp(18px, 2.5vw, 28px)`, font-weight, letter-spacing, `font-variant-numeric: tabular-nums`)
    - Style `.greeting__date` (color `var(--color-text-muted)`, font-size)
    - Style `.greeting__message` (font-size `clamp(18px, 2.5vw, 28px)`, margin)
    - Style `.name-form` (flex row, gap, align-items)
    - _Requirements: 1.1, 1.2, 14.1, 14.2_

  - [x] 2.2 Write timer widget styles
    - Style `.timer__display` (large font, `font-size: clamp(36px, 6vw, 64px)`, `font-variant-numeric: tabular-nums`, centered, margin)
    - Style `.timer__controls` (flex row, gap, flex-wrap for narrow screens)
    - Style `.duration-form` and `.duration-form__row` (flex row, gap, align-items)
    - Style `.timer__notification` (in-widget banner with background, padding, border-radius, flex row with close button; distinct from global notification color)
    - _Requirements: 3.6, 14.1, 14.2_

- [x] 3. Implement to-do and quick links widget CSS
  - [x] 3.1 Write to-do widget styles
    - Style `.todo-form` and `.todo-form__row` (flex row, gap)
    - Style `.todo-sort` (flex row, align-items, gap, margin)
    - Style `#todo-list` / `.todo-list` (list-style none, padding 0, margin 0, `max-height: 400px`, `overflow-y: auto`)
    - Style `.todo-list li` (flex row, align-items center, gap, padding, border-bottom)
    - Style `.todo-label` (flex-grow, overflow-wrap)
    - Style `.todo-label.done` (text-decoration strikethrough, color `var(--color-text-muted)`)
    - Style edit-mode `<input>` inside `.todo-list li` (flex-grow, `.input` base)
    - Style empty-state `<li>` message (color `var(--color-text-muted)`, text-align center, padding)
    - _Requirements: 7.1, 7.2, 8.2, 14.1, 14.3_

  - [x] 3.2 Write quick links widget styles
    - Style `.links-form` and `.links-form__fields` (flex column or row, gap)
    - Style `.links-list` (CSS Grid or flex-wrap for link cards, gap)
    - Style `.link-card` (position relative, inline-flex or block)
    - Style `.btn--link` as a card-style button (padding, border, border-radius, background `var(--color-surface-alt)`, color, hover state, `max-width: 100%`, truncate long labels with `overflow: hidden; text-overflow: ellipsis; white-space: nowrap`)
    - Style `.btn--icon` delete button inside `.link-card` (positioned at top-right corner or inline, small size)
    - Style empty-state message (same as to-do empty state)
    - _Requirements: 11.1, 11.7, 14.1_

- [x] 4. Checkpoint — CSS complete
  - Open `index.html` in a browser and verify all four widgets render correctly in both light and dark themes, the grid responds to viewport changes, and all buttons/inputs have visible focus rings.

- [x] 5. Implement Storage and Notification JS modules
  - [x] 5.1 Implement `Storage` module
    - Write IIFE-style `const Storage = (function() { ... })()` object
    - Implement `Storage.get(key)`: `try { const raw = localStorage.getItem(key); return raw === null ? null : JSON.parse(raw); } catch { return null; }`
    - Implement `Storage.set(key, value)`: `localStorage.setItem(key, JSON.stringify(value))` — let exceptions propagate
    - Implement `Storage.remove(key)`: `localStorage.removeItem(key)` — swallow errors
    - _Requirements: 10.3, 10.5, 13.2_

  - [ ]* 5.2 Write unit tests for Storage module
    - Test `get` returns `null` for missing key
    - Test `get` parses stored JSON correctly
    - Test `get` returns `null` on `JSON.parse` error (corrupted value)
    - Test `set` stores serialized value
    - Test `set` throws on `QuotaExceededError` (mock `localStorage.setItem`)
    - Test `remove` calls `localStorage.removeItem`
    - _Requirements: 10.4, 10.5_

- [x] 6. Implement Notification JS module
  - [x] 6.1 Implement `Notification` module
    - Declare `let _autoHideTimer = null`
    - Implement `Notification.show(message, { autoDismiss = 5000 } = {})`:
      - Set `#global-notification-text.textContent = message`
      - Remove `hidden` attribute from `#global-notification`
      - Clear any existing `_autoHideTimer`
      - If `autoDismiss > 0`, set `_autoHideTimer = setTimeout(Notification.hide, autoDismiss)`
    - Implement `Notification.hide()`: add `hidden` attribute, `clearTimeout(_autoHideTimer)`, `_autoHideTimer = null`
    - Bind `#global-notification-close` click → `Notification.hide()`
    - _Requirements: 3.5, 5.6, 7.5, 8.3, 10.4, 12.4_

- [x] 7. Implement Theme JS module
  - [x] 7.1 Implement `Theme` module
    - Declare `let _currentTheme = 'light'`
    - Implement `Theme.init()`: read `Storage.get('dashboard_theme')`, default `'light'`; set `_currentTheme`; call `document.documentElement.setAttribute('data-theme', _currentTheme)`; update `#theme-toggle` `aria-label`; bind click handler
    - Implement `Theme.toggle()`: flip `_currentTheme`; set `data-theme` attribute; try `Storage.set('dashboard_theme', _currentTheme)` — on error call `Notification.show()`; update `#theme-toggle` `aria-label` to `"Switch to light mode"` or `"Switch to dark mode"` appropriately
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6_

  - [ ]* 7.2 Write property test for Theme toggle (Property 29)
    - **Property 29: Theme toggle always flips the current theme**
    - **Validates: Requirements 12.1, 12.2**

  - [ ]* 7.3 Write property test for Theme round-trip (Property 30)
    - **Property 30: Theme persists and reloads correctly (round-trip)**
    - **Validates: Requirements 12.3, 12.5**

- [x] 8. Implement Greeting JS module
  - [x] 8.1 Implement Greeting helper functions (`formatTime`, `formatDate`, `getGreetingPrefix`)
    - Write `formatTime(date)`: pad `date.getHours()`, `date.getMinutes()`, `date.getSeconds()` to 2 digits → `"HH:MM:SS"`
    - Write `formatDate(date)`: look up `DAY_NAMES[date.getDay()]` and `MONTH_NAMES[date.getMonth()]`, pad day → `"DayName, DD Month YYYY"`
    - Write `getGreetingPrefix(hour)`: `[5..11]` → `"Good Morning"`, `[12..17]` → `"Good Afternoon"`, else → `"Good Evening"`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_

  - [ ]* 8.2 Write property tests for Greeting helpers (Properties 1–3)
    - **Property 1: `formatTime` always produces HH:MM:SS**
    - **Validates: Requirements 1.1**
    - **Property 2: `formatDate` produces correct DayName, DD Month YYYY pattern**
    - **Validates: Requirements 1.2**
    - **Property 3: `getGreetingPrefix` covers every possible hour**
    - **Validates: Requirements 1.3, 1.4, 1.5**

  - [x] 8.3 Implement `Greeting` module (init, setName, _tick, setInterval clock)
    - Declare `let _userName = 'there'; let _intervalId = null`
    - Implement `Greeting.init()`: load `dashboard_username` from Storage (fallback `'there'`); set `#greeting-name.textContent`; call `_tick()` immediately; start `setInterval(_tick, 1000)`; bind `#name-form` submit → `Greeting.setName(#name-input.value)` + clear `#name-input`
    - Implement `Greeting.setName(rawInput)`: trim; if empty do nothing; else truncate to 50 chars, update `_userName`, `Storage.set('dashboard_username', _userName)`, update `#greeting-name.textContent`
    - Implement private `_tick()`: create `new Date()`; set `#greeting-time.textContent = formatTime(now)`; `#greeting-date.textContent = formatDate(now)`; `#greeting-prefix.textContent = getGreetingPrefix(now.getHours())`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 2.1, 2.2, 2.3, 2.4, 2.5_

  - [ ]* 8.4 Write property tests for Greeting name (Properties 31–32)
    - **Property 31: User name persists and displays correctly (round-trip)**
    - **Validates: Requirements 2.1, 2.3, 2.4**
    - **Property 32: Whitespace-only name submission retains previous name**
    - **Validates: Requirements 2.5**

- [x] 9. Implement Timer JS module
  - [x] 9.1 Implement Timer helper function (`formatMMSS`)
    - Write `formatMMSS(totalSeconds)`: `Math.floor(totalSeconds / 60)` zero-padded + `':'` + `totalSeconds % 60` zero-padded → `"MM:SS"`
    - _Requirements: 3.6_

  - [ ]* 9.2 Write property test for Timer display format (Property 4)
    - **Property 4: `formatMMSS` always produces MM:SS for any seconds in [0..10800]**
    - **Validates: Requirements 3.6**

  - [x] 9.3 Implement `Timer` module (init, start, stop, reset, setDuration, _tick)
    - Declare state variables: `let _durationMinutes = 25; let _remainingSeconds = 1500; let _isRunning = false; let _intervalId = null`
    - Implement `Timer.init()`: load `dashboard_timer_duration` (default 25); `_remainingSeconds = _durationMinutes * 60`; call `_render()`; bind all event handlers (start/stop/reset buttons, duration-form submit, `#timer-notification-close` click)
    - Implement `Timer.start()`: guard `_isRunning`; set `_isRunning = true`; `_intervalId = setInterval(_tick, 1000)`; `_updateControls()`
    - Implement `Timer.stop()`: guard `!_isRunning`; `clearInterval(_intervalId); _isRunning = false`; `_updateControls()`
    - Implement `Timer.reset()`: `clearInterval`; `_isRunning = false`; `_remainingSeconds = _durationMinutes * 60`; `_render()`; add `hidden` to `#timer-notification`
    - Implement `Timer.setDuration(rawInput)`: guard `_isRunning` (show `#duration-error`, return); parse int; validate [1..180] (show error, return); update `_durationMinutes`; try `Storage.set`; `_remainingSeconds = _durationMinutes * 60`; `_render()`; clear `#duration-error`
    - Implement `_tick()`: `_remainingSeconds -= 1`; if `<= 0` call `_onSessionComplete()`; else `_updateDisplay()`
    - Implement `_onSessionComplete()`: clear interval; `_isRunning = false`; `_remainingSeconds = 0`; `_updateDisplay()`; `_updateControls()`; remove `hidden` from `#timer-notification`
    - Implement `_render()`, `_updateDisplay()`, `_updateControls()` helpers
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

  - [ ]* 9.4 Write property tests for Timer (Properties 5–9)
    - **Property 5: Timer button state invariant (running ↔ button states)**
    - **Validates: Requirements 3.7, 3.8**
    - **Property 6: Timer reset always returns to configured duration**
    - **Validates: Requirements 3.4**
    - **Property 7: Valid custom duration round-trip through storage**
    - **Validates: Requirements 4.2, 4.4, 4.5**
    - **Property 8: Invalid duration is always rejected**
    - **Validates: Requirements 4.3**
    - **Property 9: Active session blocks duration change**
    - **Validates: Requirements 4.6**

- [x] 10. Implement Todo JS module
  - [x] 10.1 Implement Todo helper functions (`_sortTasks`, `generateId`)
    - Write `generateId()`: `crypto.randomUUID ? crypto.randomUUID() : Date.now().toString()`
    - Write `_sortTasks(tasks, mode)`: for `'status'` → pending first, then alpha secondary; for `'alpha'` → case-insensitive ascending — must return a new array (no mutation of original)
    - _Requirements: 9.1, 9.2, 21 (sort non-mutation)_

  - [ ]* 10.2 Write property tests for sorting (Properties 21–23)
    - **Property 21: Sorting does not mutate the stored task array**
    - **Validates: Requirements 9.2**
    - **Property 22: Status sort places pending before done with alpha secondary**
    - **Validates: Requirements 9.1, 9.2**
    - **Property 23: Alpha sort produces case-insensitive ascending order**
    - **Validates: Requirements 9.1**

  - [x] 10.3 Implement Todo CRUD methods (`addTask`, `deleteTask`, `toggleComplete`)
    - Declare `let _tasks = []; let _sortMode = 'status'; let _editingId = null`
    - Implement `Todo.addTask(rawLabel)`: trim; show `#todo-error` if empty; guard duplicate (case-insensitive); try `Storage.set` first; on success push to `_tasks`, clear input/error, `_render()`; on error show `Notification`
    - Implement `Todo.deleteTask(id)`: snapshot; filter; try `Storage.set`; on error restore + `Notification.show`; `_render()`
    - Implement `Todo.toggleComplete(id)`: snapshot task status; toggle `status`; try `Storage.set`; on error restore + `Notification.show` + `_render()`; on success `_render()`
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 7.1, 7.2, 7.3, 7.5, 8.1, 8.3_

  - [ ]* 10.4 Write property tests for Todo CRUD (Properties 10–16)
    - **Property 10: Valid task addition grows the task list by exactly 1**
    - **Validates: Requirements 5.1**
    - **Property 11: Whitespace-only task input is always rejected**
    - **Validates: Requirements 5.4**
    - **Property 12: Duplicate task label is always rejected (case-insensitive)**
    - **Validates: Requirements 5.3**
    - **Property 13: Task input is cleared after successful add**
    - **Validates: Requirements 5.5**
    - **Property 14: Task completion toggle is its own inverse (round-trip)**
    - **Validates: Requirements 7.1, 7.2**
    - **Property 15: Completed task has done styling; pending does not**
    - **Validates: Requirements 7.1, 7.4**
    - **Property 16: Task deletion removes exactly the targeted task**
    - **Validates: Requirements 8.1**

  - [x] 10.5 Implement Todo edit methods (`startEdit`, `confirmEdit`, `cancelEdit`) and `_render`
    - Implement `Todo.startEdit(id)`: if `_editingId !== null && !== id`, cancel current edit; `_editingId = id`; `_render()`; focus the edit input immediately after render
    - Implement `Todo.confirmEdit(id, rawLabel)`: trim; if empty cancel + return; duplicate check (exclude self); update task label; try `Storage.set`; on error restore + `Notification.show`; `_editingId = null`; `_render()`; move focus back to Edit button for the task
    - Implement `Todo.cancelEdit()`: `_editingId = null`; `_render()`
    - Implement `_render()`: sort `_tasks` with `_sortTasks`; clear `#todo-list`; if empty show empty-state `<li>`; else for each task render display-mode or edit-mode `<li>` per design spec
    - Wire event delegation on `#todo-list` (checkbox, edit, delete, save, cancel buttons; `keydown` Enter/Escape on edit input)
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 8.2, 9.3_

  - [ ]* 10.6 Write property tests for Todo edit (Properties 17–20)
    - **Property 17: Edit confirm with valid label updates label and persists**
    - **Validates: Requirements 6.2**
    - **Property 18: Edit confirm with empty/whitespace label always discards**
    - **Validates: Requirements 6.3**
    - **Property 19: Edit confirm with duplicate label always discards**
    - **Validates: Requirements 6.4**
    - **Property 20: Only one task can be in edit state at a time**
    - **Validates: Requirements 6.6**

  - [x] 10.7 Implement `Todo.init()` and sort-select binding
    - Implement `Todo.init()`: try `Storage.get('dashboard_tasks')` (default `[]`); on error `Notification.show`, `_tasks = []`; `_sortMode = 'status'`; `_render()`; bind `#todo-form` submit → `Todo.addTask`; bind `#todo-sort-select` change → update `_sortMode`, `_render()`
    - _Requirements: 9.4, 10.1, 10.2, 10.4_

  - [ ]* 10.8 Write property test for Todo load round-trip (Property 24)
    - **Property 24: Task load round-trip preserves all task data**
    - **Validates: Requirements 10.1**

- [x] 11. Checkpoint — JS modules complete (Storage through Todo)
  - Ensure all tests pass, ask the user if questions arise.

- [x] 12. Implement Links JS module
  - [x] 12.1 Implement `Links` module (`addLink`, `deleteLink`, `_render`, `init`)
    - Declare `let _links = []`
    - Implement `Links.init()`: try `Storage.get('dashboard_links')` (default `[]`); on error `Notification.show`, `_links = []`; `_render()`; bind `#links-form` submit → `Links.addLink`; bind delegated delete click on `#links-list`
    - Implement `Links.addLink(rawLabel, rawUrl)`: trim both; show `#links-error` if either empty; guard 20-link cap; validate URL starts with `http://` or `https://`; try `Storage.set`; on success push + clear inputs/error + `_render()`; on error `Notification.show`
    - Implement `Links.deleteLink(id)`: snapshot; filter; try `Storage.set`; on error restore + `Notification.show` + `_render()`; on success `_render()`
    - Implement `_render()`: clear `#links-list`; if empty show empty-state text; else for each link create `<div class="link-card">` with `<a target="_blank" rel="noopener noreferrer">` and delete `<button>` with `aria-label="Delete {label}"`
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7_

  - [ ]* 12.2 Write property tests for Links (Properties 25–28)
    - **Property 25: Valid quick link addition grows the links list by exactly 1**
    - **Validates: Requirements 11.1**
    - **Property 26: Invalid URL is always rejected**
    - **Validates: Requirements 11.4**
    - **Property 27: Empty label or empty URL is always rejected**
    - **Validates: Requirements 11.5**
    - **Property 28: Link deletion removes exactly the targeted link**
    - **Validates: Requirements 11.3**

- [x] 13. Implement App boot and wire everything together
  - [x] 13.1 Write `App` IIFE at the bottom of `js/script.js`
    - Write `(function App() { Notification.init(); Theme.init(); Greeting.init(); Timer.init(); Todo.init(); Links.init(); })();` at the very end of `script.js` after all module definitions
    - Verify the `Notification` module exposes an `init()` method (bind close button there) and call it first so all other modules can safely call `Notification.show()`
    - Confirm `Theme.init()` runs second so the correct `data-theme` is in sync with JS state immediately after the inline `<head>` script has already set the attribute
    - _Requirements: 13.1, 13.2, 13.3_

- [x] 14. Final checkpoint — Full integration
  - Ensure all tests pass, ask the user if questions arise.
  - Verify `index.html` opens correctly over `file://` protocol in Chrome, Firefox, Edge, and Safari with no console errors.
  - Verify light↔dark toggle, clock ticking, timer countdown to zero (notification shown), task add/edit/delete/sort, and link add/delete all function correctly end-to-end.
  - _Requirements: 13.2, 13.3_

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP; core functionality does not depend on them.
- `index.html` is already complete — do **not** modify it.
- All modules are plain IIFE objects in a single `js/script.js`; no bundler or `import/export` syntax.
- Property tests (fast-check + Jest) run in Node/jsdom. Set up Jest config only when executing the `*` test tasks.
- Each task references specific requirements for traceability.
- Checkpoints ensure incremental validation at natural boundaries.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "1.4"] },
    { "id": 2, "tasks": ["2.1", "2.2", "3.1", "3.2"] },
    { "id": 3, "tasks": ["5.1", "6.1"] },
    { "id": 4, "tasks": ["5.2", "7.1"] },
    { "id": 5, "tasks": ["7.2", "7.3", "8.1"] },
    { "id": 6, "tasks": ["8.2", "8.3"] },
    { "id": 7, "tasks": ["8.4", "9.1", "10.1"] },
    { "id": 8, "tasks": ["9.2", "9.3", "10.2"] },
    { "id": 9, "tasks": ["9.4", "10.3"] },
    { "id": 10, "tasks": ["10.4", "10.5"] },
    { "id": 11, "tasks": ["10.6", "10.7"] },
    { "id": 12, "tasks": ["10.8", "12.1"] },
    { "id": 13, "tasks": ["12.2", "13.1"] }
  ]
}
```
