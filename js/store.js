/* MeetingMemo — offline-first state store with localStorage persistence. */
(function (root) {
  'use strict';

  const MM = root.MM || (root.MM = {});
  const uid = MM.data.uid;
  const asDate = MM.services.asDate;

  const STORAGE_KEY = 'meetingmemo.v1';

  class InMemoryStorageRepository {
    constructor(initial) {
      this._payload = initial || null;
    }
    load() { return Promise.resolve(this._payload); }
    save(snapshot) { this._payload = JSON.parse(JSON.stringify(snapshot)); return Promise.resolve(); }
  }

  class LocalStorageRepository {
    constructor(key) {
      this.key = key || STORAGE_KEY;
      this.memoryFallback = null;
    }
    load() {
      try {
        const raw = root.localStorage ? root.localStorage.getItem(this.key) : null;
        if (!raw) return Promise.resolve(this.memoryFallback);
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.meetings)) {
          return Promise.resolve(null);
        }
        return Promise.resolve(parsed);
      } catch (_err) {
        return Promise.resolve(this.memoryFallback);
      }
    }
    save(snapshot) {
      const json = JSON.stringify(snapshot);
      this.memoryFallback = JSON.parse(json);
      try {
        if (root.localStorage) root.localStorage.setItem(this.key, json);
      } catch (_err) {
        // Private browsing or quota exceeded: keep in-memory state consistent.
      }
      return Promise.resolve();
    }
  }

  function normalizeSnapshot(raw) {
    const seed = MM.data.createSeedData();
    const source = raw && typeof raw === 'object' ? raw : seed;
    return {
      version: 1,
      participants: Array.isArray(source.participants) ? source.participants : [],
      meetings: Array.isArray(source.meetings) ? source.meetings : [],
      decisions: Array.isArray(source.decisions) ? source.decisions : [],
      actionItems: Array.isArray(source.actionItems) ? source.actionItems : [],
      deadlines: Array.isArray(source.deadlines) ? source.deadlines : [],
      themeMode: ['system', 'light', 'dark'].includes(source.themeMode) ? source.themeMode : 'system',
      emailSignature: typeof source.emailSignature === 'string' ? source.emailSignature : seed.emailSignature,
    };
  }

  class MeetingStore {
    constructor(repository) {
      this._repository = repository || new LocalStorageRepository();
      this._state = normalizeSnapshot(null);
      this._listeners = new Set();
      this.isLoaded = false;
    }

    subscribe(listener) {
      this._listeners.add(listener);
      return () => this._listeners.delete(listener);
    }

    _emit() {
      for (const listener of this._listeners) listener(this._state);
    }

    _persist() {
      this._repository.save(this._state);
      this._emit();
    }

    async load() {
      const loaded = await this._repository.load();
      this._state = normalizeSnapshot(loaded);
      this.isLoaded = true;
      if (!loaded) this._repository.save(this._state);
      this._emit();
      return this._state;
    }

    state() { return this._state; }

    meetings() {
      return [...this._state.meetings].sort((a, b) =>
        (asDate(b.date)?.getTime() || 0) - (asDate(a.date)?.getTime() || 0));
    }

    participants() { return [...this._state.participants]; }
    decisions() { return [...this._state.decisions]; }
    actionItems() { return [...this._state.actionItems]; }
    deadlines() { return [...this._state.deadlines]; }
    themeMode() { return this._state.themeMode; }
    emailSignature() { return this._state.emailSignature; }

    stats(reference) {
      return MM.services.computeStats(this._state, reference);
    }

    pendingFollowUps(reference) {
      return MM.services.pendingFollowUps(this._state, reference);
    }

    upcomingDeadlines() {
      return this._state.deadlines
        .filter((d) => !d.isCompleted)
        .sort((a, b) => (asDate(a.dueDate)?.getTime() || 0) - (asDate(b.dueDate)?.getTime() || 0));
    }

    participantById(id) {
      return this._state.participants.find((p) => p.id === id) || null;
    }

    meetingById(id) {
      return this._state.meetings.find((m) => m.id === id) || null;
    }

    participantsForMeeting(meeting) {
      if (!meeting) return [];
      return (meeting.participantIds || [])
        .map((id) => this.participantById(id))
        .filter(Boolean);
    }

    decisionsForMeeting(meetingId) {
      return this._state.decisions.filter((d) => d.meetingId === meetingId);
    }

    actionItemsForMeeting(meetingId) {
      return this._state.actionItems.filter((a) => a.meetingId === meetingId);
    }

    deadlinesForMeeting(meetingId) {
      return this._state.deadlines
        .filter((d) => d.meetingId === meetingId)
        .sort((a, b) => (asDate(a.dueDate)?.getTime() || 0) - (asDate(b.dueDate)?.getTime() || 0));
    }

    // ---- Meetings ----
    createMeetingWithNotes(options) {
      const now = new Date();
      const id = uid('m');
      const title = String(options.title || '').trim() || 'Live Meeting Session';
      const date = options.date ? asDate(options.date) || now : now;
      const meeting = {
        id,
        title,
        date: date.toISOString(),
        durationSeconds: Math.max(0, Math.floor(Number(options.durationSeconds) || 0)),
        participantIds: Array.isArray(options.participantIds) ? [...options.participantIds] : [],
        rawNotes: String(options.rawNotes || ''),
        hadRecordingSession: Boolean(options.hadRecordingSession),
        summarySentAt: null,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
      const parsed = options.preParsed || MM.parser.parse({
        rawNotes: meeting.rawNotes,
        meetingId: id,
        participants: this._state.participants,
        referenceDate: date,
      });
      this._state.meetings.push(meeting);
      this._state.decisions.push(...(parsed.decisions || []).map((d) => ({ ...d, meetingId: id })));
      this._state.actionItems.push(...(parsed.actionItems || []).map((a) => ({ ...a, meetingId: id })));
      this._state.deadlines.push(...(parsed.deadlines || []).map((d) => ({ ...d, meetingId: id })));
      this._persist();
      return meeting;
    }

    updateMeeting(id, patch) {
      const meeting = this.meetingById(id);
      if (!meeting) return null;
      Object.assign(meeting, patch, { updatedAt: new Date().toISOString() });
      this._persist();
      return meeting;
    }

    reparseMeeting(meetingId, rawNotes) {
      const meeting = this.meetingById(meetingId);
      if (!meeting) return { decisions: [], actionItems: [], deadlines: [] };
      const parsed = MM.parser.parse({
        rawNotes,
        meetingId,
        participants: this._state.participants,
        referenceDate: asDate(meeting.date) || new Date(),
      });
      meeting.rawNotes = String(rawNotes || '');
      meeting.updatedAt = new Date().toISOString();
      this._state.decisions = this._state.decisions.filter((d) => d.meetingId !== meetingId);
      this._state.actionItems = this._state.actionItems.filter((a) => a.meetingId !== meetingId);
      this._state.deadlines = this._state.deadlines.filter((d) => d.meetingId !== meetingId);
      this._state.decisions.push(...parsed.decisions);
      this._state.actionItems.push(...parsed.actionItems);
      this._state.deadlines.push(...parsed.deadlines);
      this._persist();
      return parsed;
    }

    deleteMeeting(meetingId) {
      this._state.meetings = this._state.meetings.filter((m) => m.id !== meetingId);
      this._state.decisions = this._state.decisions.filter((d) => d.meetingId !== meetingId);
      this._state.actionItems = this._state.actionItems.filter((a) => a.meetingId !== meetingId);
      this._state.deadlines = this._state.deadlines.filter((d) => d.meetingId !== meetingId);
      this._persist();
    }

    markSummarySent(meetingId) {
      return this.updateMeeting(meetingId, { summarySentAt: new Date().toISOString() });
    }

    // ---- Decisions ----
    addDecision(meetingId, text) {
      const cleaned = String(text || '').trim();
      if (!cleaned) return null;
      const item = { id: uid('d'), meetingId, text: cleaned, createdAt: new Date().toISOString() };
      this._state.decisions.push(item);
      this._persist();
      return item;
    }

    updateDecision(id, text) {
      const item = this._state.decisions.find((d) => d.id === id);
      if (!item) return;
      item.text = String(text || '').trim();
      this._persist();
    }

    deleteDecision(id) {
      this._state.decisions = this._state.decisions.filter((d) => d.id !== id);
      this._persist();
    }

    // ---- Action Items ----
    addActionItem(options) {
      const title = String(options.title || '').trim();
      if (!title) return null;
      const item = {
        id: uid('a'),
        meetingId: options.meetingId,
        title,
        assigneeId: options.assigneeId || null,
        dueDate: options.dueDate || null,
        isCompleted: false,
        priority: ['low', 'medium', 'high'].includes(options.priority) ? options.priority : 'medium',
        sourceLine: null,
        completedAt: null,
        createdAt: new Date().toISOString(),
      };
      this._state.actionItems.push(item);
      this._persist();
      return item;
    }

    updateActionItem(id, patch) {
      const item = this._state.actionItems.find((a) => a.id === id);
      if (!item) return;
      Object.assign(item, patch);
      this._persist();
    }

    toggleActionItem(id) {
      const item = this._state.actionItems.find((a) => a.id === id);
      if (!item) return;
      item.isCompleted = !item.isCompleted;
      item.completedAt = item.isCompleted ? new Date().toISOString() : null;
      this._persist();
    }

    deleteActionItem(id) {
      this._state.actionItems = this._state.actionItems.filter((a) => a.id !== id);
      this._persist();
    }

    // ---- Deadlines ----
    addDeadline(options) {
      const label = String(options.label || '').trim();
      if (!label || !options.dueDate) return null;
      const item = {
        id: uid('dl'),
        meetingId: options.meetingId || null,
        label,
        dueDate: options.dueDate,
        linkedActionItemId: options.linkedActionItemId || null,
        isCompleted: false,
      };
      this._state.deadlines.push(item);
      this._persist();
      return item;
    }

    updateDeadline(id, patch) {
      const item = this._state.deadlines.find((d) => d.id === id);
      if (!item) return;
      Object.assign(item, patch);
      this._persist();
    }

    toggleDeadline(id) {
      const item = this._state.deadlines.find((d) => d.id === id);
      if (!item) return;
      item.isCompleted = !item.isCompleted;
      this._persist();
    }

    deleteDeadline(id) {
      this._state.deadlines = this._state.deadlines.filter((d) => d.id !== id);
      this._persist();
    }

    // ---- Participants ----
    addParticipant(options) {
      const name = String(options.name || '').trim();
      if (!name) return null;
      const colors = ['#3949AB', '#00897B', '#D97706', '#E11D48', '#7C3AED', '#0284C7'];
      const item = {
        id: uid('p'),
        name,
        email: String(options.email || '').trim(),
        role: String(options.role || '').trim(),
        colorHex: options.colorHex || colors[this._state.participants.length % colors.length],
      };
      this._state.participants.push(item);
      this._persist();
      return item;
    }

    updateParticipant(id, patch) {
      const item = this._state.participants.find((p) => p.id === id);
      if (!item) return;
      Object.assign(item, patch);
      this._persist();
    }

    deleteParticipant(id) {
      this._state.participants = this._state.participants.filter((p) => p.id !== id);
      for (const meeting of this._state.meetings) {
        meeting.participantIds = (meeting.participantIds || []).filter((pid) => pid !== id);
      }
      for (const action of this._state.actionItems) {
        if (action.assigneeId === id) action.assigneeId = null;
      }
      this._persist();
    }

    // ---- Settings ----
    setThemeMode(mode) {
      if (!['system', 'light', 'dark'].includes(mode)) return;
      this._state.themeMode = mode;
      this._persist();
    }

    setEmailSignature(signature) {
      this._state.emailSignature = String(signature || '');
      this._persist();
    }

    resetToSampleData() {
      const seed = MM.data.createSeedData();
      this._state = {
        ...seed,
        themeMode: this._state.themeMode,
        emailSignature: seed.emailSignature,
      };
      this._persist();
    }

    clearAllData() {
      this._state = {
        version: 1,
        participants: [],
        meetings: [],
        decisions: [],
        actionItems: [],
        deadlines: [],
        themeMode: this._state.themeMode,
        emailSignature: this._state.emailSignature,
      };
      this._persist();
    }

    exportJSON() {
      return JSON.stringify(this._state, null, 2);
    }

    importJSON(json) {
      const parsed = typeof json === 'string' ? JSON.parse(json) : json;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.meetings)) {
        throw new Error('Invalid MeetingMemo data file.');
      }
      this._state = normalizeSnapshot(parsed);
      this._persist();
    }
  }

  MM.store = { MeetingStore, LocalStorageRepository, InMemoryStorageRepository, STORAGE_KEY, normalizeSnapshot };
  if (typeof module !== 'undefined' && module.exports) module.exports = MM.store;
})(typeof window !== 'undefined' ? window : globalThis);
