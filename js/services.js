/* MeetingMemo — email summary and follow-up analytics services. */
(function (root) {
  'use strict';

  const MM = root.MM || (root.MM = {});
  const data = MM.data;

  function asDate(value) {
    if (!value) return null;
    if (value instanceof Date) return value;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  function buildSubject(meeting) {
    return `MeetingMemo: ${meeting.title} (${data.formatDate(asDate(meeting.date), 'short')})`;
  }

  function buildPlainTextBody(context) {
    const meeting = context.meeting;
    const attendees = context.attendees || [];
    const decisions = context.decisions || [];
    const actionItems = context.actionItems || [];
    const deadlines = context.deadlines || [];
    const signature = (context.signature || 'Sent via MeetingMemo').trim();
    const attendeeById = new Map(attendees.map((p) => [p.id, p]));

    const lines = [];
    lines.push(`MEETING SUMMARY: ${meeting.title}`);
    lines.push(`Date: ${data.formatDate(asDate(meeting.date), 'long')}`);
    if (meeting.durationSeconds > 0) {
      lines.push(`Duration: ${data.formatDurationCompact(meeting.durationSeconds)}`);
    }
    if (attendees.length) {
      lines.push(`Attendees: ${attendees.map((p) => p.name).join(', ')}`);
    }
    lines.push('');

    lines.push(`DECISIONS (${decisions.length})`);
    lines.push('----------------------------------------');
    if (!decisions.length) {
      lines.push('- None recorded');
    } else {
      decisions.forEach((d, index) => lines.push(`${index + 1}. ${d.text}`));
    }
    lines.push('');

    lines.push(`ACTION ITEMS (${actionItems.length})`);
    lines.push('----------------------------------------');
    if (!actionItems.length) {
      lines.push('- None assigned');
    } else {
      for (const item of actionItems) {
        const marker = item.isCompleted ? '[x]' : '[ ]';
        const owner = item.assigneeId
          ? (attendeeById.get(item.assigneeId)?.name || 'Assigned')
          : 'Unassigned';
        const due = item.dueDate
          ? ` | Due: ${data.formatDate(asDate(item.dueDate), 'short')}`
          : '';
        lines.push(`${marker} ${item.title} — ${owner}${due}`);
      }
    }
    lines.push('');

    lines.push(`DEADLINES (${deadlines.length})`);
    lines.push('----------------------------------------');
    if (!deadlines.length) {
      lines.push('- None noted');
    } else {
      for (const deadline of deadlines) {
        const marker = deadline.isCompleted ? '[x]' : '[ ]';
        lines.push(`${marker} ${deadline.label} — ${data.formatDate(asDate(deadline.dueDate), 'short')}`);
      }
    }

    if (signature) {
      lines.push('');
      lines.push('--');
      lines.push(signature);
    }
    return lines.join('\n');
  }

  function buildMailtoUri(options) {
    const recipients = (options.recipients || [])
      .map((email) => String(email || '').trim())
      .filter(Boolean)
      .join(',');
    const subject = encodeURIComponent(options.subject || '');
    const body = encodeURIComponent(options.body || '');
    return `mailto:${recipients}?subject=${subject}&body=${body}`;
  }

  function isOverdue(item, reference) {
    if (item.isCompleted || !item.dueDate) return false;
    return data.daysBetween(asDate(item.dueDate), reference || new Date()) < 0;
  }

  function isDueToday(item, reference) {
    if (item.isCompleted || !item.dueDate) return false;
    return data.daysBetween(asDate(item.dueDate), reference || new Date()) === 0;
  }

  function computeStats(snapshot, reference) {
    const today = reference || new Date();
    const actions = snapshot.actionItems || [];
    const deadlines = snapshot.deadlines || [];
    let completedActions = 0;
    let pendingActions = 0;
    let overdueActions = 0;
    let dueTodayActions = 0;

    for (const item of actions) {
      if (item.isCompleted) {
        completedActions++;
      } else {
        pendingActions++;
        if (isOverdue(item, today)) overdueActions++;
        else if (isDueToday(item, today)) dueTodayActions++;
      }
    }

    let upcomingDeadlines = 0;
    let overdueDeadlines = 0;
    for (const deadline of deadlines) {
      if (deadline.isCompleted) continue;
      if (isOverdue(deadline, today)) overdueDeadlines++;
      else upcomingDeadlines++;
    }

    return {
      totalActions: actions.length,
      completedActions,
      pendingActions,
      overdueActions,
      dueTodayActions,
      upcomingDeadlines,
      overdueDeadlines,
      completionRate: actions.length ? completedActions / actions.length : 0,
    };
  }

  function pendingFollowUps(snapshot, reference) {
    const today = data.dayOnly(reference || new Date());
    const meetingMap = new Map((snapshot.meetings || []).map((m) => [m.id, m]));
    const participantMap = new Map((snapshot.participants || []).map((p) => [p.id, p]));

    const entries = [];
    for (const item of snapshot.actionItems || []) {
      if (item.isCompleted) continue;
      const meeting = meetingMap.get(item.meetingId) || null;
      const assignee = item.assigneeId ? (participantMap.get(item.assigneeId) || null) : null;
      const origin = data.dayOnly(asDate(meeting?.date || item.createdAt) || today);
      const ageDays = Math.max(0, data.daysBetween(today, origin));
      const daysUntilDue = item.dueDate
        ? data.daysBetween(asDate(item.dueDate), today)
        : null;
      const overdue = daysUntilDue !== null && daysUntilDue < 0;
      entries.push({ item, meeting, assignee, ageDays, daysUntilDue, isOverdue: overdue });
    }

    entries.sort((a, b) => {
      if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
      if (a.daysUntilDue !== null && b.daysUntilDue !== null) {
        const cmp = a.daysUntilDue - b.daysUntilDue;
        if (cmp !== 0) return cmp;
      } else if (a.daysUntilDue !== null) {
        return -1;
      } else if (b.daysUntilDue !== null) {
        return 1;
      }
      return b.ageDays - a.ageDays;
    });

    return entries;
  }

  function groupEntries(entries, keyFn) {
    const groups = new Map();
    for (const entry of entries) {
      const key = keyFn(entry);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(entry);
    }
    return Array.from(groups.entries()).map(([key, items]) => ({ key, items }));
  }

  function groupByMeeting(entries) {
    return groupEntries(entries, (e) => e.meeting?.title || 'Unlinked Meeting');
  }

  function groupByAssignee(entries) {
    return groupEntries(entries, (e) => e.assignee?.name || 'Unassigned');
  }

  MM.services = {
    asDate,
    buildSubject,
    buildPlainTextBody,
    buildMailtoUri,
    isOverdue,
    isDueToday,
    computeStats,
    pendingFollowUps,
    groupByMeeting,
    groupByAssignee,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = MM.services;
})(typeof window !== 'undefined' ? window : globalThis);
