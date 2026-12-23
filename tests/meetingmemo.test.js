/* MeetingMemo — offline logic unit tests (node --test tests/meetingmemo.test.js). */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const base = path.join(__dirname, '..', 'js');
for (const file of ['data.js', 'parser.js', 'services.js', 'store.js']) {
  require(path.join(base, file));
}

const MM = globalThis.MM;
const TODAY = new Date(2026, 11, 23); // Tuesday

test('seed data contains participants, meetings, decisions, actions and deadlines', () => {
  const seed = MM.data.createSeedData(TODAY);
  assert.equal(seed.participants.length, 4);
  assert.equal(seed.meetings.length, 4);
  assert.ok(seed.decisions.length >= 6);
  assert.ok(seed.actionItems.length >= 10);
  assert.ok(seed.deadlines.length >= 5);
  assert.ok(seed.actionItems.some((a) => !a.isCompleted && a.dueDate < MM.data.toISODate(TODAY)));
  assert.ok(seed.actionItems.some((a) => !a.isCompleted && a.dueDate === MM.data.toISODate(TODAY)));
  assert.ok(seed.actionItems.some((a) => !a.isCompleted && a.dueDate > MM.data.toISODate(TODAY)));
});

test('parser separates decisions, actions and deadlines with @assignee matching', () => {
  const seed = MM.data.createSeedData(TODAY);
  const notes = [
    'Discussion about launch plan',
    'Decision: Ship offline notes first',
    'We agreed to freeze design tokens',
    'Action: @Priya finalize local JSON schema by tomorrow',
    'Action: @Rohan share wireframes in Figma urgent',
    'Maya will prepare the QA checklist',
    'Deadline: Architecture sign-off next Friday',
  ].join('\n');

  const result = MM.parser.parse({
    rawNotes: notes,
    meetingId: 'm-test',
    participants: seed.participants,
    referenceDate: TODAY,
  });

  assert.equal(result.decisions.length, 2);
  assert.equal(result.actionItems.length, 3);
  assert.equal(result.deadlines.length, 1);

  assert.equal(result.actionItems[0].assigneeId, 'p-priya');
  assert.equal(result.actionItems[0].dueDate, MM.data.toISODate(MM.data.addDays(TODAY, 1)));
  assert.equal(result.actionItems[0].title, 'Finalize local JSON schema');
  assert.equal(result.actionItems[1].assigneeId, 'p-rohan');
  assert.equal(result.actionItems[1].priority, 'high');
  assert.equal(result.actionItems[2].assigneeId, 'p-maya');
  assert.equal(result.deadlines[0].label, 'Architecture sign-off');
  assert.equal(MM.services.asDate(result.deadlines[0].dueDate).getDay(), 5); // Friday
  assert.ok(MM.data.daysBetween(MM.services.asDate(result.deadlines[0].dueDate), TODAY) > 7);
});

test('parser handles ISO, slash, month-day, relative days and EOD dates', () => {
  const cases = [
    ['submit by 2026-12-30', '2026-12-30'],
    ['submit by 30/12/2026', '2026-12-30'],
    ['submit by Dec 30', '2026-12-30'],
    ['submit in 5 days', MM.data.toISODate(MM.data.addDays(TODAY, 5))],
    ['submit 2 days ago', MM.data.toISODate(MM.data.addDays(TODAY, -2))],
    ['submit today EOD', MM.data.toISODate(TODAY)],
  ];
  for (const [input, expected] of cases) {
    const result = MM.parser.extractDate(input, TODAY);
    assert.equal(MM.data.toISODate(result.date), expected, input);
  }
});

test('email summary service formats minutes and builds mailto URI', () => {
  const seed = MM.data.createSeedData(TODAY);
  const meeting = seed.meetings[0];
  const attendees = seed.participants.filter((p) => meeting.participantIds.includes(p.id));
  const decisions = seed.decisions.filter((d) => d.meetingId === meeting.id);
  const actionItems = seed.actionItems.filter((a) => a.meetingId === meeting.id);
  const deadlines = seed.deadlines.filter((d) => d.meetingId === meeting.id);

  const subject = MM.services.buildSubject(meeting);
  const body = MM.services.buildPlainTextBody({
    meeting, attendees, decisions, actionItems, deadlines, signature: 'Best regards, Team',
  });
  assert.match(subject, /Q4 Mobile Roadmap Sync/);
  assert.match(body, /DECISIONS \(2\)/);
  assert.match(body, /ACTION ITEMS \(2\)/);
  assert.match(body, /DEADLINES \(1\)/);
  assert.match(body, /Priya Nair/);
  assert.match(body, /Best regards, Team/);

  const uri = MM.services.buildMailtoUri({
    recipients: ['aarav@example.com', 'priya@example.com'],
    subject, body,
  });
  assert.ok(uri.startsWith('mailto:aarav@example.com,priya@example.com?subject='));
  assert.ok(uri.includes('%20'));
});

test('follow-up service computes stats, ageing and grouping', async () => {
  const repo = new MM.store.InMemoryStorageRepository();
  const store = new MM.store.MeetingStore(repo);
  await store.load();
  const stats = store.stats(TODAY);
  assert.equal(stats.totalActions, 10);
  assert.equal(stats.completedActions, 2);
  assert.equal(stats.pendingActions, 8);
  assert.equal(stats.overdueActions, 3);
  assert.equal(stats.dueTodayActions, 1);

  const pending = store.pendingFollowUps(TODAY);
  assert.equal(pending.length, 8);
  assert.equal(pending[0].isOverdue, true);
  assert.ok(pending[0].ageDays > 0);
  assert.ok(MM.services.groupByMeeting(pending).length >= 3);
  assert.ok(MM.services.groupByAssignee(pending).length >= 3);
});

test('store creates a meeting from notes, toggles items, reparses and persists', async () => {
  const repo = new MM.store.InMemoryStorageRepository();
  const store = new MM.store.MeetingStore(repo);
  await store.load();
  const people = store.participants();
  const meeting = store.createMeetingWithNotes({
    title: 'Sprint Planning',
    date: TODAY,
    durationSeconds: 125,
    participantIds: [people[0].id, people[1].id],
    hadRecordingSession: true,
    rawNotes: [
      'Decision: Adopt weekly demos',
      'Action: @Aarav share agenda by tomorrow',
      'Deadline: Demo day in 4 days',
    ].join('\n'),
  });
  assert.equal(store.decisionsForMeeting(meeting.id).length, 1);
  const actions = store.actionItemsForMeeting(meeting.id);
  assert.equal(actions.length, 1);
  assert.equal(actions[0].assigneeId, people[0].id);
  assert.equal(store.deadlinesForMeeting(meeting.id).length, 1);

  store.toggleActionItem(actions[0].id);
  assert.equal(store.actionItems().find((a) => a.id === actions[0].id).isCompleted, true);

  const reparsed = store.reparseMeeting(meeting.id, 'Decision: New direction\nAction: @Priya refresh roadmap');
  assert.equal(reparsed.decisions.length, 1);
  assert.equal(reparsed.actionItems.length, 1);
  assert.equal(store.actionItemsForMeeting(meeting.id)[0].assigneeId, people[1].id);

  const reloaded = new MM.store.MeetingStore(repo);
  await reloaded.load();
  assert.equal(reloaded.meetingById(meeting.id).title, 'Sprint Planning');
  assert.equal(reloaded.decisionsForMeeting(meeting.id)[0].text, 'New direction');
});

test('settings mutations, reset and clear all work offline', async () => {
  const repo = new MM.store.InMemoryStorageRepository();
  const store = new MM.store.MeetingStore(repo);
  await store.load();
  store.setThemeMode('dark');
  store.setEmailSignature('Cheers, Alex');
  assert.equal(store.themeMode(), 'dark');
  assert.equal(store.emailSignature(), 'Cheers, Alex');

  store.clearAllData();
  assert.equal(store.meetings().length, 0);
  assert.equal(store.participants().length, 0);
  assert.equal(store.themeMode(), 'dark');

  store.resetToSampleData();
  assert.equal(store.meetings().length, 4);
  assert.equal(store.participants().length, 4);
  assert.equal(store.themeMode(), 'dark');
});
