/* MeetingMemo — Deadlines tab. */
(function (root) {
  'use strict';

  const MM = root.MM || (root.MM = {});
  MM.screens = MM.screens || {};
  const ui = MM.ui;
  const esc = ui.esc;
  const icon = ui.icon;
  const data = MM.data;

  function deadlineRow(item, store) {
    const meeting = item.meetingId ? store.meetingById(item.meetingId) : null;
    const linked = item.linkedActionItemId
      ? store.actionItems().find((a) => a.id === item.linkedActionItemId)
      : null;
    const owner = linked?.assigneeId ? store.participantById(linked.assigneeId) : null;
    return `<div class="item-card ${item.isCompleted ? 'is-completed' : ''}">
      <button class="check-btn ${item.isCompleted ? 'checked' : ''}" data-action="toggle-deadline" data-id="${esc(item.id)}" aria-label="Toggle complete">${item.isCompleted ? icon('check', 15) : ''}</button>
      <div class="item-main" data-action="edit-deadline" data-id="${esc(item.id)}">
        <div class="item-title">${esc(item.label)}</div>
        <div class="meta-row small">
          <span>${icon('calendar', 13)} ${esc(data.formatDate(MM.services.asDate(item.dueDate), 'long'))}</span>
          ${meeting ? `<span>${icon('meetings', 13)} ${esc(meeting.title)}</span>` : ''}
        </div>
      </div>
      <div class="followup-right">
        ${ui.dueBadge(item.dueDate, item.isCompleted)}
        ${owner ? `<span class="owner-pill">${ui.avatar(owner, 22)} ${esc(owner.name.split(' ')[0])}</span>` : ''}
        <button class="icon-btn icon-btn-sm" data-action="edit-deadline" data-id="${esc(item.id)}" title="Edit">${icon('edit', 17)}</button>
        <button class="icon-btn icon-btn-sm danger-hover" data-action="delete-deadline" data-id="${esc(item.id)}" title="Delete">${icon('delete', 17)}</button>
      </div>
    </div>`;
  }

  function render(store, uiState) {
    const all = store.deadlines().slice().sort((a, b) =>
      (MM.services.asDate(a.dueDate)?.getTime() || 0) - (MM.services.asDate(b.dueDate)?.getTime() || 0));
    const stats = store.stats();
    const filter = uiState.deadlinesFilter;
    const filtered = all.filter((d) => {
      if (filter === 'open') return !d.isCompleted;
      if (filter === 'done') return d.isCompleted;
      if (filter === 'overdue') return MM.services.isOverdue(d);
      if (filter === 'upcoming') return !d.isCompleted && !MM.services.isOverdue(d);
      return true;
    });
    const filters = [
      { key: 'open', label: `Open (${stats.upcomingDeadlines + stats.overdueDeadlines})` },
      { key: 'overdue', label: `Overdue (${stats.overdueDeadlines})` },
      { key: 'upcoming', label: 'Upcoming' },
      { key: 'done', label: 'Completed' },
      { key: 'all', label: 'All' },
    ];

    return `<div class="screen-inner">
      <div class="screen-lead">
        <div><h1>Deadlines</h1><p class="muted">Milestones and due dates extracted from your meetings.</p></div>
        <button class="btn btn-primary btn-sm" data-action="add-deadline">${icon('add', 17)} Add Deadline</button>
      </div>
      <div class="metric-grid metric-grid-3">
        ${ui.metricCard('Overdue', stats.overdueDeadlines, 'overdue', 'warn')}
        ${ui.metricCard('Upcoming', stats.upcomingDeadlines, 'deadline', 'calendar')}
        ${ui.metricCard('Total Tracked', all.length, 'neutral', 'deadlines')}
      </div>
      <div class="chip-row">${filters.map((f) => `
        <button class="chip ${filter === f.key ? 'selected' : ''}" data-action="deadlines-filter" data-filter="${f.key}">${f.label}</button>
      `).join('')}</div>
      ${filtered.length ? `<div class="card-list">${filtered.map((d) => deadlineRow(d, store)).join('')}</div>`
        : ui.emptyState('deadlines', 'No deadlines here', 'Add a deadline or tag a line with "Deadline:" in your meeting notes.', 'Add Deadline', 'data-action="add-deadline"')}
    </div>`;
  }

  function register() {
    MM.app.registerActions({
      'deadlines-filter': (el) => { MM.app.uiState.deadlinesFilter = el.dataset.filter; MM.app.render(); },
      'add-deadline': () => MM.app.openDeadlineEditor({}),
    });
  }

  MM.screens.deadlines = { render, mount: () => {}, register };
})(typeof window !== 'undefined' ? window : globalThis);
