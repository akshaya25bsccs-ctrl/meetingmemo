/* MeetingMemo — Settings tab. */
(function (root) {
  'use strict';

  const MM = root.MM || (root.MM = {});
  MM.screens = MM.screens || {};
  const ui = MM.ui;
  const esc = ui.esc;
  const icon = ui.icon;

  function render(store) {
    const mode = store.themeMode();
    const people = store.participants();
    return `<div class="screen-inner settings-screen">
      <div class="screen-lead">
        <div><h1>Settings</h1><p class="muted">Appearance, team directory and offline data.</p></div>
      </div>

      <section class="settings-card card">
        <div class="settings-card-head">${icon('auto', 19)}<div><h2>Appearance</h2><p class="muted small">Choose a light, dark or system-matched theme.</p></div></div>
        <div class="segmented settings-segmented" role="group" aria-label="Theme mode">
          ${[['system', 'System', 'auto'], ['light', 'Light', 'sun'], ['dark', 'Dark', 'moon']].map(([key, label, ico]) => `
            <button class="segment ${mode === key ? 'active' : ''}" data-action="theme-mode" data-mode="${key}">${icon(ico, 16)} ${label}</button>
          `).join('')}
        </div>
      </section>

      <section class="settings-card card">
        <div class="settings-card-head">${icon('meetings', 19)}<div><h2>Team Directory</h2><p class="muted small">Used for attendee selection, @mention assignment and email recipients.</p></div>
          <button class="btn btn-outline btn-sm" data-action="add-person">${icon('add', 16)} Add Person</button>
        </div>
        ${people.length ? `<div class="people-list">${people.map((p) => `
          <div class="person-row">
            ${ui.avatar(p, 36)}
            <div class="person-info"><strong>${esc(p.name)}</strong><span class="muted small">${esc(p.role || 'Team member')}${p.email ? ` · ${esc(p.email)}` : ''}</span></div>
            <button class="icon-btn icon-btn-sm" data-action="edit-person" data-id="${esc(p.id)}" title="Edit person">${icon('edit', 17)}</button>
            <button class="icon-btn icon-btn-sm danger-hover" data-action="delete-person" data-id="${esc(p.id)}" title="Delete person">${icon('delete', 17)}</button>
          </div>`).join('')}</div>`
          : '<p class="muted small">No team members configured yet.</p>'}
      </section>

      <section class="settings-card card">
        <div class="settings-card-head">${icon('email', 19)}<div><h2>Email Signature</h2><p class="muted small">Appended to every generated plain-text meeting summary.</p></div></div>
        <label class="field"><span>Signature</span>
          <textarea id="settings-signature" rows="3">${esc(store.emailSignature())}</textarea>
        </label>
        <div class="inline-actions end"><button class="btn btn-primary btn-sm" data-action="save-signature">${icon('check', 16)} Save Signature</button></div>
      </section>

      <section class="settings-card card">
        <div class="settings-card-head">${icon('download', 19)}<div><h2>Offline Data</h2><p class="muted small">Everything is stored locally in your browser. Export a backup or restore sample meetings.</p></div></div>
        <div class="settings-actions">
          <button class="btn btn-secondary btn-sm" data-action="export-data">${icon('download', 16)} Export JSON</button>
          <button class="btn btn-secondary btn-sm" data-action="import-data">${icon('upload', 16)} Import JSON</button>
          <button class="btn btn-secondary btn-sm" data-action="reset-data">${icon('reset', 16)} Reset Sample Data</button>
          <button class="btn btn-danger-ghost btn-sm" data-action="clear-data">${icon('delete', 16)} Clear All Data</button>
        </div>
        <input id="import-file" type="file" accept="application/json,.json" hidden />
      </section>

      <div class="app-footer muted small">MeetingMemo v1.0 · Offline-first meeting assistant · 4 tabs: Meetings, Follow-Up, Deadlines, Settings</div>
    </div>`;
  }

  function openPersonEditor(existing) {
    const colors = ['#3949AB', '#00897B', '#D97706', '#E11D48', '#7C3AED', '#0284C7'];
    ui.openModal({
      title: existing ? 'Edit Team Member' : 'Add Team Member',
      body: `<form id="person-form" class="form-stack">
        <label class="field"><span>Name</span><input name="name" type="text" required placeholder="e.g. Priya Nair" value="${esc(existing?.name || '')}" /></label>
        <div class="field-grid">
          <label class="field"><span>Email</span><input name="email" type="email" placeholder="name@example.com" value="${esc(existing?.email || '')}" /></label>
          <label class="field"><span>Role</span><input name="role" type="text" placeholder="e.g. Product Lead" value="${esc(existing?.role || '')}" /></label>
        </div>
        <label class="field"><span>Avatar color</span>
          <div class="color-picker">${colors.map((c) => `<label class="color-option"><input type="radio" name="colorHex" value="${c}" ${(existing?.colorHex || colors[0]) === c ? 'checked' : ''} /><span style="background:${c}"></span></label>`).join('')}</div>
        </label>
        <div class="modal-form-actions"><span></span>
          <div class="inline-actions">
            <button type="button" class="btn btn-text" data-modal-close>Cancel</button>
            <button type="submit" class="btn btn-primary">${existing ? 'Save Changes' : 'Add Person'}</button>
          </div>
        </div>
      </form>`,
      onMount: (el, close) => {
        el.querySelector('#person-form').addEventListener('submit', (event) => {
          event.preventDefault();
          const form = new FormData(event.target);
          const payload = {
            name: String(form.get('name') || '').trim(),
            email: String(form.get('email') || '').trim(),
            role: String(form.get('role') || '').trim(),
            colorHex: form.get('colorHex') || colors[0],
          };
          if (!payload.name) return;
          if (existing) MM.app.store.updateParticipant(existing.id, payload);
          else MM.app.store.addParticipant(payload);
          ui.toast(existing ? 'Team member updated' : 'Team member added');
          close();
        });
      },
    });
  }

  function register() {
    MM.app.registerActions({
      'theme-mode': (el) => { MM.app.store.setThemeMode(el.dataset.mode); ui.toast(`Theme: ${el.dataset.mode}`); },
      'add-person': () => openPersonEditor(null),
      'edit-person': (el) => {
        const person = MM.app.store.participantById(el.dataset.id);
        if (person) openPersonEditor(person);
      },
      'delete-person': async (el) => {
        const person = MM.app.store.participantById(el.dataset.id);
        if (!person) return;
        if (await ui.confirm({
          title: 'Remove team member?',
          message: `${person.name} will be removed from attendee lists and unassigned from action items.`,
          confirmLabel: 'Remove',
          danger: true,
        })) {
          MM.app.store.deleteParticipant(person.id);
          ui.toast('Team member removed');
        }
      },
      'save-signature': () => {
        const field = document.getElementById('settings-signature');
        if (!field) return;
        MM.app.store.setEmailSignature(field.value);
        ui.toast('Email signature saved');
      },
      'export-data': () => {
        const blob = new Blob([MM.app.store.exportJSON()], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'meetingmemo-backup.json';
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        ui.toast('Backup exported');
      },
      'import-data': () => {
        const input = document.getElementById('import-file');
        if (input) input.click();
      },
      'reset-data': async () => {
        if (await ui.confirm({
          title: 'Reset to sample data?',
          message: 'All current meetings, decisions, action items and deadlines will be replaced with the sample dataset.',
          confirmLabel: 'Reset Sample Data',
          danger: true,
        })) {
          MM.app.store.resetToSampleData();
          ui.toast('Sample meetings restored');
        }
      },
      'clear-data': async () => {
        if (await ui.confirm({
          title: 'Clear all data?',
          message: 'This permanently deletes all meetings, parsed items and team members from this browser.',
          confirmLabel: 'Clear All',
          danger: true,
        })) {
          MM.app.store.clearAllData();
          ui.toast('All data cleared');
        }
      },
    });

    document.addEventListener('change', async (event) => {
      if (event.target && event.target.id === 'import-file') {
        const file = event.target.files?.[0];
        if (!file) return;
        try {
          const text = await file.text();
          MM.app.store.importJSON(text);
          ui.toast('Backup imported');
        } catch (err) {
          ui.toast(err.message || 'Could not import file', 'error');
        }
        event.target.value = '';
      }
    });
  }

  MM.screens.settings = { render, mount: () => {}, register };
})(typeof window !== 'undefined' ? window : globalThis);
