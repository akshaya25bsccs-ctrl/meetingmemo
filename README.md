# MeetingMemo

Offline-first meeting assistant web app built from `PROMPT.md` and `IMPLEMENTATION_PLAN.md`.

## Features

- **4 tabs:** Meetings, Follow-Up, Deadlines, Settings
- **Create Meeting / Live Notes:** recording-session timer, participant chips, quick cue chips (`Decision:`, `Action:`, `Deadline:`, `@Name`, date cues), live notes editor and real-time auto-parsed preview
- **Decisions:** auto-extracted from tagged or natural-language lines, with full edit/add/delete
- **Action Items with assignee:** `@mention` and name matching against the team directory, due-date extraction, priority detection, completion toggle and editor sheet
- **Deadlines:** dedicated chronological board with overdue/today/upcoming filters and CRUD
- **Email Summary:** formatted plain-text minutes with recipient checklist, `mailto:` draft, Copy Summary and Mark Sent
- **Follow-Up Tracker:** pending commitments from past meetings across all meetings, with stats, ageing badges, grouping (by meeting / by assignee / flat) and one-tap resolve
- **Settings:** System / Light / Dark theme, team directory CRUD, email signature, JSON export/import, reset sample data or clear all
- **Sample meetings data:** 4 team members and 4 realistic meetings loaded on first run
- **Offline-first:** all data persisted in browser `localStorage` (`meetingmemo.v1`); no login, no API keys, no external dependencies

## Run

Open `index.html` directly in a browser, or serve locally:

```powershell
python -m http.server 8080
# then visit http://localhost:8080
```

## Verify

```powershell
node --check js/data.js         # repeat for each js file
node --test tests/meetingmemo.test.js
```

## Structure

```text
index.html          App shell and script boot
styles.css          Material 3 inspired light/dark theme
js/data.js          Date helpers and sample seed data
js/parser.js        Deterministic offline note parser
js/services.js      Email summary and follow-up analytics
js/store.js         Offline state store and localStorage repository
js/ui.js            Icons, badges, avatars, modals, toasts
js/app.js           Shell, navigation, theme, shared dialogs
js/screens/         Meetings + Detail, Live Notes, Follow-Up, Deadlines, Settings
tests/              Node unit tests
assets/screenshots/ Browser verification screenshots
```
