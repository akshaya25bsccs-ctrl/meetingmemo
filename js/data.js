/* MeetingMemo — data models, date helpers and offline sample data. */
(function (root) {
  'use strict';

  const MM = root.MM || (root.MM = {});

  function uid(prefix) {
    const random = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
    return `${prefix}-${random}`;
  }

  function dayOnly(value) {
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
      const parts = value.trim().split('-').map(Number);
      return new Date(parts[0], parts[1] - 1, parts[2]);
    }
    const d = value instanceof Date ? new Date(value.getTime()) : new Date(value);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function addDays(date, days) {
    const d = dayOnly(date);
    d.setDate(d.getDate() + days);
    return d;
  }

  function parseISODate(text) {
    const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(text || '').trim());
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
      return null;
    }
    return date;
  }

  function toISODate(date) {
    if (!date) return '';
    const d = dayOnly(date);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  }

  function daysBetween(a, b) {
    const ms = dayOnly(a).getTime() - dayOnly(b).getTime();
    return Math.round(ms / 86400000);
  }

  function formatDate(date, pattern) {
    if (!date) return '';
    const d = dayOnly(date);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const month = months[d.getMonth()];
    const weekday = weekdays[d.getDay()];
    const day = d.getDate();
    const year = d.getFullYear();
    switch (pattern) {
      case 'short':
        return `${month} ${day}, ${year}`;
      case 'dayMonth':
        return `${month} ${day}`;
      case 'long':
        return `${weekday}, ${month} ${day}, ${year}`;
      case 'iso':
        return toISODate(d);
      default:
        return `${weekday}, ${month} ${day}, ${year}`;
    }
  }

  function formatDuration(totalSeconds) {
    const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    const mm = String(m).padStart(2, '0');
    const ss = String(s).padStart(2, '0');
    return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  }

  function formatDurationCompact(totalSeconds) {
    const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    if (seconds < 60) return `${seconds}s`;
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
    return `${m}m`;
  }

  function dueStatus(dueDate, isCompleted, reference) {
    if (isCompleted) return { key: 'done', label: 'Completed' };
    if (!dueDate) return { key: 'none', label: 'No due date' };
    const delta = daysBetween(dueDate, reference || new Date());
    if (delta < 0) {
      const days = Math.abs(delta);
      return { key: 'overdue', label: days === 1 ? '1d overdue' : `${days}d overdue`, days };
    }
    if (delta === 0) return { key: 'today', label: 'Due today', days: 0 };
    if (delta === 1) return { key: 'soon', label: 'Due tomorrow', days: 1 };
    return { key: 'upcoming', label: `Due in ${delta}d`, days: delta };
  }

  function createSeedData(reference) {
    const today = dayOnly(reference || new Date());
    const at = (daysAgo, hours, minutes) => {
      const d = addDays(today, -daysAgo);
      d.setHours(hours || 10, minutes || 0, 0, 0);
      return d;
    };

    const participants = [
      { id: 'p-aarav', name: 'Aarav Mehta', email: 'aarav.mehta@example.com', role: 'Product Lead', colorHex: '#3949AB' },
      { id: 'p-priya', name: 'Priya Nair', email: 'priya.nair@example.com', role: 'Engineering Manager', colorHex: '#00897B' },
      { id: 'p-rohan', name: 'Rohan Verma', email: 'rohan.verma@example.com', role: 'UX Designer', colorHex: '#D97706' },
      { id: 'p-maya', name: 'Maya Kapoor', email: 'maya.kapoor@example.com', role: 'QA Engineer', colorHex: '#E11D48' },
    ];

    const m1 = at(6, 10, 0);
    const m2 = at(3, 14, 30);
    const m3 = at(1, 11, 0);
    const m4 = at(10, 15, 15);
    const stamp = (d) => d.toISOString();

    const meetings = [
      {
        id: 'm-q4-roadmap',
        title: 'Q4 Mobile Roadmap Sync',
        date: toISODate(m1),
        durationSeconds: 2700,
        participantIds: ['p-aarav', 'p-priya', 'p-rohan'],
        rawNotes: [
          'Reviewed Q4 release priorities and customer onboarding drop-off.',
          'Decision: Ship offline-first note capture before voice transcription in v1.0.',
          'Decision: Freeze visual design tokens by the end of this sprint.',
          'Action: @Priya finalize local JSON schema and migration rules due 3 days ago',
          'Action: @Rohan share updated task card wireframes in Figma',
          'Deadline: Architecture sign-off',
        ].join('\n'),
        hadRecordingSession: true,
        summarySentAt: stamp(at(6, 11, 0)),
        createdAt: stamp(m1),
        updatedAt: stamp(m1),
      },
      {
        id: 'm-design-review',
        title: 'Follow-Up & Email Flow Review',
        date: toISODate(m2),
        durationSeconds: 1860,
        participantIds: ['p-aarav', 'p-rohan', 'p-maya'],
        rawNotes: [
          'Walked through the pending commitments tracker and mailto summary format.',
          'Decision: Group follow-ups by meeting or assignee with overdue ageing badges.',
          'Action: @Maya write test checklist for overdue date edge cases',
          'Action: @Aarav draft default plain-text email summary template',
          'Action: @Rohan verify dark mode contrast for amber deadline pills',
          'Deadline: Design QA handoff',
        ].join('\n'),
        hadRecordingSession: true,
        summarySentAt: null,
        createdAt: stamp(m2),
        updatedAt: stamp(m2),
      },
      {
        id: 'm-release-readiness',
        title: 'Release Readiness Standup',
        date: toISODate(m3),
        durationSeconds: 1200,
        participantIds: ['p-aarav', 'p-priya', 'p-rohan', 'p-maya'],
        rawNotes: [
          'Checked build status across Android and Chrome preview.',
          'Decision: Use mailto drafts plus copy-to-clipboard for zero-credential email sharing.',
          'Action: @Priya run regression checks on offline storage reset flow',
          'Action: @Maya confirm Android back-navigation from Meeting Detail',
          'Action: @Aarav circulate stakeholder beta invitation list',
          'Deadline: Internal beta freeze',
          'Deadline: Release notes publication',
        ].join('\n'),
        hadRecordingSession: false,
        summarySentAt: null,
        createdAt: stamp(m3),
        updatedAt: stamp(m3),
      },
      {
        id: 'm-onboarding-retro',
        title: 'Client Onboarding Retrospective',
        date: toISODate(m4),
        durationSeconds: 3000,
        participantIds: ['p-aarav', 'p-priya', 'p-maya'],
        rawNotes: [
          'Analyzed the first-run drop-off in the onboarding checklist.',
          'Decision: Reduce first-run setup to three steps and pre-load sample meetings.',
          'Decision: Send a plain-text summary after every recorded session.',
          'Action: @Priya publish analytics events for checklist completion',
          'Action: @Maya verify sample-data reset restores all four demo meetings',
          'Deadline: Onboarding metrics review',
        ].join('\n'),
        hadRecordingSession: true,
        summarySentAt: stamp(at(10, 16, 0)),
        createdAt: stamp(m4),
        updatedAt: stamp(m4),
      },
    ];

    const decisions = [
      { id: 'd-1', meetingId: 'm-q4-roadmap', text: 'Ship offline-first note capture before voice transcription in v1.0.', createdAt: m1 },
      { id: 'd-2', meetingId: 'm-q4-roadmap', text: 'Freeze visual design tokens by the end of this sprint.', createdAt: m1 },
      { id: 'd-3', meetingId: 'm-design-review', text: 'Group follow-ups by meeting or assignee with overdue ageing badges.', createdAt: m2 },
      { id: 'd-4', meetingId: 'm-release-readiness', text: 'Use mailto drafts plus copy-to-clipboard for zero-credential email sharing.', createdAt: m3 },
      { id: 'd-5', meetingId: 'm-onboarding-retro', text: 'Reduce first-run setup to three steps and pre-load sample meetings.', createdAt: m4 },
      { id: 'd-6', meetingId: 'm-onboarding-retro', text: 'Send a plain-text summary after every recorded session.', createdAt: m4 },
    ];

    const actionItems = [
      {
        id: 'a-1', meetingId: 'm-q4-roadmap',
        title: 'Finalize local JSON schema and migration rules',
        assigneeId: 'p-priya', dueDate: toISODate(addDays(today, -3)), isCompleted: false,
        priority: 'high', sourceLine: 'Action: @Priya finalize local JSON schema and migration rules',
        completedAt: null, createdAt: stamp(m1),
      },
      {
        id: 'a-2', meetingId: 'm-q4-roadmap',
        title: 'Share updated task card wireframes in Figma',
        assigneeId: 'p-rohan', dueDate: toISODate(addDays(today, -1)), isCompleted: true,
        priority: 'medium', sourceLine: 'Action: @Rohan share updated task card wireframes in Figma',
        completedAt: stamp(addDays(today, -2)), createdAt: stamp(m1),
      },
      {
        id: 'a-3', meetingId: 'm-design-review',
        title: 'Write test checklist for overdue date edge cases',
        assigneeId: 'p-maya', dueDate: toISODate(addDays(today, -1)), isCompleted: false,
        priority: 'high', sourceLine: 'Action: @Maya write test checklist for overdue date edge cases',
        completedAt: null, createdAt: stamp(m2),
      },
      {
        id: 'a-4', meetingId: 'm-design-review',
        title: 'Draft default plain-text email summary template',
        assigneeId: 'p-aarav', dueDate: toISODate(today), isCompleted: false,
        priority: 'medium', sourceLine: 'Action: @Aarav draft default plain-text email summary template',
        completedAt: null, createdAt: stamp(m2),
      },
      {
        id: 'a-5', meetingId: 'm-design-review',
        title: 'Verify dark mode contrast for amber deadline pills',
        assigneeId: 'p-rohan', dueDate: toISODate(addDays(today, 2)), isCompleted: false,
        priority: 'low', sourceLine: 'Action: @Rohan verify dark mode contrast for amber deadline pills',
        completedAt: null, createdAt: stamp(m2),
      },
      {
        id: 'a-6', meetingId: 'm-release-readiness',
        title: 'Run regression checks on offline storage reset flow',
        assigneeId: 'p-priya', dueDate: toISODate(addDays(today, 1)), isCompleted: false,
        priority: 'high', sourceLine: 'Action: @Priya run regression checks on offline storage reset flow',
        completedAt: null, createdAt: stamp(m3),
      },
      {
        id: 'a-7', meetingId: 'm-release-readiness',
        title: 'Confirm Android back-navigation from Meeting Detail',
        assigneeId: 'p-maya', dueDate: toISODate(addDays(today, 3)), isCompleted: false,
        priority: 'medium', sourceLine: 'Action: @Maya confirm Android back-navigation from Meeting Detail',
        completedAt: null, createdAt: stamp(m3),
      },
      {
        id: 'a-8', meetingId: 'm-release-readiness',
        title: 'Circulate stakeholder beta invitation list',
        assigneeId: 'p-aarav', dueDate: toISODate(addDays(today, 5)), isCompleted: false,
        priority: 'low', sourceLine: 'Action: @Aarav circulate stakeholder beta invitation list',
        completedAt: null, createdAt: stamp(m3),
      },
      {
        id: 'a-9', meetingId: 'm-onboarding-retro',
        title: 'Publish analytics events for checklist completion',
        assigneeId: 'p-priya', dueDate: toISODate(addDays(today, -5)), isCompleted: false,
        priority: 'high', sourceLine: 'Action: @Priya publish analytics events for checklist completion',
        completedAt: null, createdAt: stamp(m4),
      },
      {
        id: 'a-10', meetingId: 'm-onboarding-retro',
        title: 'Verify sample-data reset restores all four demo meetings',
        assigneeId: 'p-maya', dueDate: toISODate(addDays(today, -8)), isCompleted: true,
        priority: 'low', sourceLine: 'Action: @Maya verify sample-data reset restores all four demo meetings',
        completedAt: stamp(addDays(today, -8)), createdAt: stamp(m4),
      },
    ];

    const deadlines = [
      { id: 'dl-1', meetingId: 'm-q4-roadmap', label: 'Architecture sign-off', dueDate: toISODate(addDays(today, -2)), linkedActionItemId: 'a-1', isCompleted: false },
      { id: 'dl-2', meetingId: 'm-design-review', label: 'Design QA handoff', dueDate: toISODate(addDays(today, 1)), linkedActionItemId: 'a-5', isCompleted: false },
      { id: 'dl-3', meetingId: 'm-release-readiness', label: 'Internal beta freeze', dueDate: toISODate(addDays(today, 4)), linkedActionItemId: 'a-6', isCompleted: false },
      { id: 'dl-4', meetingId: 'm-release-readiness', label: 'Release notes publication', dueDate: toISODate(addDays(today, 7)), linkedActionItemId: null, isCompleted: false },
      { id: 'dl-5', meetingId: 'm-onboarding-retro', label: 'Onboarding metrics review', dueDate: toISODate(addDays(today, -4)), linkedActionItemId: 'a-9', isCompleted: false },
    ];

    return {
      version: 1,
      participants,
      meetings,
      decisions,
      actionItems,
      deadlines,
      themeMode: 'system',
      emailSignature: 'Best regards,\nMeetingMemo Team',
    };
  }

  MM.data = {
    uid,
    dayOnly,
    addDays,
    parseISODate,
    toISODate,
    daysBetween,
    formatDate,
    formatDuration,
    formatDurationCompact,
    dueStatus,
    createSeedData,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = MM.data;
})(typeof window !== 'undefined' ? window : globalThis);
