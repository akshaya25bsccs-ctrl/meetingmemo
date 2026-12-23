/* MeetingMemo — cross-meeting Follow-Up Tracker tab. */
(function (root) {
  'use strict';

  const MM = root.MM || (root.MM = {});
  MM.screens = MM.screens || {};
  const ui = MM.ui;
  const esc = ui.esc;
  const icon = ui.icon;
  const data = MM.data;

  function entryCard(entry) {
    const item = entry.item;
    return `<div class="item-card followup-card">
      <button class="check-btn" data-action="toggle-action" data-id="${esc(item.id)}" title="Mark as done" aria-label="Mark as done"></button>
      <div class="item-main" data-action="edit-action" data-id="${esc(item.id)}">
        <div class="item-title">${esc(item.title)}</div>
        <div class="meta-row small">
          <span>${icon('meetings', 13)} ${esc(entry.meeting?.title || 'Unlinked meeting')}</span>
          <span>${icon('calendar', 13)} ${esc(data.formatDate(MM.services.asDate(item.dueDate), 'dayMonth'))}</span>
          <span>${icon('person', 13)} ${esc(entry.assignee?.name || 'Unassigned')}</span>
        </div>
      </div>
      <div class="followup-right">
        ${ui.dueBadge(item.dueDate, false)}
        ${entry.isOverdue ? ui.badge(`Open ${entry.ageDays}d`, 'overdue') : ''}
        <button class="icon-btn icon-btn-sm" data-action="edit-action" data-id="${esc(item.id)}" title="Edit">${icon('edit', 17)}</button>
      </div>
    </div>`;
  }

  function render(store, uiState) {
    const stats = store.stats();
    const allEntries = store.pendingFollowUps();
    const filter = uiState.followupFilter;
    const group = uiState.followupGroup;

    const entries = allEntries.filter((entry) => {
      if (filter === 'overdue') return entry.isOverdue;
      if (filter === 'today') return entry.daysUntilDue === 0;
      if (filter === 'upcoming') return !entry.isOverdue && entry.daysUntilDue !== 0;
      return true;
    });

    const groups = group === 'meeting' ? MM.services.groupByMeeting(entries)
      : group === 'assignee' ? MM.services.groupByAssignee(entries)
      : [{ key: null, items: entries }];

    const filters = [
      { key: 'all', label: `All (${allEntries.length})` },
      { key: 'overdue', label: `Overdue (${stats.overdueActions})` },
      { key: 'today', label: `Due Today (${stats.dueTodayActions})` },
      { key: 'upcoming', label: 'Upcoming' },
    ];

    return `<div class="screen-inner">
      <div class="screen-lead">
        <div><h1>Follow-Up</h1><p class="muted">Commitments from past meetings that still need attention.</p></div>
        <button class="btn btn-outline btn-sm" data-action="add-followup-action">${icon('add', 17)} Add Action</button>
      </div>
      <div class="metric-grid">
        ${ui.metricCard('Pending', stats.pendingActions, 'action', 'action')}
        ${ui.metricCard('Overdue', stats.overdueActions, 'overdue', 'warn')}
        ${ui.metricCard('Due Today', stats.dueTodayActions, 'today', 'calendar')}
        ${ui.metricCard('Completion', `${Math.round(stats.completionRate * 100)}%`, 'done', 'chart')}
      </div>
      <div class="controls-row">
        <div class="chip-row">${filters.map((f) => `
          <button class="chip ${filter === f.key ? 'selected' : ''}" data-action="followup-filter" data-filter="${f.key}">${f.label}</button>
        `).join('')}</div>
        <div class="segmented" role="group" aria-label="Group by">
          ${[['meeting', 'By Meeting'], ['assignee', 'By Assignee'], ['flat', 'Flat']].map(([key, label]) => `
            <button class="segment ${group === key ? 'active' : ''}" data-action="followup-group" data-group="${key}">${label}</button>
          `).join('')}
        </div>
      </div>
      ${entries.length ? groups.map((grp) => `
        <section class="group-section">
          <div class="group-heading">
            ${group === 'assignee' ? ui.avatar(store.participants().find((p) => p.name === grp.key), 26) : icon('meetings', 16)}
            <h2>${esc(grp.key || 'Pending commitments')}</h2>
            <span class="count-pill">${grp.items.length}</span>
          </div>
          <div class="card-list">${grp.items.map(entryCard).join('')}</div>
        </section>`).join('')
        : ui.emptyState('followup', 'All caught up', 'No pending commitments match this filter.')}
    </div>`;
  }

  function register() {
    MM.app.registerActions({
      'followup-filter': (el) => { MM.app.uiState.followupFilter = el.dataset.filter; MM.app.render(); },
      'followup-group': (el) => { MM.app.uiState.followupGroup = el.dataset.group; MM.app.render(); },
      'add-followup-action': () => MM.app.openActionEditor({}),
    });
  }

  MM.screens.followup = { render, mount: () => {}, register };
})(typeof window !== 'undefined' ? window : globalThis);
