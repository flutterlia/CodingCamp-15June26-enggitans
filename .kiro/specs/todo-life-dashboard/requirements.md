# Requirements Document

## Introduction

The To-Do List Life Dashboard is a single-page, client-side web application that serves as a personal homepage dashboard. It consolidates four core productivity widgets — a time-aware greeting, a Pomodoro focus timer, a to-do list, and a quick-links launcher — into one minimal, responsive interface. All user data is persisted entirely in the browser's Local Storage. The application is built with plain HTML, CSS, and Vanilla JavaScript, requires no backend server, and must work across all modern browsers. A light/dark mode toggle and user-customizable name are provided as first-class UX features.

---

## Glossary

- **Dashboard**: The single HTML page (`index.html`) that hosts all widgets.
- **Widget**: A self-contained UI section within the Dashboard (Greeting, Timer, To-Do List, Quick Links).
- **Greeting_Widget**: The widget that displays the current date, time, and a time-of-day greeting.
- **Timer_Widget**: The Pomodoro focus timer widget.
- **TodoList_Widget**: The widget that manages the user's task list.
- **QuickLinks_Widget**: The widget that manages user-defined shortcut links.
- **Storage**: The browser's `localStorage` API used for all client-side persistence.
- **Task**: A single to-do item with a text label and a completion status (pending or done).
- **Link**: A Quick Link entry consisting of a display label and a URL.
- **Theme**: The visual color scheme of the Dashboard — either `light` or `dark`.
- **Session**: A single uninterrupted countdown cycle of the Timer_Widget.
- **Pomodoro_Duration**: The countdown length (in minutes) configured by the user for the Timer_Widget. Default is 25 minutes.
- **User_Name**: The display name configured by the user and shown in the greeting.

---

## Requirements

---

### Requirement 1: Time-Aware Greeting Display

**User Story:** As a user, I want to see the current time, date, and a greeting that reflects the time of day, so that I am immediately oriented when I open the dashboard.

#### Acceptance Criteria

1. THE Greeting_Widget SHALL display the current local time in `HH:MM:SS` (24-hour) format.
2. THE Greeting_Widget SHALL display the current local date in the format `DayName, DD Month YYYY` (e.g., `Monday, 16 June 2025`), where DayName is the full English weekday name and Month is the full English month name.
3. WHEN the local hour is between 05:00 and 11:59 (inclusive), THE Greeting_Widget SHALL display the greeting prefix "Good Morning".
4. WHEN the local hour is between 12:00 and 17:59 (inclusive), THE Greeting_Widget SHALL display the greeting prefix "Good Afternoon".
5. IF the local hour is 18 or greater, OR the local hour is 4 or less (00:00–04:59), THEN THE Greeting_Widget SHALL display the greeting prefix "Good Evening".
6. THE Greeting_Widget SHALL update the displayed time, date, and greeting prefix every 1000 milliseconds without requiring a page reload.
7. WHEN the Greeting_Widget is first loaded, THE Greeting_Widget SHALL immediately display the current local time, date, and greeting prefix without waiting for the first 1000-millisecond interval to elapse.

---

### Requirement 2: User Name Personalization

**User Story:** As a user, I want to set my own name so that the greeting addresses me personally.

#### Acceptance Criteria

1. THE Greeting_Widget SHALL display the User_Name as part of the greeting message (e.g., "Good Morning, Alice!").
2. WHEN the Dashboard loads and no User_Name is stored in Storage, THE Greeting_Widget SHALL display the fixed default placeholder "there" in place of the User_Name (e.g., "Good Morning, there!").
3. WHEN the user submits a non-empty, non-whitespace-only name (trimmed, maximum 50 characters) via the name input field, THE Dashboard SHALL persist the trimmed User_Name to Storage.
4. WHEN the Dashboard loads and a User_Name exists in Storage, THE Greeting_Widget SHALL retrieve and display the stored User_Name.
5. IF the user submits an empty or whitespace-only string as the User_Name, THEN THE Dashboard SHALL retain the previously stored User_Name without modification; IF no User_Name was ever stored, THEN THE Greeting_Widget SHALL continue displaying the default placeholder "there".

---

### Requirement 3: Pomodoro Focus Timer

**User Story:** As a user, I want a countdown focus timer so that I can work in structured time blocks.

#### Acceptance Criteria

1. THE Timer_Widget SHALL initialize with a default Pomodoro_Duration of 25 minutes on first load.
2. WHEN the user activates the Start control, THE Timer_Widget SHALL begin counting down from the current remaining time in one-second decrements.
3. WHEN the user activates the Stop control during an active Session, THE Timer_Widget SHALL pause the countdown and retain the remaining time.
4. WHEN the user activates the Reset control, THE Timer_Widget SHALL stop any active countdown and restore the display to the current Pomodoro_Duration.
5. WHEN the countdown reaches 00:00, THE Timer_Widget SHALL stop automatically and display a visible on-screen notification (e.g., a banner or modal message) informing the user that the session has ended.
6. THE Timer_Widget SHALL display the remaining time in `MM:SS` format at all times.
7. WHILE a Session is active, THE Timer_Widget SHALL disable the Start control and enable the Stop control to prevent duplicate timers.
8. WHEN a Session is not active (including after reset or session completion), THE Timer_Widget SHALL enable the Start control and disable the Stop control.

---

### Requirement 4: Customizable Timer Duration

**User Story:** As a user, I want to set a custom timer duration so that I can adapt the focus timer to my preferred work block length.

#### Acceptance Criteria

1. THE Timer_Widget SHALL provide a numeric input that accepts a positive integer representing the desired duration in minutes.
2. WHEN the user submits a valid custom duration (a positive integer between 1 and 180 inclusive) and no Session is active, THE Timer_Widget SHALL update the Pomodoro_Duration, reset the countdown display to `<new duration>:00`, and clear any prior remaining time.
3. IF the user submits a value that is not a positive integer, is less than 1, or is greater than 180, THEN THE Timer_Widget SHALL display a validation error message identifying the valid range (1–180 minutes) and SHALL retain the previous Pomodoro_Duration without changing the display.
4. WHEN the user sets a valid custom duration, THE Dashboard SHALL persist the Pomodoro_Duration to Storage.
5. WHEN the Dashboard loads and a Pomodoro_Duration exists in Storage, THE Timer_Widget SHALL initialize with the stored duration instead of the default 25 minutes; WHEN the Dashboard loads and no Pomodoro_Duration exists in Storage, THE Timer_Widget SHALL initialize with the default 25 minutes.
6. IF the user submits a new duration WHILE a Session is active, THEN THE Timer_Widget SHALL display a validation message indicating that the duration cannot be changed during an active session and SHALL NOT update the Pomodoro_Duration.

---

### Requirement 5: Task Creation

**User Story:** As a user, I want to add tasks to my to-do list so that I can track what I need to accomplish.

#### Acceptance Criteria

1. WHEN the user submits a non-empty task label (maximum 200 characters after trimming) via the task input field, THE TodoList_Widget SHALL add a new Task with the trimmed label, a status of `pending`, and display it in the task list.
2. WHEN a new Task is added, THE TodoList_Widget SHALL persist the updated task list to Storage.
3. IF the user submits a task label that, after trimming leading and trailing whitespace, matches the label of any existing Task regardless of that Task's status (case-insensitive), THEN THE TodoList_Widget SHALL display a duplicate-warning message and SHALL NOT add the Task.
4. IF the user submits an empty or whitespace-only task label, THEN THE TodoList_Widget SHALL display a validation message and SHALL NOT add the Task.
5. WHEN a Task is successfully added, THE TodoList_Widget SHALL clear the task input field.
6. IF Storage is unavailable or returns an error when persisting the new Task, THEN THE TodoList_Widget SHALL display an error message indicating the task could not be saved, and the task SHALL NOT appear in the list.

---

### Requirement 6: Task Editing

**User Story:** As a user, I want to edit existing task labels so that I can correct or refine my task descriptions.

#### Acceptance Criteria

1. WHEN the user activates the edit control on a Task, THE TodoList_Widget SHALL present the Task label in an editable state (e.g., an inline text input pre-filled with the current label).
2. WHEN the user confirms an edit with a non-empty, non-whitespace-only label (after trimming), THE TodoList_Widget SHALL update the Task label to the trimmed value and persist the updated task list to Storage.
3. IF the user confirms an edit with an empty or whitespace-only label (after trimming), THEN THE TodoList_Widget SHALL discard the edit and restore the original Task label.
4. IF the edited label (after trimming, case-insensitive) matches an existing Task label (excluding the Task being edited), THEN THE TodoList_Widget SHALL discard the edit, display a duplicate-warning message, and restore the original Task label.
5. WHEN the user cancels an edit, THE TodoList_Widget SHALL restore the original Task label without modifying Storage.
6. IF the user activates the edit control on a second Task while another Task is already in edit state, THEN THE TodoList_Widget SHALL cancel the in-progress edit (restoring the original label of the first Task) and place the second Task into edit state.

---

### Requirement 7: Task Completion

**User Story:** As a user, I want to mark tasks as done so that I can track my progress.

#### Acceptance Criteria

1. WHEN the user toggles the completion control on a `pending` Task, THE TodoList_Widget SHALL update the Task status to `done` and apply strikethrough styling to the Task label; the completion control SHALL reflect the `done` state (e.g., checked checkbox).
2. WHEN the user toggles the completion control on a `done` Task, THE TodoList_Widget SHALL update the Task status back to `pending`, remove the strikethrough styling from the Task label, and update the completion control to reflect the `pending` state (e.g., unchecked checkbox).
3. WHEN a Task status is toggled, THE TodoList_Widget SHALL persist the updated task list to Storage.
4. WHEN the Dashboard loads and a stored Task has a status of `done`, THE TodoList_Widget SHALL render that Task with strikethrough styling and the completion control in the checked state.
5. IF Storage is unavailable or returns an error when persisting the toggled status, THEN THE TodoList_Widget SHALL display an error message and revert the Task status and visual style to the pre-toggle state.

---

### Requirement 8: Task Deletion

**User Story:** As a user, I want to delete tasks so that I can remove items that are no longer relevant.

#### Acceptance Criteria

1. WHEN the user activates the delete control on a Task, THE TodoList_Widget SHALL permanently remove that Task from the list and persist the updated task list to Storage.
2. WHEN the task list is empty (on initial load or after a deletion), THE TodoList_Widget SHALL display a message indicating that no tasks have been added yet.
3. IF Storage is unavailable or returns an error when persisting the deletion, THEN THE TodoList_Widget SHALL display an error message and restore the deleted Task to the list so that no data is silently lost.

---

### Requirement 9: Task Sorting

**User Story:** As a user, I want to sort my task list so that I can view tasks in a meaningful order.

#### Acceptance Criteria

1. THE TodoList_Widget SHALL provide a sort control that offers at least the following sort modes: by status (pending first, done last) and alphabetically (A–Z by label, case-insensitive).
2. WHEN the user selects a sort mode, THE TodoList_Widget SHALL reorder the displayed task list according to the selected mode without modifying the underlying task data or Storage; within the same status group (for status sort), Tasks SHALL be ordered alphabetically A–Z as a secondary key.
3. THE TodoList_Widget SHALL apply the currently selected sort mode when rendering the task list after any add, edit, delete, or completion toggle operation.
4. WHEN the Dashboard loads, THE TodoList_Widget SHALL default to the "by status" sort mode; the selected sort mode SHALL NOT be persisted to Storage.

---

### Requirement 10: Task Persistence

**User Story:** As a user, I want my tasks to be saved automatically so that I do not lose them when I close or refresh the browser.

#### Acceptance Criteria

1. WHEN the Dashboard loads, THE TodoList_Widget SHALL retrieve the task list from Storage and render all stored Tasks.
2. WHEN the Dashboard loads and no task list exists in Storage, THE TodoList_Widget SHALL render an empty list with a message indicating that no tasks have been added yet.
3. WHEN any add, edit, delete, or completion-toggle operation completes, THE Dashboard SHALL persist the updated task list to Storage.
4. IF Storage is unavailable or returns an error during Dashboard load, THEN THE TodoList_Widget SHALL render an empty list with a message indicating that tasks could not be loaded.
5. IF Storage is unavailable or returns an error when persisting the task list, THEN THE Dashboard SHALL display an error message indicating that the task could not be saved, and the task list displayed in the UI SHALL remain unchanged.

---

### Requirement 11: Quick Links Management

**User Story:** As a user, I want to save and launch my favorite websites from the dashboard so that I can access them with a single click.

#### Acceptance Criteria

1. WHEN the user submits a non-empty, non-whitespace-only label and a valid URL via the quick-link input form, and the total stored link count is fewer than 20, THE QuickLinks_Widget SHALL add a new Link and persist the updated link list to Storage.
2. WHEN the user activates a Link button, THE Dashboard SHALL open the associated URL in a new browser tab.
3. WHEN the user activates the delete control on a Link, THE QuickLinks_Widget SHALL permanently remove that Link and persist the updated link list to Storage.
4. IF the user submits a URL that does not begin with `http://` or `https://`, THEN THE QuickLinks_Widget SHALL display a validation error and SHALL NOT add the Link.
5. IF the user submits an empty or whitespace-only label or an empty or whitespace-only URL, THEN THE QuickLinks_Widget SHALL display a validation error and SHALL NOT add the Link.
6. WHEN the Dashboard loads, THE QuickLinks_Widget SHALL retrieve and render all stored Links.
7. WHEN no Links are stored, THE QuickLinks_Widget SHALL display a message indicating that no quick links have been added yet.

---

### Requirement 12: Light / Dark Mode Toggle

**User Story:** As a user, I want to switch between light and dark color schemes so that the dashboard is comfortable to use in different lighting conditions.

#### Acceptance Criteria

1. THE Dashboard SHALL provide a toggle control that switches the Theme between `light` and `dark`.
2. WHEN the user activates the theme toggle, THE Dashboard SHALL apply the selected Theme to all widgets within 100 milliseconds by setting a `data-theme` attribute on the root `<html>` element to the new Theme value, without a page reload.
3. WHEN the Theme is changed, THE Dashboard SHALL persist the selected Theme value to `localStorage` under a dedicated theme key.
4. IF `localStorage` is unavailable or returns an error when persisting the Theme, THEN THE Dashboard SHALL display an error message and retain the selected Theme for the current session without crashing.
5. WHEN the Dashboard loads and a Theme value exists in `localStorage`, THE Dashboard SHALL set the `data-theme` attribute on the root `<html>` element to the stored Theme value before any widget content becomes visible.
6. WHEN the Dashboard loads and no Theme value exists in `localStorage`, THE Dashboard SHALL apply the `light` Theme as the default by setting `data-theme="light"` on the root `<html>` element.

---

### Requirement 13: Single-File Architecture

**User Story:** As a developer, I want the application to follow a strict single-file-per-type structure so that the codebase stays simple and maintainable.

#### Acceptance Criteria

1. THE Dashboard SHALL be implemented using exactly one HTML file (`index.html`), one CSS file (`css/style.css`), and one JavaScript file (`js/script.js`).
2. THE Dashboard SHALL load and function correctly when opened directly in a browser as a local file (i.e., via `file://` protocol) without a server.
3. THE Dashboard SHALL produce no JavaScript console errors during normal operation in Chrome, Firefox, Edge, and Safari.

---

### Requirement 14: Responsive and Accessible Layout

**User Story:** As a user, I want the dashboard to be readable and usable on different screen sizes and with keyboard navigation, so that I can use it comfortably on any device.

#### Acceptance Criteria

1. THE Dashboard SHALL render all widgets without horizontal overflow on viewport widths between 320px and 1920px.
2. THE Dashboard SHALL maintain readable typography by using a minimum font size of 14px for body text and 18px for headings.
3. THE Dashboard SHALL ensure all interactive controls (buttons, inputs, checkboxes) are reachable and operable using keyboard Tab navigation and Enter/Space activation.
4. THE Dashboard SHALL provide sufficient color contrast between foreground text and background in both the `light` and `dark` themes, meeting WCAG 2.1 AA contrast ratio minimums (4.5:1 for normal text, 3:1 for large text).
