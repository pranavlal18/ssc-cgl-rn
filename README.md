<p align="center">
  <img src="assets/icon.png" alt="SSC Mock app icon" width="112" height="112" />
</p>

<h1 align="center">SSC Mock</h1>

<p align="center">
  <b>Offline-first exam preparation for SSC CGL 2027, RRB NTPC / Station Master and other competitive exams.</b><br/>
  Practice questions, previous-year papers, full mocks, study tracking and an adaptive daily plan — all on your phone, no account, no ads.
</p>

<p align="center">
  <img alt="Expo SDK 58" src="https://img.shields.io/badge/Expo%20SDK-58-000020?logo=expo&logoColor=white" />
  <img alt="React Native 0.88" src="https://img.shields.io/badge/React%20Native-0.88-61dafb?logo=react&logoColor=black" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white" />
  <img alt="Platforms" src="https://img.shields.io/badge/Platforms-Android%20%7C%20iOS-3ddc84?logo=android&logoColor=white" />
  <img alt="Offline first" src="https://img.shields.io/badge/Offline-first-2563eb" />
  <img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-138808" />
</p>

---

## Table of Contents

- [About](#about)
- [Content at a Glance](#content-at-a-glance)
- [Features](#features)
  - [Exam Tracks & Modes](#exam-tracks--modes)
  - [Practice & Tests](#practice--tests)
  - [Mock Tests & Official Papers](#mock-tests--official-papers)
  - [Study Resources](#study-resources)
  - [Study Tracker & Daily Plan](#study-tracker--daily-plan)
  - [Improve Hub](#improve-hub)
  - [Progress, Rewards & Personalisation](#progress-rewards--personalisation)
- [Screens & Navigation](#screens--navigation)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Building & Shipping](#building--shipping)
- [Content Pipelines](#content-pipelines)
- [Privacy](#privacy)
- [Disclaimer](#disclaimer)
- [License](#license)

---

## About

**SSC Mock** is a cross-platform React Native app built with Expo Router. It bundles the complete question bank, notes and previous-year papers as a local SQLite database so every feature works with zero network connection. The only online features are optional refreshes of Current Affairs and dated official exam papers, plus over-the-air app updates.

The app is built around one idea: **know exactly what to study today**. Practice results feed an on-device analytics layer that ranks weak chapters, schedules revisions and composes a day-by-day study plan that respects your exam date, available time and manual picks.

## Content at a Glance

| Content | Size |
| --- | --- |
| GK, English & topic-wise question bank | **38,863 questions** across **27 topics** and **439 chapters** |
| Quantitative Aptitude + Reasoning | **10,794 questions** across **48 chapters**, **322 exercise types** and **1,132 practice sets** |
| Previous-year papers (PYQ) | **13,859 questions** in **628 sets** — **130 full papers** across **SSC CGL, SSC CHSL, SSC MTS, SSC CPO and RRB NTPC** |
| One-Liners | **38,513 quick-revision facts** across **37 subjects** and **496 chapters** |
| Current Affairs | Daily news highlights generated from The Hindu + PIB, refreshed twice a day |
| Exam patterns & shortcuts | **5 pattern guides** (SSC CGL Tier-I/II, RRB CBT-1, CBT-2 Station Master, SM CBAT) and **59 curated tricks** |
| Official dated papers | Downloadable real exam papers (e.g. SSC CGL Tier-I 30 Sep 2026 Shift 2 · 100 Q) |
| Mock tests | SSC CGL quick mocks, full 100-question mocks, RRB NTPC CBT-1 and Station Master CBT-2 mocks |
| Station Master CBAT | 5 psycho-test batteries with short-drill and real-exam-length modes |
| Speed Math drills | 5 timed mental-math modes: squares, cubes, % ↔ fraction, tables, mixed |

---

## Features

### Exam Tracks & Modes

- **Three study tracks** switchable from any main screen: **SSC CGL**, **RRB NTPC / Station Master**, or **Both**.
- Track-aware content everywhere:
  - RRB mode hides English from quizzes, the tracker, plans and weak-area lists (stored English records are preserved).
  - GK/Maths/Reasoning chapters are weighted by exam-specific importance (High / Medium / Normal) when planning.
  - Mock screen shows the right marking scheme: SSC CGL `+2 / −0.5 · 60 min`, RRB NTPC `+1 / −0.33 · 90 min`.
- Profile adapts to the selected track (`SSC CGL Aspirant`, `RRB NTPC · Station Master`, or dual track).

### Practice & Tests

- **Topic-wise Practice Sets** — chapter-wise sets with instant answer checking, explanations, bookmarks and automatic mistake recording. Rewards are paid once per set.
- **Daily Quiz** — 20 questions in 15 minutes, once a day. Any quiz, mock or study mark keeps the daily streak alive.
- **5-Minute Marathon** — up to 60 questions against a 5-minute timer, from one topic or an all-topic mix. Auto-submits when time runs out, with streak and accuracy bonuses.
- **Aptitude Practice** — Quantitative Aptitude and Reasoning with type-wise sets, multi-level difficulty, passage support and per-question timers.
- **Speed Math Drills** — timed mental calculation sprints (Squares 11–35, Cubes 2–20, Percentage ↔ Fraction, Tables 12–25, Mixed) with personal-best tracking and randomized questions/options.
- **Custom Retests** — re-attempt bookmarked questions or mistake questions as a custom quiz.
- **Bookmarks** — save any question while practising and revisit or retest it later.
- **Mistake Tracker with SRS** — every wrong answer is recorded and scheduled with spaced repetition intervals (`1 → 3 → 7 → 14 → 30` days). Filter by topic or "due only", long-press to mark a mistake as learned, or multi-select and remove many at once. Correct answers on a retest can be removed from mistakes in one tap.
- **Station Master CBAT (Psycho)** — 5 strictly-timed batteries:
  1. Intelligence Test
  2. Selective Attention (Odd Digits)
  3. Spatial Scanning (Shortest Route)
  4. Information Ordering (Table)
  5. Operational Judgment / Personality

  Each battery has a **Short Drill** and **Real Exam Length** mode, per-item timers, estimated **T-Score** (pass ≥ 42), accuracy and speed metrics, plus an estimated composite score combining CBT-2 and CBAT (30% merit weight).

### Mock Tests & Official Papers

- **SSC CGL Tier-I Quick Mocks** — 4 sections, 40 questions, 60 minutes, `+2 / −0.5`.
- **SSC CGL Tier-I Full Mocks** — 100 questions, 200 marks, 60 minutes, exact section counts.
- **RRB NTPC CBT-1 Full Mocks** — 100 questions (40 GA + 30 Math + 30 Reasoning), 90 minutes.
- **Station Master CBT-2 Full Mocks** — 120 questions (50 GA + 35 Math + 35 Reasoning), 90 minutes.
- **Exam-player features** — section tabs, mark-for-review, clear response, per-question timer, countdown timer with auto-submit, passage display, answer review after submission, and section-wise score breakdown.
- **Auto-saved mock drafts** — an in-progress mock is persisted automatically and can be resumed or discarded from the Mock tab.
- **Official dated papers** — sync a manifest of real exam papers from GitHub Pages, download a paper once, then attempt it offline with the real marking scheme. Downloaded papers can be removed to save space.
- **Previous-Year Papers (PYQ)** — **130 full papers** and **628 subject-wise sets** across Quant, Reasoning, English and General Awareness for **SSC CGL (20), SSC CHSL (11), SSC MTS (19), SSC CPO (16) and RRB NTPC (64)**. Full papers are composed to each exam's section scheme; more exams appear automatically as paper sets are added to the bundled question bank.

### Study Resources

- **Master Notes** — revision notes built from the question bank: key facts, quick-revision answers and common traps for every chapter, browsable by subject and chapter.
- **One-Liners** — 38,513 bite-sized revision facts across 37 subjects, grouped chapter-wise for rapid recall.
- **Flashcards** — every question in the bank can be used as a flip card; tap to reveal the answer and self-check, chapter-wise.
- **Current Affairs** — daily news highlights tagged by category, with:
  - Date and tag filters,
  - "Saved" filter with per-card bookmarks,
  - Pull-to-refresh sync from a remote feed (bundled offline copy as fallback, local cache),
  - Source links that open in the browser.
- **Global Search** — one search bar across chapters, one-liners, exams and questions, with result-type filters and direct navigation to the matching chapter, exam or question.

### Study Tracker & Daily Plan

The Study Tracker is the planning core of the app. It turns your syllabus into a day-by-day schedule:

- **Coverage dashboard** — overall and per-subject progress, plus High / Medium / Normal priority coverage, with "studied" and "revised" states per chapter.
- **Adaptive revision schedule** — chapters come back for revision after `1, 3, 7, 14, 30, 60` days; a "Due for revision" list always shows what is expiring.
- **Today's Plan** — a composed daily plan that:
  - respects your **daily study-time budget** (10 min to 12 h),
  - targets your **daily chapter goal** (1–12 chapters),
  - puts **manually picked chapters first** (via a searchable chapter picker with undo),
  - fills remaining slots with smart recommendations weighted by exam importance, weak chapters from quizzes, due revisions and new chapters,
  - scales block time to your budget and caps the number of items.
- **Weak from quizzes** — the weakest chapters from your practice history are surfaced right in the tracker.
- **Same-day undo** — every study/revise mark is logged and can be undone for the current day; the full history lives in a separate **Study History** screen.
- **Exam plan settings** — set your exam date (with countdown) and daily study minutes.
- **Chapter browser** — filter and browse the whole catalogue by subject/group with status badges.

### Improve Hub

All analytics are computed on-device and never invented when there is no data:

- **Weak Areas**
  - Ranks weak chapters from attempts, accuracy, mistake count, recency and coverage.
  - **Smart Drill** — a 10-question quiz built from your weakest chapters.
  - **Weakest Sections** ranked from mock and PYQ history, with quick links to practice each section.
  - Honest empty states when there isn't enough practice history yet.
- **Exam Pattern**
  - Detailed pattern guides for SSC CGL Tier-I/II, RRB CBT-1, Station Master CBT-2 and CBAT: sections, question counts, marks, timing, marking scheme, qualifying rules and section time plans.
  - **Score simulator** — enter a target score and accuracy to see attempts needed, correct answers required and wrong answers allowed.
- **Shortcuts & Tricks** — 59 curated shortcuts across Quant (13), Reasoning (13), English (12), GK (10) and exam strategy (11), with worked examples.
- **Mock & CBAT History** — score trends, section breakdowns, accuracy and speed over time for every logged exam and CBAT run.
- **Speed Math Drills** and **Station Master CBAT** are also reachable from the hub.

### Progress, Rewards & Personalisation

- **Coins economy** — `+10` per correct answer, `−3` per wrong answer, streak bonuses (`+5` at 3, `+10` at 5, `+25` at 10 and every 10 after), `+20` for finishing a set, accuracy bonuses (`+30` for 80%+, `+50` for 100%). Skipped questions cost nothing and never break a streak. Mock tests award no coins.
- **Daily streak** — extended by any quiz, mock or study mark; resets if a day is missed; refreshed on app focus so it stays honest across midnight.
- **Result screen** — accuracy, coins earned with a full breakdown, answer summary, and a prompt to remove corrected questions from mistakes after a retest.
- **Settings**
  - Dark mode,
  - Quiz & passage text size (Compact / Normal / Large),
  - Shuffle question order and shuffle answer options (with safe handling of "All of the above" / "Both A and B" options),
  - **Backup & Restore** — export all progress as JSON via the share sheet and restore it by pasting it back,
  - Clear all progress,
  - **App Updates** — in-app OTA check, download and restart-to-apply, with current version and update ID.

---

## Screens & Navigation

Six bottom tabs plus stacked detail screens, built with Expo Router:

| Tab | What it does |
| --- | --- |
| **Home** | Streak & coins, search bar, Daily Quiz card, Study Tracker and Improve entry cards, quick actions, latest Current Affairs |
| **Topics** | All GK / English topics with chapter and question counts |
| **Marathon** | Start a 5-minute marathon from any topic or the all-topic mix |
| **Mock** | Exam-mode switch, resume draft, history banner, official papers, SSC quick/full mocks, RRB CBT-1 and Station Master CBT-2 mocks, PYQ entry |
| **More** | Grid of all study modules (tracker, search, notes, one-liners, flashcards, PYQ, CBAT, current affairs, aptitude, speed math, history, improve, bookmarks, mistakes) |
| **Profile** | Track identity, stats, shortcuts and preferences |

Detail routes cover chapters, quizzes, daily quiz, custom quiz, marathon, results, aptitude, CBAT, PYQ sets and papers, official mock papers, tracker and history, improve screens, settings and about.

---

## Tech Stack

| Layer | Choice |
| --- | --- |
| Framework | **Expo SDK 58**, **React Native 0.88**, **React 19**, **TypeScript (strict)** |
| Routing | **Expo Router** (file-based routes in `app/`) |
| State | **Zustand** + **react-native-mmkv** persistence, sanitised on load, with backup export/import |
| Content | **expo-sqlite** local database (`assets/data/sscmock.db`) built from JSON banks |
| UI | Custom themed components, Ionicons, `@shopify/flash-list`, safe-area & splash-screen modules |
| Updates | **expo-updates** OTA with fingerprint runtime version, EAS Build & Update |
| Tooling | ESLint (`expo lint`), TypeScript (`tsc --noEmit`), Node native test runner for pure-logic tests |

**Offline-first architecture:** the four large content banks (question bank, aptitude, one-liners, PYQ) are compiled into SQLite at build time so Metro/Hermes does not bundle 50+ MB of JSON. `DATA` is hydrated from SQLite at app start; the UI always handles an empty catalogue gracefully.

---

## Project Structure

```text
ssc-cgl-rn/
├── app/                        # Expo Router routes (screens)
│   ├── (tabs)/                 # home, topics, marathon, mock, more, profile
│   ├── study/                  # tracker, notes, one-liners, flashcards, PYQ, aptitude,
│   │                           # CBAT, current affairs, speed math, search, bookmarks, mistakes
│   ├── improve/                # hub, weak areas, exam pattern, tricks, history
│   ├── quiz/                   # daily, marathon, custom, result
│   ├── mock/[mockId].tsx       # mock & official paper player route
│   ├── settings/               # preferences, backup/restore, OTA updates
│   └── about.tsx
├── components/                 # ExamPlayer, QuizPlayer, ExamModeSwitch, pickers, providers
├── lib/                        # pure logic: study planner, stats, strategy, CBAT, mock
│                               # builders, speed math, SRS, theme, data access, CA sync
├── store/useAppStore.ts        # Zustand store, sanitizers, persistence, backup
├── assets/
│   ├── data/                   # JSON content banks, sscmock.db, strategy.json
│   └── BRAND_GUIDELINES.md     # logo, colour and typography system
├── scripts/                    # content DB builder, paper parser/packer, CA fetcher
├── ca-pipeline/                # RSS-based current affairs generator
├── papers/                     # dated official exam paper packs + index.json
├── plugins/                    # Expo config plugins (arm64-only, APK packaging)
├── .github/workflows/          # scheduled current-affairs + papers deployment
├── app.json                    # Expo config, EAS project, OTA runtime policy
└── eas.json                    # development / preview / production build profiles
```

---

## Getting Started

### Prerequisites

- Node.js 22+ (Node 24 recommended for running tests with native TypeScript type stripping)
- Python 3 (only if you rebuild the content database)
- Expo Go or a development build on an Android / iOS device or emulator

### Install & run

```bash
npm install
npx expo start          # start the dev server (press a / i for Android / iOS)
```

> The app uses native modules (`expo-sqlite`, `react-native-mmkv`, `expo-updates`), so use a **development build** (`npx expo run:android` / `npx expo run:ios`, or `eas build --profile development`) rather than Expo Go.

### Scripts

| Command | Purpose |
| --- | --- |
| `npx expo start` | Start the Expo dev server |
| `npx tsc --noEmit` | Typecheck |
| `npx expo lint` | Lint |
| `node --test lib/study.test.ts lib/streak.test.ts` | Run pure-logic tests (planner, scheduling, streak) |
| `npm run build:db` | Rebuild `assets/data/sscmock.db` from the JSON banks |

---

## Building & Shipping

Builds and updates are managed with **EAS** (no local Xcode / Android Studio required):

```bash
npx eas-cli@latest build --platform android --profile production
npx eas-cli@latest build --platform ios --profile production
npx eas-cli@latest update --branch production --environment production --platform android
npx eas-cli@latest update --branch production --environment production --platform ios
```

- **Profiles** (`eas.json`): `development` (dev client, internal APK), `preview` (internal APK), `production` (release APK on the `production` channel).
- **Android packaging** — config plugins build **arm64-v8a only** and enable bundle/native-lib compression to keep the APK small.
- **OTA updates** — `runtimeVersion` uses Expo's `fingerprint` policy. An installed build only accepts updates whose runtime matches its own, so avoid changes that alter fingerprint inputs (for example line-ending or `.gitignore` changes) unless you intend to cut a new native build. If the installed runtime differs from the computed one, temporarily pin `runtimeVersion` to the build's runtime string, publish, then revert.

---

## Content Pipelines

### Current Affairs

`.github/workflows/current-affairs.yml` runs twice daily (06:47 and 18:47 IST) and on pushes to `papers/**`:

1. `scripts/fetch-current-affairs.js` pulls The Hindu and PIB RSS feeds, filters exam-relevant stories, tags and summarises them into `assets/data/current_affairs.json`.
2. It deploys `current_affairs.json` and `papers/` to GitHub Pages.
3. The app fetches the remote feed on refresh, caches it locally and falls back to the bundled copy when offline.

`ca-pipeline/generate.js` is an extended RSS generator (PIB ministry feeds, PRS, newspapers) used for richer daily decks.

### Dated Official Papers

```bash
# 1. Extract MCQs from an official DigiALM response-sheet PDF to a draft CSV
python scripts/parse-paper-pdf.py papers/inbox/<file>.pdf --out papers/inbox/<file>.csv

# 2. Validate, de-duplicate and package into papers/<id>.json + papers/index.json
python scripts/build-paper-pack.py --input papers/inbox/<file>.csv \
  --exam ssc_cgl --stage tier1 --date 2025-09-12 --shift "Shift 1"
```

The packer checks every incoming question against the existing content DB and previously published papers (SHA-256 fingerprints), never modifies existing questions, and logs skipped duplicates. Pushing `papers/**` redeploys the manifest so users can download the new paper in-app.

### Content Database

```bash
npm run build:db   # python scripts/build-content-db.py -> assets/data/sscmock.db
```

---

## Privacy

- **No accounts, no ads, no tracking, no backend.**
- All questions, notes, progress, bookmarks, mistakes, streaks, coins and analytics live on the device.
- The only network calls are: optional Current Affairs refresh, optional official-paper sync/download, and OTA update checks — all against GitHub Pages / Expo's update service.
- You can export a full JSON backup of your progress or wipe everything from Settings at any time.

---

## Disclaimer

SSC Mock is an independent study tool and is not affiliated with the Staff Selection Commission, Railway Recruitment Boards or any government body. Exam patterns, dates, sections and marking schemes can change at any time — always verify the latest official notification on `ssc.gov.in` or your regional RRB portal. Content is provided for reference and practice only.

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for the full text.

```text
MIT License

Copyright (c) 2026 pranavlal18

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

The MIT License covers the application source code. Study content bundled with the app (questions, notes, current affairs summaries and exam pattern data) is provided for personal study and reference only; all trademarks and original source material remain the property of their respective owners.
