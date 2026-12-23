/* MeetingMemo — application shell, routing, theme and shared dialogs. */
(function (root) {
  'use strict';

  const MM = root.MM || (root.MM = {});
  const ui = MM.ui;
  const esc = ui.esc;
  const icon = ui.icon;

  const store = new MM.store.MeetingStore();
  const actions = {};

  const uiState = {
    tab: 'meetings',
    view: 'tabs', // 'tabs' | 'live' | 'detail'
    meetingId: null,
    detailTab: 'decisions',
    meetingsQuery: '',
    meetingsFilter: 'all',
    followupFilter: 'all',
    followupGroup: 'meeting',
    deadlinesFilter: 'open',
    live: {
      title: '',
      notes: '',
      date: MM.data.toISODate(new Date()),
      durationSeconds: 0,
      isRecording: false,
      hadRecordingSession: false,
      selectedIds: null,
      timerHandle: null,
    },
  };

  function registerActions(map) { Object.assign(actions, map); }

  function navigate(tab) {
    uiState.tab = tab;
    uiState.view = 'tabs';
    uiState.meetingId = null;
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function openLive() {
    const live = uiState.live;
    if (live.selectedIds === null) {
      live.selectedIds = new Set(store.participants().map((p) => p.id));
    }
    live.title = '';
    live.notes = '';
    live.date = MM.data.toISODate(new Date());
    live.durationSeconds = 0;
    live.isRecording = false;
    live.hadRecordingSession = false;
    stopLiveTimer();
    uiState.view = 'live';
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function openDetail(meetingId, detailTab) {
    uiState.view = 'detail';
    uiState.meetingId = meetingId;
    uiState.detailTab = detailTab || 'decisions';
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function stopLiveTimer() {
    if (uiState.live.timerHandle) {
      clearInterval(uiState.live.timerHandle);
      uiState.live.timerHandle = null;
    }
    uiState.live.isRecording = false;
  }

  const tabMeta = [
    { key: 'meetings', label: 'Meetings', icon: 'meetings' },
    { key: 'followup', label: 'Follow-Up', icon: 'followup' },
    { key: 'deadlines', label: 'Deadlines', icon: 'deadlines' },
    { key: 'settings', label: 'Settings', icon: 'settings' },
  ];

  function applyTheme() {
    const mode = store.themeMode();
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const resolved = mode === 'system' ? (prefersDark ? 'dark' : 'light') : mode;
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.themeMode = mode;
  }

  function render() {
    applyTheme();
    const stats = store.stats();
    const nav = document.getElementById('bottom-nav');
    nav.innerHTML = tabMeta.map((tab) => {
      let badgeCount = 0;
      let danger = false;
      if (tab.key === 'followup') {
        badgeCount = stats.overdueActions;
        danger = true;
      } else if (tab.key === 'deadlines') {
        badgeCount = stats.overdueDeadlines;
        danger = true;
      } else if (tab.key === 'meetings') {
        badgeCount = store.meetings().length;
      }
      const active = uiState.view === 'tabs' && uiState.tab === tab.key;
      return `<button class="nav-item ${active ? 'active' : ''}" data-action="nav" data-tab="${tab.key}" aria-current="${active ? 'page' : 'false'}">
        <span class="nav-icon-wrap">${icon(tab.icon, 22)}
          ${badgeCount > 0 ? `<span class="nav-badge ${danger ? 'nav-badge-danger' : ''}">${badgeCount}</span>` : ''}
        </span>
        <span class="nav-label">${tab.label}</span>
      </button>`;
    }).join('');

    const header = document.getElementById('topbar');
    let title = tabMeta.find((t) => t.key === uiState.tab)?.label || 'MeetingMemo';
    if (uiState.view === 'live') title = 'Create Meeting · Live Notes';
    if (uiState.view === 'detail') {
      title = store.meetingById(uiState.meetingId)?.title || 'Meeting Details';
    }
    let headerHtml = '';
    if (uiState.view !== 'tabs') {
      headerHtml += `<button class="icon-btn" data-action="back" aria-label="Back">${icon('back', 22)}</button>`;
    } else {
      headerHtml += `<span class="brand-icon">${icon('sparkles', 20)}</span>`;
    }
    headerHtml += `<div class="topbar-title"><span class="brand-name ${uiState.view !== 'tabs' ? '' : 'hide-sm'}">MeetingMemo</span>
      ${uiState.view !== 'tabs' ? '<span class="topbar-sep">/</span>' : ''}
      <span class="topbar-heading">${esc(title)}</span></div>`;
    if (uiState.view === 'tabs' && uiState.tab !== 'settings') {
      headerHtml += `<button class="icon-btn theme-toggle" data-action="toggle-theme" title="Toggle theme" aria-label="Toggle theme">${icon(store.themeMode() === 'dark' ? 'sun' : 'moon', 20)}</button>`;
      headerHtml += `<button class="btn btn-primary btn-sm" data-action="open-live">${icon('add', 17)}<span>New Meeting</span></button>`;
    } else {
      headerHtml += `<span class="topbar-spacer"></span>`;
    }
    header.innerHTML = headerHtml;

    const screen = document.getElementById('screen');
    let html = '';
    if (uiState.view === 'live') html = MM.screens.live.render(store, uiState);
    else if (uiState.view === 'detail') html = MM.screens.detail.render(store, uiState);
    else if (uiState.tab === 'meetings') html = MM.screens.meetings.render(store, uiState);
    else if (uiState.tab === 'followup') html = MM.screens.followup.render(store, uiState);
    else if (uiState.tab === 'deadlines') html = MM.screens.deadlines.render(store, uiState);
    else html = MM.screens.settings.render(store, uiState);
    screen.innerHTML = html;

    const mountFn = uiState.view === 'live' ? MM.screens.live.mount
      : uiState.view === 'detail' ? MM.screens.detail.mount
      : MM.screens[uiState.tab].mount;
    if (mountFn) mountFn(screen, store, uiState);
  }

  function registerCommonActions() {
    registerActions({
      nav: (el) => navigate(el.dataset.tab),
      back: () => {
        if (uiState.view === 'detail') {
          uiState.view = 'tabs';
          uiState.tab = 'meetings';
          uiState.meetingId = null;
        } else {
          stopLiveTimer();
          uiState.view = 'tabs';
        }
        render();
      },
      'open-live': () => openLive(),
      'toggle-theme': () => {
        const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        store.setThemeMode(next);
        ui.toast(`Switched to ${next} theme`);
      },
    });
  }

  // ---- Shared dialogs ----

  function promptText(options) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (val) => {
        if (settled) return;
        settled = true;
        ui.closeModal();
        resolve(val);
      };
      ui.openModal({
        title: options.title,
        body: `<label class="field">
            <span>${esc(options.label || 'Value')}</span>
            ${options.multiline
              ? `<textarea id="prompt-value" rows="4" placeholder="${esc(options.hint || '')}">${esc(options.value || '')}</textarea>`
              : `<input id="prompt-value" type="text" value="${esc(options.value || '')}" placeholder="${esc(options.hint || '')}" />`}
          </label>`,
        footer: `<button class="btn btn-text" data-prompt="cancel">Cancel</button>
                 <button class="btn btn-primary" data-prompt="save">Save</button>`,
        onMount: (el) => {
          const field = el.querySelector('#prompt-value');
          const submit = () => {
            const val = field.value.trim();
            if (!val) { field.focus(); return; }
            finish(val);
          };
          el.querySelector('[data-prompt="cancel"]').addEventListener('click', () => finish(null));
          el.querySelector('[data-prompt="save"]').addEventListener('click', submit);
          field.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !options.multiline) { e.preventDefault(); submit(); }
          });
        },
      });
      const observer = new MutationObserver(() => {
        if (!document.body.classList.contains('modal-open')) {
          observer.disconnect();
          finish(null);
        }
      });
      observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    });
  }

  function meetingOptions(selectedId) {
    const meetings = store.meetings();
    return `<option value="">— Select meeting —</option>` + meetings
      .map((m) => `<option value="${esc(m.id)}" ${m.id === selectedId ? 'selected' : ''}>${esc(m.title)} (${esc(MM.data.formatDate(MM.services.asDate(m.date), 'short'))})</option>`)
      .join('');
  }

  function participantOptions(selectedId) {
    return `<option value="">Unassigned</option>` + store.participants()
      .map((p) => `<option value="${esc(p.id)}" ${p.id === selectedId ? 'selected' : ''}>${esc(p.name)}${p.role ? ` · ${esc(p.role)}` : ''}</option>`)
      .join('');
  }

  function openActionEditor(options) {
    const existing = options.existing || null;
    const fixedMeetingId = options.meetingId || null;
    const defaultDate = existing?.dueDate || MM.data.toISODate(MM.data.addDays(new Date(), 3));
    ui.openModal({
      title: existing ? 'Edit Action Item' : 'Add Action Item',
      body: `<form id="action-form" class="form-stack">
        <label class="field"><span>Task</span>
          <input name="title" type="text" required placeholder="e.g. Share updated wireframes" value="${esc(existing?.title || '')}" />
        </label>
        <div class="field-grid">
          <label class="field"><span>Assignee</span>
            <select name="assigneeId">${participantOptions(existing?.assigneeId)}</select>
          </label>
          <label class="field"><span>Due date</span>
            <input name="dueDate" type="date" value="${esc(defaultDate)}" />
          </label>
        </div>
        <div class="field-grid">
          <label class="field"><span>Priority</span>
            <select name="priority">
              <option value="low" ${existing?.priority === 'low' ? 'selected' : ''}>Low</option>
              <option value="medium" ${!existing || existing.priority === 'medium' ? 'selected' : ''}>Medium</option>
              <option value="high" ${existing?.priority === 'high' ? 'selected' : ''}>High</option>
            </select>
          </label>
          <label class="field"><span>Meeting</span>
            <select name="meetingId" ${fixedMeetingId ? 'disabled' : ''}>${meetingOptions(fixedMeetingId || existing?.meetingId)}</select>
          </label>
        </div>
        <div class="modal-form-actions">
          ${existing ? `<button type="button" class="btn btn-danger-ghost" id="editor-delete-action">${icon('delete', 16)} Delete</button>` : '<span></span>'}
          <div class="inline-actions">
            <button type="button" class="btn btn-text" data-modal-close>Cancel</button>
            <button type="submit" class="btn btn-primary">${existing ? 'Save Changes' : 'Add Action'}</button>
          </div>
        </div>
      </form>`,
      onMount: (el, close) => {
        el.querySelector('#action-form').addEventListener('submit', (event) => {
          event.preventDefault();
          const form = new FormData(event.target);
          const payload = {
            title: String(form.get('title') || '').trim(),
            assigneeId: form.get('assigneeId') || null,
            dueDate: form.get('dueDate') || null,
            priority: form.get('priority') || 'medium',
          };
          if (!payload.title) return;
          if (existing) {
            store.updateActionItem(existing.id, payload);
            ui.toast('Action item updated');
          } else {
            store.addActionItem({ ...payload, meetingId: fixedMeetingId || form.get('meetingId') || null });
            ui.toast('Action item added');
          }
          close();
        });
        const del = el.querySelector('#editor-delete-action');
        if (del) del.addEventListener('click', async () => {
          const ok = await ui.confirm({
            title: 'Delete action item?',
            message: `Remove "${existing.title}" from this meeting?`,
            confirmLabel: 'Delete',
            danger: true,
          });
          if (ok) { store.deleteActionItem(existing.id); close(); ui.toast('Action item deleted'); }
        });
      },
    });
  }

  function openDeadlineEditor(options) {
    const existing = options.existing || null;
    const fixedMeetingId = options.meetingId || null;
    const defaultDate = existing?.dueDate || MM.data.toISODate(MM.data.addDays(new Date(), 7));
    ui.openModal({
      title: existing ? 'Edit Deadline' : 'Add Deadline',
      body: `<form id="deadline-form" class="form-stack">
        <label class="field"><span>Deadline</span>
          <input name="label" type="text" required placeholder="e.g. Design QA handoff" value="${esc(existing?.label || '')}" />
        </label>
        <div class="field-grid">
          <label class="field"><span>Due date</span>
            <input name="dueDate" type="date" required value="${esc(defaultDate)}" />
          </label>
          <label class="field"><span>Meeting</span>
            <select name="meetingId" ${fixedMeetingId ? 'disabled' : ''}>${meetingOptions(fixedMeetingId || existing?.meetingId)}</select>
          </label>
        </div>
        <div class="modal-form-actions">
          ${existing ? `<button type="button" class="btn btn-danger-ghost" id="editor-delete-deadline">${icon('delete', 16)} Delete</button>` : '<span></span>'}
          <div class="inline-actions">
            <button type="button" class="btn btn-text" data-modal-close>Cancel</button>
            <button type="submit" class="btn btn-primary">${existing ? 'Save Changes' : 'Add Deadline'}</button>
          </div>
        </div>
      </form>`,
      onMount: (el, close) => {
        el.querySelector('#deadline-form').addEventListener('submit', (event) => {
          event.preventDefault();
          const form = new FormData(event.target);
          const payload = {
            label: String(form.get('label') || '').trim(),
            dueDate: form.get('dueDate'),
            meetingId: fixedMeetingId || form.get('meetingId') || null,
          };
          if (!payload.label || !payload.dueDate) return;
          if (existing) {
            store.updateDeadline(existing.id, { label: payload.label, dueDate: payload.dueDate, meetingId: payload.meetingId });
            ui.toast('Deadline updated');
          } else {
            store.addDeadline(payload);
            ui.toast('Deadline added');
          }
          close();
        });
        const del = el.querySelector('#editor-delete-deadline');
        if (del) del.addEventListener('click', async () => {
          const ok = await ui.confirm({
            title: 'Delete deadline?',
            message: `Remove "${existing.label}"?`,
            confirmLabel: 'Delete',
            danger: true,
          });
          if (ok) { store.deleteDeadline(existing.id); close(); ui.toast('Deadline deleted'); }
        });
      },
    });
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        ui.toast('Summary copied to clipboard');
        return true;
      }
    } catch (_err) { /* fallback below */ }
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    try {
      document.execCommand('copy');
      ui.toast('Summary copied to clipboard');
      return true;
    } catch (_err) {
      ui.toast('Copy failed — select the text to copy manually', 'error');
      return false;
    } finally {
      helper.remove();
    }
  }

  function openEmailSummary(meetingId) {
    const meeting = store.meetingById(meetingId);
    if (!meeting) return;
    const attendees = store.participantsForMeeting(meeting);
    const decisions = store.decisionsForMeeting(meetingId);
    const actionItems = store.actionItemsForMeeting(meetingId);
    const deadlines = store.deadlinesForMeeting(meetingId);
    const subject = MM.services.buildSubject(meeting);
    const body = MM.services.buildPlainTextBody({
      meeting, attendees, decisions, actionItems, deadlines,
      signature: store.emailSignature(),
    });

    ui.openModal({
      title: 'Email Meeting Summary',
      size: 'wide',
      body: `<div class="email-sheet">
        <div class="email-recipients">
          <div class="section-kicker">RECIPIENTS</div>
          ${attendees.length ? `<div class="recipient-list">${attendees.map((p) => `
            <label class="recipient-chip">
              <input type="checkbox" class="recipient-check" value="${esc(p.email)}" ${p.email ? 'checked' : ''} ${p.email ? '' : 'disabled'} />
              ${ui.avatar(p, 24)}<span>${esc(p.name)}<small>${esc(p.email || 'no email')}</small></span>
            </label>`).join('')}</div>`
            : '<p class="muted small">No attendees with email addresses configured.</p>'}
        </div>
        <label class="field"><span>Subject</span><input id="email-subject" type="text" value="${esc(subject)}" /></label>
        <label class="field"><span>Plain-text minutes</span><textarea id="email-body" rows="14" spellcheck="false">${esc(body)}</textarea></label>
      </div>`,
      footer: `<button class="btn btn-text" data-modal-close>Close</button>
        <button class="btn btn-secondary" id="copy-summary">${icon('copy', 17)} Copy Summary</button>
        <button class="btn btn-secondary" id="mark-sent">${icon('check', 17)} Mark Sent</button>
        <button class="btn btn-primary" id="open-mailto">${icon('send', 17)} Open Email App</button>`,
      onMount: (el, close) => {
        const getRecipients = () => Array.from(el.querySelectorAll('.recipient-check:checked')).map((c) => c.value);
        el.querySelector('#copy-summary').addEventListener('click', () => copyText(el.querySelector('#email-body').value));
        el.querySelector('#open-mailto').addEventListener('click', () => {
          const uri = MM.services.buildMailtoUri({
            recipients: getRecipients(),
            subject: el.querySelector('#email-subject').value,
            body: el.querySelector('#email-body').value,
          });
          window.location.href = uri;
          store.markSummarySent(meetingId);
          ui.toast('Email draft opened · meeting marked as sent');
        });
        el.querySelector('#mark-sent').addEventListener('click', () => {
          store.markSummarySent(meetingId);
          ui.toast('Marked summary as sent');
          close();
        });
      },
    });
  }

  function init() {
    registerCommonActions();

    // Delegated actions, inputs and changes across all screens.
    document.addEventListener('click', (event) => {
      const el = event.target.closest('[data-action]');
      if (!el || el.disabled) return;
      const fn = actions[el.dataset.action];
      if (fn) { event.preventDefault(); event.stopPropagation(); fn(el, event); }
    });
    document.addEventListener('input', (event) => {
      const el = event.target.closest('[data-input-action]');
      if (!el) return;
      const fn = actions[el.dataset.inputAction];
      if (fn) fn(el, event);
    });
    document.addEventListener('change', (event) => {
      const el = event.target.closest('[data-change-action]');
      if (!el) return;
      const fn = actions[el.dataset.changeAction];
      if (fn) fn(el, event);
    });

    if (window.matchMedia) {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      media.addEventListener?.('change', applyTheme);
    }

    store.subscribe(() => render());
    store.load().then(() => render());
  }

  MM.app = {
    store, uiState, registerActions, render, navigate, openLive, openDetail,
    stopLiveTimer, applyTheme, promptText, meetingOptions, participantOptions,
    openActionEditor, openDeadlineEditor, openEmailSummary, copyText, init,
  };
})(typeof window !== 'undefined' ? window : globalThis);
