/* MeetingMemo — Meetings archive and structured Meeting Detail screens. */
(function (root) {
  'use strict';

  const MM = root.MM || (root.MM = {});
  MM.screens = MM.screens || {};
  const ui = MM.ui;
  const esc = ui.esc;
  const icon = ui.icon;
  const data = MM.data;

  function renderMeetingList(store, uiState) {
    const query = uiState.meetingsQuery.trim().toLowerCase();
    const filter = uiState.meetingsFilter;
    const filtered = store.meetings().filter((meeting) => {
      if (filter === 'recorded' && !meeting.hadRecordingSession) return false;
      if (filter === 'emailed' && !meeting.summarySentAt) return false;
      if (filter === 'needsSummary' && meeting.summarySentAt) return false;
      if (!query) return true;
      const titleHit = meeting.title.toLowerCase().includes(query);
      const notesHit = String(meeting.rawNotes || '').toLowerCase().includes(query);
      const attendeeHit = store.participantsForMeeting(meeting)
        .some((p) => p.name.toLowerCase().includes(query));
      return titleHit || notesHit || attendeeHit;
    });

    if (!filtered.length) {
      return ui.emptyState(
        'meetings',
        store.meetings().length ? 'No matching meetings' : 'No meetings yet',
        store.meetings().length
          ? 'Try a different search term or filter.'
          : 'Start a live session to capture notes and auto-extract decisions, actions, and deadlines.',
        store.meetings().length ? null : 'Create Meeting',
        'data-action="open-live"'
      );
    }

    return filtered.map((meeting) => {
      const attendees = store.participantsForMeeting(meeting);
      const decisions = store.decisionsForMeeting(meeting.id).length;
      const actions = store.actionItemsForMeeting(meeting.id);
      const open = actions.filter((a) => !a.isCompleted).length;
      const deadlines = store.deadlinesForMeeting(meeting.id).length;
      return `<article class="card meeting-card" data-action="open-meeting" data-id="${esc(meeting.id)}" tabindex="0">
        <div class="card-top">
          <div class="meeting-title-row">
            <h3>${esc(meeting.title)}</h3>
            <div class="meeting-flags">
              ${meeting.hadRecordingSession ? `<span class="flag-icon" title="Live session recorded">${icon('mic', 15)}</span>` : ''}
              ${meeting.summarySentAt ? `<span class="flag-icon flag-done" title="Summary sent">${icon('check', 16)}</span>` : ''}
            </div>
          </div>
          <div class="meta-row">
            <span>${icon('calendar', 14)} ${esc(data.formatDate(MM.services.asDate(meeting.date), 'long'))}</span>
            ${meeting.durationSeconds > 0 ? `<span>${icon('timer', 14)} ${esc(data.formatDurationCompact(meeting.durationSeconds))}</span>` : ''}
          </div>
        </div>
        <div class="badge-row">
          ${ui.badge(`${decisions} Decisions`, 'decision', 'decision')}
          ${ui.badge(open ? `${actions.length} Actions · ${open} open` : `${actions.length} Actions`, 'action', 'action')}
          ${ui.badge(`${deadlines} Deadlines`, 'deadline', 'calendar')}
        </div>
        <div class="card-bottom">
          ${ui.avatarStack(attendees, 28)}
          <button class="icon-btn icon-btn-sm" data-action="meeting-email" data-id="${esc(meeting.id)}" title="Email summary" aria-label="Email summary">${icon('email', 18)}</button>
        </div>
      </article>`;
    }).join('');
  }

  function renderMeetings(store, uiState) {
    const chips = [
      { key: 'all', label: 'All' },
      { key: 'recorded', label: 'Recorded' },
      { key: 'emailed', label: 'Summary Sent' },
      { key: 'needsSummary', label: 'Needs Summary' },
    ];
    return `<div class="screen-inner">
      <div class="screen-lead">
        <div><h1>Meetings</h1><p class="muted">Your captured sessions, auto-separated into decisions, actions and deadlines.</p></div>
        <button class="btn btn-primary" data-action="open-live">${icon('add', 18)}<span>Create Meeting</span></button>
      </div>
      <div class="search-row">
        <div class="search-box">${icon('search', 18)}
          <input id="meetings-search" type="search" data-input-action="meetings-search" placeholder="Search meetings, notes or attendees" value="${esc(uiState.meetingsQuery)}" aria-label="Search meetings" />
        </div>
      </div>
      <div class="chip-row">${chips.map((chip) => `
        <button class="chip ${uiState.meetingsFilter === chip.key ? 'selected' : ''}" data-action="meetings-filter" data-filter="${chip.key}">${chip.label}</button>
      `).join('')}</div>
      <div id="meetings-list" class="card-list">${renderMeetingList(store, uiState)}</div>
    </div>`;
  }

  function actionCard(item, store) {
    const owner = item.assigneeId ? store.participantById(item.assigneeId) : null;
    const priorityTone = item.priority === 'high' ? 'overdue' : item.priority === 'low' ? 'done' : 'action';
    return `<div class="item-card ${item.isCompleted ? 'is-completed' : ''}">
      <button class="check-btn ${item.isCompleted ? 'checked' : ''}" data-action="toggle-action" data-id="${esc(item.id)}" aria-label="Toggle complete">${item.isCompleted ? icon('check', 15) : ''}</button>
      <div class="item-main" data-action="edit-action" data-id="${esc(item.id)}">
        <div class="item-title">${esc(item.title)}</div>
        <div class="badge-row">
          ${ui.badge(owner ? owner.name : 'Unassigned', 'neutral', 'person')}
          <span class="badge badge-${priorityTone}">${esc(item.priority)} priority</span>
          ${ui.dueBadge(item.dueDate, item.isCompleted)}
        </div>
      </div>
      <button class="icon-btn icon-btn-sm" data-action="edit-action" data-id="${esc(item.id)}" title="Edit">${icon('edit', 17)}</button>
      <button class="icon-btn icon-btn-sm danger-hover" data-action="delete-action" data-id="${esc(item.id)}" title="Delete">${icon('delete', 17)}</button>
    </div>`;
  }

  function deadlineCard(item, store) {
    const meeting = item.meetingId ? store.meetingById(item.meetingId) : null;
    return `<div class="item-card ${item.isCompleted ? 'is-completed' : ''}">
      <button class="check-btn ${item.isCompleted ? 'checked' : ''}" data-action="toggle-deadline" data-id="${esc(item.id)}" aria-label="Toggle complete">${item.isCompleted ? icon('check', 15) : ''}</button>
      <div class="item-main" data-action="edit-deadline" data-id="${esc(item.id)}">
        <div class="item-title">${esc(item.label)}</div>
        <div class="meta-row small">
          <span>${icon('calendar', 13)} ${esc(data.formatDate(MM.services.asDate(item.dueDate), 'long'))}</span>
          ${meeting ? `<span>${icon('meetings', 13)} ${esc(meeting.title)}</span>` : ''}
        </div>
      </div>
      ${ui.dueBadge(item.dueDate, item.isCompleted)}
      <button class="icon-btn icon-btn-sm" data-action="edit-deadline" data-id="${esc(item.id)}" title="Edit">${icon('edit', 17)}</button>
      <button class="icon-btn icon-btn-sm danger-hover" data-action="delete-deadline" data-id="${esc(item.id)}" title="Delete">${icon('delete', 17)}</button>
    </div>`;
  }

  function renderDetail(store, uiState) {
    const meeting = store.meetingById(uiState.meetingId);
    if (!meeting) {
      return `<div class="screen-inner">${ui.emptyState('meetings', 'Meeting not found', 'This meeting may have been deleted.')}</div>`;
    }
    const attendees = store.participantsForMeeting(meeting);
    const decisions = store.decisionsForMeeting(meeting.id);
    const actions = store.actionItemsForMeeting(meeting.id);
    const deadlines = store.deadlinesForMeeting(meeting.id);
    const tabs = [
      { key: 'decisions', label: 'Decisions', count: decisions.length },
      { key: 'actions', label: 'Action Items', count: actions.length },
      { key: 'deadlines', label: 'Deadlines', count: deadlines.length },
      { key: 'notes', label: 'Raw Notes', count: null },
    ];
    let tabBody = '';
    if (uiState.detailTab === 'decisions') {
      tabBody = `<div class="section-toolbar"><span class="muted small">${decisions.length} decision${decisions.length === 1 ? '' : 's'} captured</span>
        <button class="btn btn-outline btn-sm" data-action="add-decision">${icon('add', 16)} Add Decision</button></div>
        ${decisions.length ? `<div class="card-list">${decisions.map((d) => `
          <div class="item-card">
            <span class="lead-icon lead-decision">${icon('decision', 18)}</span>
            <div class="item-main"><div class="item-title">${esc(d.text)}</div></div>
            <button class="icon-btn icon-btn-sm" data-action="edit-decision" data-id="${esc(d.id)}" title="Edit">${icon('edit', 17)}</button>
            <button class="icon-btn icon-btn-sm danger-hover" data-action="delete-decision" data-id="${esc(d.id)}" title="Delete">${icon('delete', 17)}</button>
          </div>`).join('')}</div>`
          : ui.emptyState('decision', 'No decisions captured', 'Add one manually or tag a line with "Decision:" in Raw Notes.')}`;
    } else if (uiState.detailTab === 'actions') {
      tabBody = `<div class="section-toolbar"><span class="muted small">${actions.length} action${actions.length === 1 ? '' : 's'} · ${actions.filter((a) => !a.isCompleted).length} open</span>
        <button class="btn btn-outline btn-sm" data-action="add-action">${icon('add', 16)} Add Action Item</button></div>
        ${actions.length ? `<div class="card-list">${actions.map((a) => actionCard(a, store)).join('')}</div>`
          : ui.emptyState('action', 'No action items', 'Add a task or use "Action: @Name ..." in Raw Notes.')}`;
    } else if (uiState.detailTab === 'deadlines') {
      tabBody = `<div class="section-toolbar"><span class="muted small">${deadlines.length} deadline${deadlines.length === 1 ? '' : 's'}</span>
        <button class="btn btn-outline btn-sm" data-action="add-deadline">${icon('add', 16)} Add Deadline</button></div>
        ${deadlines.length ? `<div class="card-list">${deadlines.map((d) => deadlineCard(d, store)).join('')}</div>`
          : ui.emptyState('calendar', 'No deadlines recorded', 'Add a milestone or tag a line with "Deadline:" in Raw Notes.')}`;
    } else {
      tabBody = `<div class="notes-editor">
        <label class="field"><span>Raw meeting notes</span>
          <textarea id="raw-notes-input" rows="12" placeholder="Use Decision:, Action: @Name ..., or Deadline: cues.">${esc(meeting.rawNotes || '')}</textarea>
        </label>
        <p class="muted small">Re-parsing replaces the decisions, action items and deadlines for this meeting with the parsed contents of these notes.</p>
        <div class="inline-actions">
          <button class="btn btn-secondary" data-action="save-raw-notes">${icon('check', 17)} Save Notes</button>
          <button class="btn btn-primary" data-action="reparse-raw-notes">${icon('sparkles', 17)} Re-parse Notes</button>
        </div>
      </div>`;
    }

    return `<div class="screen-inner">
      <div class="detail-hero card">
        <div class="detail-hero-top">
          <div>
            <div class="eyebrow">${icon('calendar', 14)} ${esc(data.formatDate(MM.services.asDate(meeting.date), 'long'))}
              ${meeting.durationSeconds > 0 ? `<span class="dot">·</span>${icon('timer', 14)} ${esc(data.formatDurationCompact(meeting.durationSeconds))}` : ''}
              ${meeting.hadRecordingSession ? `<span class="dot">·</span>${icon('mic', 14)} Live session` : ''}
            </div>
            <h1>${esc(meeting.title)}</h1>
          </div>
          <div class="inline-actions">
            ${meeting.summarySentAt ? ui.badge('Summary Sent', 'done', 'check') : ''}
            <button class="btn btn-secondary btn-sm" data-action="rename-meeting">${icon('edit', 16)} Rename</button>
            <button class="btn btn-primary btn-sm" data-action="detail-email">${icon('email', 16)} Email Summary</button>
            <button class="icon-btn danger-hover" data-action="delete-meeting" title="Delete meeting">${icon('delete', 19)}</button>
          </div>
        </div>
        <div class="detail-hero-bottom">
          ${ui.avatarStack(attendees, 30)}
          <span class="muted small">${attendees.map((p) => esc(p.name)).join(', ') || 'No attendees linked'}</span>
        </div>
      </div>
      <div class="sub-tabs" role="tablist">${tabs.map((t) => `
        <button class="sub-tab ${uiState.detailTab === t.key ? 'active' : ''}" role="tab" aria-selected="${uiState.detailTab === t.key}" data-action="detail-tab" data-tab="${t.key}">
          ${t.label}${t.count !== null ? `<span class="tab-count">${t.count}</span>` : ''}
        </button>`).join('')}</div>
      <div class="tab-panel">${tabBody}</div>
    </div>`;
  }

  function register() {
    MM.app.registerActions({
      'meetings-filter': (el) => {
        MM.app.uiState.meetingsFilter = el.dataset.filter;
        MM.app.render();
      },
      'meetings-search': (el) => {
        MM.app.uiState.meetingsQuery = el.value;
        const list = document.getElementById('meetings-list');
        if (list) list.innerHTML = renderMeetingList(MM.app.store, MM.app.uiState);
      },
      'open-meeting': (el) => MM.app.openDetail(el.dataset.id),
      'meeting-email': (el) => MM.app.openEmailSummary(el.dataset.id),
      'detail-tab': (el) => {
        MM.app.uiState.detailTab = el.dataset.tab;
        MM.app.render();
      },
      'detail-email': () => MM.app.openEmailSummary(MM.app.uiState.meetingId),
      'add-decision': async () => {
        const text = await MM.app.promptText({
          title: 'Add Decision', label: 'Decision', hint: 'e.g. Approved Q4 launch scope',
        });
        if (text) { MM.app.store.addDecision(MM.app.uiState.meetingId, text); ui.toast('Decision added'); }
      },
      'edit-decision': async (el) => {
        const item = MM.app.store.decisions().find((d) => d.id === el.dataset.id);
        if (!item) return;
        const text = await MM.app.promptText({ title: 'Edit Decision', label: 'Decision', value: item.text });
        if (text) { MM.app.store.updateDecision(item.id, text); ui.toast('Decision updated'); }
      },
      'delete-decision': async (el) => {
        const item = MM.app.store.decisions().find((d) => d.id === el.dataset.id);
        if (!item) return;
        if (await ui.confirm({ title: 'Delete decision?', message: item.text, confirmLabel: 'Delete', danger: true })) {
          MM.app.store.deleteDecision(item.id);
          ui.toast('Decision deleted');
        }
      },
      'toggle-action': (el) => MM.app.store.toggleActionItem(el.dataset.id),
      'add-action': () => MM.app.openActionEditor({ meetingId: MM.app.uiState.meetingId }),
      'edit-action': (el) => {
        const item = MM.app.store.actionItems().find((a) => a.id === el.dataset.id);
        if (item) MM.app.openActionEditor({ existing: item });
      },
      'delete-action': async (el) => {
        const item = MM.app.store.actionItems().find((a) => a.id === el.dataset.id);
        if (!item) return;
        if (await ui.confirm({ title: 'Delete action item?', message: item.title, confirmLabel: 'Delete', danger: true })) {
          MM.app.store.deleteActionItem(item.id);
          ui.toast('Action item deleted');
        }
      },
      'toggle-deadline': (el) => MM.app.store.toggleDeadline(el.dataset.id),
      'add-deadline': () => MM.app.openDeadlineEditor({ meetingId: MM.app.uiState.meetingId }),
      'edit-deadline': (el) => {
        const item = MM.app.store.deadlines().find((d) => d.id === el.dataset.id);
        if (item) MM.app.openDeadlineEditor({ existing: item });
      },
      'delete-deadline': async (el) => {
        const item = MM.app.store.deadlines().find((d) => d.id === el.dataset.id);
        if (!item) return;
        if (await ui.confirm({ title: 'Delete deadline?', message: item.label, confirmLabel: 'Delete', danger: true })) {
          MM.app.store.deleteDeadline(item.id);
          ui.toast('Deadline deleted');
        }
      },
      'save-raw-notes': () => {
        const field = document.getElementById('raw-notes-input');
        if (!field) return;
        MM.app.store.updateMeeting(MM.app.uiState.meetingId, { rawNotes: field.value });
        ui.toast('Raw notes saved');
      },
      'reparse-raw-notes': async () => {
        const field = document.getElementById('raw-notes-input');
        if (!field) return;
        const ok = await ui.confirm({
          title: 'Re-parse raw notes?',
          message: 'This replaces the meeting\'s Decisions, Action Items and Deadlines with items parsed from the raw notes.',
          confirmLabel: 'Re-parse',
        });
        if (!ok) return;
        const result = MM.app.store.reparseMeeting(MM.app.uiState.meetingId, field.value);
        ui.toast(`Parsed ${result.decisions.length} decisions, ${result.actionItems.length} actions, ${result.deadlines.length} deadlines`);
      },
      'rename-meeting': async () => {
        const meeting = MM.app.store.meetingById(MM.app.uiState.meetingId);
        if (!meeting) return;
        const title = await MM.app.promptText({ title: 'Rename Meeting', label: 'Title', value: meeting.title });
        if (title) { MM.app.store.updateMeeting(meeting.id, { title }); ui.toast('Meeting renamed'); }
      },
      'delete-meeting': async () => {
        const meeting = MM.app.store.meetingById(MM.app.uiState.meetingId);
        if (!meeting) return;
        const ok = await ui.confirm({
          title: 'Delete meeting?',
          message: `Remove "${meeting.title}" along with its decisions, action items and deadlines?`,
          confirmLabel: 'Delete',
          danger: true,
        });
        if (ok) {
          MM.app.store.deleteMeeting(meeting.id);
          MM.app.navigate('meetings');
          ui.toast('Meeting deleted');
        }
      },
    });
  }

  MM.screens.meetings = { render: renderMeetings, mount: () => {}, register };
  MM.screens.detail = { render: renderDetail, mount: () => {} };
})(typeof window !== 'undefined' ? window : globalThis);
