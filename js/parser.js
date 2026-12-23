/* MeetingMemo — deterministic offline rule-based live note parser. */
(function (root) {
  'use strict';

  const MM = root.MM || (root.MM = {});
  const uid = MM.data.uid;
  const dayOnly = MM.data.dayOnly;
  const addDays = MM.data.addDays;

  const BULLET_PREFIX = /^(?:[-*•]\s+|\d+[.)]\s+)/;
  const DECISION_PREFIX = /^(?:decision|decided|agreed)\s*[:\-]\s*/i;
  const ACTION_PREFIX = /^(?:action(?:\s+item)?|todo|task|follow[\s\-]?up)\s*[:\-]\s*/i;
  const DEADLINE_PREFIX = /^(?:deadline|due(?:\s+date)?|milestone)\s*[:\-]\s*/i;
  const DECISION_PHRASE = /\b(?:we\s+decided|decided\s+to|agreed\s+to|approved|finalized|consensus\s+is|confirmed\s+that)\b/i;
  const MENTION = /@([A-Za-z][A-Za-z0-9._-]*)/;
  const ISO_DATE = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/;
  const SLASH_DATE = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/;
  const MONTH_DAY = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:,?\s*(\d{4}))?\b/i;
  const NEXT_WEEKDAY = /\b(next|this)?\s*(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)\b/i;
  const IN_DAYS = /\bin\s+(\d{1,3})\s+days?\b/i;
  const DAYS_AGO = /\b(\d{1,3})\s+days?\s+ago\b/i;
  const TRAILING_DUE = /\s*(?:[-–—|,;]\s*)?\b(?:by|due(?:\s+on)?|before|on)\s*$/i;
  const PRIORITY_TAG = /\s*\((?:high|medium|low)(?:\s+priority)?|urgent|asap|p0|p1\)\s*/i;

  const MONTHS = {
    jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3,
    apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
    aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10,
    october: 10, nov: 11, november: 11, dec: 12, december: 12,
  };

  const WEEKDAYS = {
    mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2,
    wed: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4,
    fri: 5, friday: 5, sat: 6, saturday: 6, sun: 0, sunday: 0,
  };

  function validDate(year, month, day) {
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) {
      return date;
    }
    return null;
  }

  function removeMatch(input, match) {
    const before = input.slice(0, match.index);
    const after = input.slice(match.index + match[0].length);
    return `${before} ${after}`.replace(/\s{2,}/g, ' ').trim();
  }

  function capitalize(text) {
    const trimmed = String(text || '').trim();
    return trimmed ? trimmed[0].toUpperCase() + trimmed.slice(1) : trimmed;
  }

  function extractDate(input, today) {
    let match = ISO_DATE.exec(input);
    if (match) {
      const date = validDate(Number(match[1]), Number(match[2]), Number(match[3]));
      if (date) return { date, cleanedText: removeMatch(input, match) };
    }

    match = DAYS_AGO.exec(input);
    if (match) {
      return { date: addDays(today, -Number(match[1])), cleanedText: removeMatch(input, match) };
    }

    match = IN_DAYS.exec(input);
    if (match) {
      return { date: addDays(today, Number(match[1])), cleanedText: removeMatch(input, match) };
    }

    match = MONTH_DAY.exec(input);
    if (match) {
      const month = MONTHS[match[1].toLowerCase()];
      const day = Number(match[2]);
      const year = match[3] ? Number(match[3]) : today.getFullYear();
      if (month) {
        let date = validDate(year, month, day);
        if (date && !match[3] && MM.data.daysBetween(date, today) < -60) {
          date = validDate(year + 1, month, day);
        }
        if (date) return { date, cleanedText: removeMatch(input, match) };
      }
    }

    match = SLASH_DATE.exec(input);
    if (match) {
      const day = Number(match[1]);
      const month = Number(match[2]);
      let year = today.getFullYear();
      if (match[3]) {
        const parsed = Number(match[3]);
        year = parsed < 100 ? 2000 + parsed : parsed;
      }
      const date = validDate(year, month, day);
      if (date) return { date, cleanedText: removeMatch(input, match) };
    }

    match = /\b(today|eod|end\s+of\s+day)\b/i.exec(input);
    if (match) return { date: today, cleanedText: removeMatch(input, match) };

    match = /\btomorrow\b/i.exec(input);
    if (match) return { date: addDays(today, 1), cleanedText: removeMatch(input, match) };

    match = NEXT_WEEKDAY.exec(input);
    if (match) {
      const modifier = (match[1] || '').toLowerCase();
      const target = WEEKDAYS[match[2].toLowerCase()];
      if (target !== undefined) {
        let delta = target - today.getDay();
        if (delta <= 0) delta += 7;
        if (modifier === 'next' && today.getDay() < target) delta += 7;
        return { date: addDays(today, delta), cleanedText: removeMatch(input, match) };
      }
    }

    return { date: null, cleanedText: input };
  }

  function firstName(participant) {
    return String(participant.name || '').trim().split(/\s+/)[0] || '';
  }

  function matchAssignee(text, participants) {
    if (!participants || !participants.length) return null;
    const mention = MENTION.exec(text);
    if (mention) {
      const token = mention[1].toLowerCase();
      for (const p of participants) {
        const full = String(p.name || '').toLowerCase();
        const first = firstName(p).toLowerCase();
        if (first === token || full === token || full.replace(/\s+/g, '') === token || full.replace(/\s+/g, '.') === token) {
          return p.id;
        }
      }
    }
    const lower = text.toLowerCase();
    for (const p of participants) {
      const first = firstName(p).toLowerCase();
      if (first.length < 2) continue;
      const pattern = new RegExp(`\\b${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (pattern.test(lower)) return p.id;
    }
    return null;
  }

  function matchNameWillOrTo(line, participants) {
    for (const p of participants || []) {
      const first = firstName(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (!first) continue;
      const pattern = new RegExp(`^${first}\\s+(?:will|to|should|needs\\s+to)\\s+\\S+`, 'i');
      if (pattern.test(line)) return p.id;
    }
    return null;
  }

  function detectPriority(text) {
    const lower = text.toLowerCase();
    if (/\b(urgent|asap|critical|blocker|high\s+priority|p0|p1)\b/.test(lower)) return 'high';
    if (/\b(low\s+priority|nice\s+to\s+have|when\s+possible|p3)\b/.test(lower)) return 'low';
    return 'medium';
  }

  function cleanDeadlineLabel(text) {
    return text
      .replace(TRAILING_DUE, '')
      .replace(/\s*[-–—:,;]\s*$/, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function buildActionItem(body, sourceLine, meetingId, participants, today, now) {
    const extracted = extractDate(body, today);
    const assigneeId = matchAssignee(body, participants);
    const priority = detectPriority(body);
    let cleaned = extracted.cleanedText
      .replace(/^@[A-Za-z][A-Za-z0-9._-]*\s*/, '')
      .replace(TRAILING_DUE, '')
      .replace(PRIORITY_TAG, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (!cleaned) cleaned = body.trim();
    if (!cleaned) return null;

    return {
      id: uid('a'),
      meetingId,
      title: capitalize(cleaned),
      assigneeId,
      dueDate: extracted.date ? MM.data.toISODate(extracted.date) : null,
      isCompleted: false,
      priority,
      sourceLine,
      completedAt: null,
      createdAt: now.toISOString(),
    };
  }

  function parse(options) {
    const rawNotes = String((options && options.rawNotes) || '');
    const meetingId = (options && options.meetingId) || 'preview';
    const participants = (options && options.participants) || [];
    const reference = (options && options.referenceDate)
      ? dayOnly(options.referenceDate)
      : dayOnly(new Date());
    const now = new Date();

    const decisions = [];
    const actionItems = [];
    const deadlines = [];

    for (const originalLine of rawNotes.split(/\r?\n/)) {
      const trimmed = originalLine.trim();
      if (!trimmed) continue;
      const line = trimmed.replace(BULLET_PREFIX, '').trim();
      if (!line) continue;

      if (DECISION_PREFIX.test(line)) {
        const text = line.replace(DECISION_PREFIX, '').trim();
        if (text) {
          decisions.push({ id: uid('d'), meetingId, text: capitalize(text), createdAt: now.toISOString() });
        }
        continue;
      }

      if (DEADLINE_PREFIX.test(line)) {
        const body = line.replace(DEADLINE_PREFIX, '').trim();
        const extracted = extractDate(body, reference);
        const label = cleanDeadlineLabel(extracted.cleanedText);
        if (label) {
          deadlines.push({
            id: uid('dl'),
            meetingId,
            label: capitalize(label),
            dueDate: MM.data.toISODate(extracted.date || addDays(reference, 7)),
            linkedActionItemId: null,
            isCompleted: false,
          });
        }
        continue;
      }

      if (ACTION_PREFIX.test(line)) {
        const body = line.replace(ACTION_PREFIX, '').trim();
        const item = buildActionItem(body, trimmed, meetingId, participants, reference, now);
        if (item) actionItems.push(item);
        continue;
      }

      if (DECISION_PHRASE.test(line)) {
        decisions.push({ id: uid('d'), meetingId, text: capitalize(line), createdAt: now.toISOString() });
        continue;
      }

      const hasMention = MENTION.test(line);
      const ownerWill = matchNameWillOrTo(line, participants);
      if (hasMention || ownerWill) {
        const item = buildActionItem(line, trimmed, meetingId, participants, reference, now);
        if (item) actionItems.push(item);
        continue;
      }

      if (/\b(?:due|deadline|by)\b/i.test(line)) {
        const extracted = extractDate(line, reference);
        if (extracted.date) {
          const label = cleanDeadlineLabel(extracted.cleanedText);
          if (label) {
            deadlines.push({
              id: uid('dl'),
              meetingId,
              label: capitalize(label),
              dueDate: MM.data.toISODate(extracted.date),
              linkedActionItemId: null,
              isCompleted: false,
            });
          }
        }
      }
    }

    return { decisions, actionItems, deadlines };
  }

  MM.parser = { parse, extractDate, matchAssignee, detectPriority };
  if (typeof module !== 'undefined' && module.exports) module.exports = MM.parser;
})(typeof window !== 'undefined' ? window : globalThis);
