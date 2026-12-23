/* MeetingMemo — Create Meeting / Live Notes capture screen. */
(function (root) {
  'use strict';

  const MM = root.MM || (root.MM = {});
  MM.screens = MM.screens || {};
  const ui = MM.ui;
  const esc = ui.esc;
  const icon = ui.icon;
  const data = MM.data;

  function parsePreview(store, live) {
    return MM.parser.parse({
      rawNotes: live.notes || '',
      meetingId: 'preview',
      participants: store.participants(),
      referenceDate: data.parseISODate(live.date) || new Date(),
    });
  }

  function renderPreviewInner(store, live) {
    const result = parsePreview(store, live);
    const people = store.participants();
    if (!result.decisions.length && !result.actionItems.length && !result.deadlines.length) {
      return `<div class="preview-empty">${icon('sparkles', 22)}
        <p><strong>Auto-parse preview</strong> appears here as you type.</p>
        <p class="muted small">Try <code>Decision:</code>, <code>Action: @Name ... by tomorrow</code>, or <code>Deadline:</code>.</p>
      </div>`;
    }
    const section = (title, tone, items, bodyFn) => items.length ? `
      <div class="preview-section">
        <div class="preview-heading">${ui.badge(`${items.length} ${title}`, tone)}</div>
        <ul class="preview-list">${items.map(bodyFn).join('')}</ul>
      </div>` : '';

    return `<div class="preview-grid">
      ${section('Decisions', 'decision', result.decisions, (d) => `<li>${esc(d.text)}</li>`)}
      ${section('Action Items', 'action', result.actionItems, (a) => {
        const owner = people.find((p) => p.id === a.assigneeId);
        return `<li><span>${esc(a.title)}</span><span class="preview-meta">${owner ? `@${esc(owner.name.split(' ')[0])}` : 'Unassigned'}${a.dueDate ? ` · ${esc(data.formatDate(data.parseISODate(a.dueDate), 'dayMonth'))}` : ''}</span></li>`;
      })}
      ${section('Deadlines', 'deadline', result.deadlines, (d) => `<li><span>${esc(d.label)}</span><span class="preview-meta">${esc(data.formatDate(data.parseISODate(d.dueDate), 'dayMonth'))}</span></li>`)}
    </div>`;
  }

  function render(store, uiState) {
    const live = uiState.live;
    if (live.selectedIds === null) live.selectedIds = new Set(store.participants().map((p) => p.id));
    const people = store.participants();
    const cues = [
      { label: 'Decision:', icon: 'decision', cue: 'Decision: ', cls: 'cue-decision' },
      { label: 'Action:', icon: 'action', cue: 'Action: ', cls: 'cue-action' },
      { label: 'Deadline:', icon: 'calendar', cue: 'Deadline: ', cls: 'cue-deadline' },
      ...people.slice(0, 2).map((p) => ({ label: `@${p.name.split(' ')[0]}`, cue: `@${p.name.split(' ')[0]} `, cls: '' })),
      { label: 'by tomorrow', cue: 'by tomorrow', cls: '' },
      { label: 'by next Friday', cue: 'by next Friday', cls: '' },
      { label: 'due 3 days ago', cue: 'due 3 days ago', cls: '' },
    ];

    return `<div class="screen-inner live-screen">
      <div class="live-timer-card card">
        <div class="timer-icon ${live.isRecording ? 'recording' : ''}">${icon(live.isRecording ? 'mic' : 'mic', 24)}</div>
        <div class="timer-info">
          <div class="timer-value" id="live-timer">${esc(data.formatDuration(live.durationSeconds))}</div>
          <div class="timer-caption ${live.isRecording ? 'text-danger' : ''}">${live.isRecording
            ? 'Session timer running · offline note capture'
            : live.durationSeconds > 0 ? 'Timer paused' : 'Start timer to track meeting duration'}</div>
        </div>
        ${live.durationSeconds > 0 ? `<button class="icon-btn" data-action="live-reset-timer" title="Reset timer">${icon('reset', 20)}</button>` : ''}
        <button class="btn ${live.isRecording ? 'btn-danger' : 'btn-secondary'}" data-action="live-toggle-recording">
          ${icon(live.isRecording ? 'pause' : 'play', 17)}<span>${live.isRecording ? 'Pause' : 'Start'}</span>
        </button>
      </div>

      <div class="form-grid">
        <label class="field"><span>Meeting title</span>
          <input id="live-title" type="text" placeholder="e.g. Weekly Product Sync" value="${esc(live.title)}" data-input-action="live-title" />
        </label>
        <label class="field"><span>Meeting date</span>
          <input id="live-date" type="date" value="${esc(live.date)}" data-change-action="live-date" />
        </label>
      </div>

      <div class="live-block">
        <div class="section-kicker">PARTICIPANTS <span class="muted">· used to auto-assign @mentions</span></div>
        <div class="participant-picker">${people.length ? people.map((p) => {
          const selected = live.selectedIds.has(p.id);
          return `<button class="person-chip ${selected ? 'selected' : ''}" data-action="live-toggle-person" data-id="${esc(p.id)}" aria-pressed="${selected}">
            ${ui.avatar(p, 22)}<span>${esc(p.name.split(' ')[0])}</span>${selected ? icon('check', 13) : ''}
          </button>`;
        }).join('') : '<p class="muted small">No team members yet. Add people in Settings to enable auto-assignment.</p>'}</div>
      </div>

      <div class="live-block">
        <div class="section-kicker">QUICK CUES</div>
        <div class="cue-row">${cues.map((c) => `<button class="cue-chip ${c.cls}" data-action="live-cue" data-cue="${esc(c.cue)}">${c.icon ? icon(c.icon, 14) : ''}${esc(c.label)}</button>`).join('')}</div>
      </div>

      <label class="field"><span>Live meeting notes</span>
        <textarea id="live-notes" rows="9" data-input-action="live-notes" spellcheck="false" placeholder="Example:&#10;Decision: Ship offline mode first&#10;Action: @Priya prepare test build by tomorrow&#10;Deadline: Beta freeze next Friday">${esc(live.notes)}</textarea>
      </label>

      <div class="preview-card card" id="live-preview">
        <div class="preview-title">${icon('sparkles', 17)} Auto-Parse Preview</div>
        <div id="live-preview-body">${renderPreviewInner(store, live)}</div>
      </div>

      <div class="live-actions">
        <button class="btn btn-text" data-action="back">Cancel</button>
        <button class="btn btn-primary btn-lg" data-action="live-save">${icon('sparkles', 18)} Save &amp; Parse Meeting</button>
      </div>
    </div>`;
  }

  function updatePreview(store) {
    const body = document.getElementById('live-preview-body');
    if (body) body.innerHTML = renderPreviewInner(store, MM.app.uiState.live);
  }

  function startTimer() {
    const live = MM.app.uiState.live;
    MM.app.stopLiveTimer();
    live.isRecording = true;
    live.hadRecordingSession = true;
    live.timerHandle = setInterval(() => {
      live.durationSeconds += 1;
      const el = document.getElementById('live-timer');
      if (el) el.textContent = data.formatDuration(live.durationSeconds);
    }, 1000);
    MM.app.render();
  }

  function mount() {
    const live = MM.app.uiState.live;
    if (live.isRecording) {
      if (live.timerHandle) clearInterval(live.timerHandle);
      live.timerHandle = setInterval(() => {
        live.durationSeconds += 1;
        const el = document.getElementById('live-timer');
        if (el) el.textContent = data.formatDuration(live.durationSeconds);
      }, 1000);
    }
  }

  function register() {
    MM.app.registerActions({
      'live-title': (el) => { MM.app.uiState.live.title = el.value; },
      'live-date': (el) => {
        MM.app.uiState.live.date = el.value;
        updatePreview(MM.app.store);
      },
      'live-notes': (el) => {
        MM.app.uiState.live.notes = el.value;
        updatePreview(MM.app.store);
      },
      'live-toggle-person': (el) => {
        const ids = MM.app.uiState.live.selectedIds;
        if (!ids) return;
        if (ids.has(el.dataset.id)) ids.delete(el.dataset.id);
        else ids.add(el.dataset.id);
        MM.app.render();
      },
      'live-cue': (el) => {
        const field = document.getElementById('live-notes');
        if (!field) return;
        const cue = el.dataset.cue || '';
        const start = field.selectionStart ?? field.value.length;
        const end = field.selectionEnd ?? field.value.length;
        const needsNewline = start > 0 && field.value[start - 1] !== '\n' && cue.endsWith(': ');
        const insert = needsNewline ? `\n${cue}` : cue;
        field.value = field.value.slice(0, start) + insert + field.value.slice(end);
        const pos = start + insert.length;
        field.focus();
        field.setSelectionRange(pos, pos);
        MM.app.uiState.live.notes = field.value;
        updatePreview(MM.app.store);
      },
      'live-toggle-recording': () => {
        const live = MM.app.uiState.live;
        if (live.isRecording) {
          MM.app.stopLiveTimer();
          MM.app.render();
        } else {
          startTimer();
        }
      },
      'live-reset-timer': () => {
        MM.app.stopLiveTimer();
        MM.app.uiState.live.durationSeconds = 0;
        MM.app.render();
      },
      'live-save': () => {
        const live = MM.app.uiState.live;
        const title = live.title.trim();
        const notes = live.notes.trim();
        if (!title && !notes) {
          ui.toast('Add a meeting title or some notes before saving.', 'error');
          return;
        }
        MM.app.stopLiveTimer();
        const meeting = MM.app.store.createMeetingWithNotes({
          title: title || 'Live Meeting Session',
          date: data.parseISODate(live.date) || new Date(),
          durationSeconds: live.durationSeconds,
          participantIds: Array.from(live.selectedIds || []),
          rawNotes: live.notes,
          hadRecordingSession: live.hadRecordingSession,
        });
        const parsed = MM.parser.parse({
          rawNotes: live.notes,
          meetingId: meeting.id,
          participants: MM.app.store.participants(),
        });
        ui.toast(`Saved · ${parsed.decisions.length} decisions, ${parsed.actionItems.length} actions, ${parsed.deadlines.length} deadlines`);
        MM.app.openDetail(meeting.id, 'decisions');
      },
    });
  }

  MM.screens.live = { render, mount, register };
})(typeof window !== 'undefined' ? window : globalThis);
