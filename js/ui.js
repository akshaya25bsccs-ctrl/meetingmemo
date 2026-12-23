/* MeetingMemo — shared UI primitives (icons, badges, modals, toasts). */
(function (root) {
  'use strict';

  const MM = root.MM || (root.MM = {});

  const ICONS = {
    meetings: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    followup: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    deadlines: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="m9 16 2 2 4-4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    add: '<path d="M12 5v14M5 12h14"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3"/>',
    reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 7 10 6 10-6"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    check: '<path d="m20 6-11 11-5-5"/>',
    close: '<path d="M18 6 6 18M6 6l12 12"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    delete: '<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
    decision: '<path d="m14 13-1.5 1.5a3.5 3.5 0 0 1-5 0l-4-4a3.5 3.5 0 0 1 5-5L10 7.5"/><path d="m10 11 1.5-1.5a3.5 3.5 0 0 1 5 0l4 4a3.5 3.5 0 0 1-5 5L14 16.5"/>',
    action: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
    person: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    sparkles: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.05 4.95l-1.41 1.41"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"/>',
    auto: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
    notes: '<path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
    warn: '<path d="m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.1l-8-14a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
    more: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  };

  function icon(name, size) {
    const path = ICONS[name] || ICONS.inbox;
    const px = size || 20;
    return `<svg class="icon" width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initials(name) {
    return String(name || '?')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] || '')
      .join('')
      .toUpperCase();
  }

  function avatar(participant, size) {
    if (!participant) {
      return `<span class="avatar avatar-unassigned" style="--avatar-size:${size || 30}px" title="Unassigned">?</span>`;
    }
    const color = participant.colorHex || '#3949AB';
    return `<span class="avatar" style="--avatar-size:${size || 30}px;--avatar-bg:${esc(color)}" title="${esc(participant.name)}">${esc(initials(participant.name))}</span>`;
  }

  function avatarStack(participants, size) {
    if (!participants || !participants.length) return '<span class="muted small">No attendees</span>';
    return `<span class="avatar-stack">${participants
      .map((p) => avatar(p, size || 28))
      .join('')}</span>`;
  }

  function badge(label, tone, iconName) {
    const safeTone = ['decision', 'action', 'deadline', 'overdue', 'done', 'neutral', 'today'].includes(tone) ? tone : 'neutral';
    return `<span class="badge badge-${safeTone}">${iconName ? icon(iconName, 13) : ''}<span>${esc(label)}</span></span>`;
  }

  function dueBadge(dueDate, isCompleted, reference) {
    const status = MM.data.dueStatus(dueDate, isCompleted, reference);
    const tone = status.key === 'overdue' ? 'overdue'
      : status.key === 'today' ? 'today'
      : status.key === 'done' ? 'done'
      : 'deadline';
    return badge(status.label, tone, 'calendar');
  }

  function metricCard(label, value, tone, iconName) {
    return `<div class="metric-card metric-${tone || 'neutral'}">
      <div class="metric-head">${icon(iconName || 'chart', 18)}<span>${esc(label)}</span></div>
      <div class="metric-value">${esc(value)}</div>
    </div>`;
  }

  function emptyState(iconName, title, subtitle, actionLabel, actionAttr) {
    return `<div class="empty-state">
      <div class="empty-icon">${icon(iconName || 'inbox', 30)}</div>
      <h3>${esc(title)}</h3>
      <p>${esc(subtitle || '')}</p>
      ${actionLabel ? `<button class="btn btn-primary" ${actionAttr || ''}>${icon('add', 17)}<span>${esc(actionLabel)}</span></button>` : ''}
    </div>`;
  }

  function formatDateTime(value) {
    const d = MM.services.asDate(value);
    if (!d) return '—';
    return `${MM.data.formatDate(d, 'short')} · ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  }

  // ---- Modal manager ----
  let activeModal = null;

  function closeModal() {
    if (!activeModal) return;
    activeModal.remove();
    activeModal = null;
    document.body.classList.remove('modal-open');
  }

  function openModal(options) {
    closeModal();
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `<div class="modal ${options.size === 'wide' ? 'modal-wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(options.title || 'Dialog')}">
      <div class="modal-header">
        <h2>${esc(options.title || '')}</h2>
        <button class="icon-btn" data-modal-close aria-label="Close">${icon('close', 20)}</button>
      </div>
      <div class="modal-body">${options.body || ''}</div>
      ${options.footer ? `<div class="modal-footer">${options.footer}</div>` : ''}
    </div>`;
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay || event.target.closest('[data-modal-close]')) closeModal();
    });
    document.body.appendChild(overlay);
    document.body.classList.add('modal-open');
    activeModal = overlay;
    if (typeof options.onMount === 'function') options.onMount(overlay, closeModal);
    const focusTarget = overlay.querySelector('input, textarea, select, button.btn-primary');
    if (focusTarget) focusTarget.focus();
    return closeModal;
  }

  function confirm(options) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        closeModal();
        resolve(value);
      };
      openModal({
        title: options.title || 'Confirm',
        body: `<p class="confirm-text">${esc(options.message || '')}</p>`,
        footer: `<button class="btn btn-text" data-confirm="no">Cancel</button>
                 <button class="btn ${options.danger ? 'btn-danger' : 'btn-primary'}" data-confirm="yes">${esc(options.confirmLabel || 'Confirm')}</button>`,
        onMount: (el) => {
          el.addEventListener('click', (event) => {
            const btn = event.target.closest('[data-confirm]');
            if (btn) finish(btn.dataset.confirm === 'yes');
          });
        },
      });
      const originalClose = closeModal;
      // If dismissed via backdrop/Esc, resolve false.
      const observer = new MutationObserver(() => {
        if (!document.body.classList.contains('modal-open')) {
          observer.disconnect();
          finish(false);
        }
      });
      observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      void originalClose;
    });
  }

  let toastTimer = null;
  function toast(message, tone) {
    let element = document.getElementById('toast');
    if (!element) {
      element = document.createElement('div');
      element.id = 'toast';
      element.className = 'toast';
      document.body.appendChild(element);
    }
    element.className = `toast visible toast-${tone || 'default'}`;
    element.textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => element.classList.remove('visible'), 3200);
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && activeModal) closeModal();
  });

  MM.ui = {
    icon, esc, initials, avatar, avatarStack, badge, dueBadge,
    metricCard, emptyState, formatDateTime,
    openModal, closeModal, confirm, toast,
  };
})(typeof window !== 'undefined' ? window : globalThis);
