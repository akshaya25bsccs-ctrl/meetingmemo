# MeetingMemo — Implementation Plan (Web Build)

## 1. Goal

**App name:** MeetingMemo
**Package / ID:** `meetingmemo` (offline-first web application)
**Delivery:** Dependency-free static web build, runnable directly from `index.html` or any static HTTP server. No Flutter SDK, build step, or account required.

**Problem & Solution (restated):**
MeetingMemo is an offline-first meeting assistant with a live notes session and timer. It automatically separates notes into **Decisions**, **Action Items** (assigned to people), and **Deadlines**, tracks pending commitments from past meetings in a **Follow-Up Tracker**, and produces a clean **email summary** ready to send to participants.

**Outcome:**
Clear structured minutes with decisions, action items, and deadlines separated automatically; assigned tasks with owners and due dates; a follow-up tracker showing which commitments from past meetings are still pending.

---

## 2. Screens & Navigation

### Bottom Navigation Bar — 4 tabs
| Tab | Contents |
|---|---|
| **Meetings** | Searchable archive of meetings with filter chips (All / Recorded / Summary Sent / Needs Summary), participant avatars, parsed counts, and a **Create Meeting** action. |
| **Follow-Up** | Cross-meeting pending commitment tracker with stat cards, status filters, grouping (By Meeting / By Assignee / Flat), ageing/overdue badges, and one-tap resolve. |
| **Deadlines** | Chronological deadline board with status filters, overdue/today/upcoming badges, linked meeting/assignee, and add/edit/complete/delete. |
| **Settings** | Theme mode (System / Light / Dark), team directory CRUD (name, email, role), default email signature, data export/import, and sample data reset / clear all. |

### Secondary Screens / Sheets
- **Create Meeting / Live Notes** — recording session timer (start/pause/reset), meeting title, date, participant chips, quick cue chips (`Decision:`, `Action:`, `Deadline:`, `@Name`, date cues), live notes editor, real-time auto-parsed preview, **Save & Parse**.
- **Meeting Detail** — header with date/duration/attendees/status, sub-tabs **Decisions**, **Action Items**, **Deadlines**, **Raw Notes** (edit + re-parse), full CRUD, rename/delete meeting, and **Email Summary**.
- **Email Summary Sheet** — recipient checklist, subject, formatted plain-text minutes, **Open Email App** (`mailto:`), **Copy Summary**, **Mark Sent**.
- **Editors** — action item editor (assignee, due date, priority, meeting), deadline editor, decision editor, team member editor.

---

## 3. Data Model & Offline-First Persistence

| Model | Fields |
|---|---|
| `Participant` | `id`, `name`, `email`, `role`, `colorHex` |
| `Meeting` | `id`, `title`, `date`, `durationSeconds`, `participantIds`, `rawNotes`, `hadRecordingSession`, `summarySentAt`, `createdAt`, `updatedAt` |
| `DecisionItem` | `id`, `meetingId`, `text`, `createdAt` |
| `ActionItem` | `id`, `meetingId`, `title`, `assigneeId`, `dueDate`, `isCompleted`, `priority` (`low`/`medium`/`high`), `sourceLine`, `completedAt`, `createdAt` |
| `DeadlineItem` | `id`, `meetingId`, `label`, `dueDate`, `linkedActionItemId`, `isCompleted` |

- **Persistence:** versioned JSON in `localStorage` (`meetingmemo.v1`) behind `StorageRepository` (`LocalStorageRepository` with in-memory fallback). Works offline in Chrome/Edge/Firefox with no database setup.
- **Seed data:** 4 team members and 4 realistic meetings with decisions, assigned action items, deadlines, overdue and pending follow-ups; dates are relative to the current day so overdue/upcoming states stay meaningful. Reset or clear from Settings.

### Deterministic Offline Services
- **NoteParserService** (`js/parser.js`) — rule-based line parser:
  - Decisions: `Decision:` / `DECIDED:` / `Agreed:` or phrases `we decided`, `agreed to`, `approved`, `finalized`.
  - Action Items: `Action:` / `TODO:` / `Task:` / `Follow-up:` or `@Name ...` / `Name will/to ...`; matches `@mentions` and first names against the team directory; extracts due dates and priority cues.
  - Deadlines: `Deadline:` / `Due:` / `Milestone:` and inline `by <date>`; parses `YYYY-MM-DD`, `DD/MM[/YYYY]`, `MMM DD[, YYYY]`, `today`, `EOD`, `tomorrow`, `[next|this] <weekday>`, `in N days`, `N days ago`.
- **EmailSummaryService** (`js/services.js`) — formats clean plain-text minutes and builds a percent-encoded `mailto:` URI with participant recipients, subject, and body.
- **FollowUpService** (`js/services.js`) — computes pending/overdue/due-today stats, completion rate, ageing in days, and grouping by meeting or assignee.

### State Management
- `MeetingStore` (`js/store.js`) — single in-memory store with subscribe/notify listeners, immutable-ish snapshots, and synchronous persistence through `StorageRepository`.

---

## 4. Theme & `lib/` Equivalent Folder Structure

**Material 3–inspired web theme** (`styles.css`): light + dark variants with `prefers-color-scheme` system support and persisted override. Deep Indigo seed `#3949AB`; semantic accents: Decisions Teal `#00897B`, Actions Indigo `#3949AB`, Deadlines Amber `#D97706`, Overdue Rose `#E11D48`, Completed Emerald `#059669`. Rounded 16px cards, generous spacing, accessible contrast, mobile-first responsive shell with fixed 4-tab bottom navigation.

```text
index.html
styles.css
IMPLEMENTATION_PLAN.md
README.md
js/
├── data.js          # Seed data, IDs, date helpers
├── parser.js        # NoteParserService
├── services.js      # EmailSummaryService, FollowUpService, formatters
├── store.js         # MeetingStore + StorageRepository
├── ui.js            # Icons, DOM helpers, badges, avatars, modal/toast
├── app.js           # Router, shell, shared dialogs
└── screens/
    ├── meetings.js      # Meetings tab + Meeting Detail
    ├── live.js          # Create Meeting / Live Notes
    ├── followup.js      # Follow-Up Tracker tab
    ├── deadlines.js     # Deadlines tab
    └── settings.js      # Settings tab
assets/screenshots/  # Captured verification screenshots
```

---

## 5. Milestones (M1 – M5)

| Milestone | Deliverables | Verification |
|---|---|---|
| **M1 — Foundation & Theme** | App shell, 4-tab navigation, Material 3 light/dark CSS, models, storage, store, seed data. | `node --check`, store unit tests |
| **M2 — Parser & Live Notes** | Deterministic note parser, real-time preview, recording timer, cue chips, Create Meeting flow. | Parser unit tests (cues, dates, assignees) |
| **M3 — Meetings & Detail** | Search/filter archive, structured detail tabs, Decisions/Actions/Deadlines CRUD, raw notes re-parse, email summary sheet. | Service + UI integration checks |
| **M4 — Follow-Up & Deadlines** | Follow-Up tracker with stats/grouping/ageing, Deadlines tab with filters and CRUD. | Follow-up stats/grouping tests |
| **M5 — Settings & Polish** | Theme toggle, team directory CRUD, signature, reset/clear/export, empty states, responsive polish, final browser smoke check. | Full test suite + browser smoke test |

---

## 6. Verification Plan

1. `node --check` on every JS file → 0 syntax errors.
2. `node --test tests/*.test.js` → parser, services, store, and seed data tests pass.
3. Serve with `python -m http.server 8080` and check HTTP 200 for `index.html`, `styles.css`, and all `js/` files.
4. Capture at least one real browser screenshot into `assets/screenshots/`.

---

## 7. Risks / Open Questions

1. **Flutter SDK absent:** `flutter` and `dart` are not installed on this machine; a Flutter web build could not be compiled or verified. Delivering a zero-dependency web build avoids asking for an install and runs immediately in any browser.
2. **Email sending:** Sending directly over SMTP needs credentials; the app uses a pre-filled `mailto:` draft plus one-tap Copy Summary, exactly as described in the plan.
3. **Audio recording:** Live capture uses a session timer plus live typed notes and an offline rule-based parser so it works identically offline in every browser without mic permissions or cloud transcription.
