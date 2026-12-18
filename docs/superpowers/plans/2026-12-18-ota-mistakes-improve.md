# OTA, Mistake Removal, and Improve Hub Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add over-the-air updates, long-press multi-select removal of learned mistakes, and an “Improve” hub with weak-area detection, real SSC CGL patterns, a 100-question full mock, shortcuts/tricks, and a lightweight daily focus.

**Architecture:** Phase 1 adds `expo-updates`, EAS channel/runtime config, an update checker in Settings, and mistake selection/removal. Phase 2 adds local performance tracking (chapter stats, quiz history, exam history), derives weak areas, and ships an Improve hub. All analysis is offline and deterministic; no backend or AI.

**Tech Stack:** Expo SDK 58, expo-router, TypeScript, zustand + MMKV, React Native, expo-updates, EAS Build/Update.

**Spec:** This plan implements the approved plan in the conversation on 2026-12-18.

## Global Constraints

- App package stays `com.sscmock.app`; Android arm64-v8a only; APK production profile.
- No ads, no backend, no auth, no database. All state in zustand + MMKV.
- Phase 2 must contain no new native dependencies so it can ship via OTA.
- Run `npx tsc --noEmit` and `npx expo lint` before every commit.
- Preserve the existing coin/streak mechanics and mistake auto-recording.

## Review Focus

- Installing the new APK over the old one: same package/signature, versionCode 2.
- OTA disabled in dev/Expo Go: Settings must explain instead of crashing.
- A mistake removed and answered wrong again: it must reappear.
- Full mock with exactly 100 questions and no duplicate questions within a section.
- Weak-area screen with zero history: must show a useful empty state, not NaN or “weakest” nonsense.

---

## Phase 1: OTA foundation + mistake removal

### Task 1: Add expo-updates and EAS update config

**Files:**
- Modify: `package.json`, `package-lock.json`
- Modify: `app.json`
- Modify: `eas.json`
- Modify: `app/settings/index.tsx`

**Interfaces:**
- Produces: `Updates.isEnabled`, `Updates.checkForUpdateAsync()`, `Updates.fetchUpdateAsync()`, `Updates.reloadAsync()` usage in Settings.
- Produces: production build channel `production`, runtime version fingerprint, update URL.

- [ ] Install `expo-updates` at the SDK 58 compatible version.
- [ ] Set `version` 1.1.0, `android.versionCode` 2, `runtimeVersion.policy` `fingerprint`, `updates.url`, `updates.checkAutomatically` `ON_LOAD`, `fallbackToCacheTimeout` 0.
- [ ] Add `"channel": "production"` to the production profile in `eas.json`.
- [ ] Add an “App Updates” section in Settings showing app version, update ID, check/download/reload buttons, and a dev-build note when `Updates.isEnabled` is false.
- [ ] Run typecheck and lint.

### Task 2: Store support for removing mistakes and per-question finish results

**Files:**
- Modify: `store/useAppStore.ts`

**Interfaces:**
- Produces: `removeMistake(qid: string): void`
- Produces: `removeMistakes(qids: string[]): void`
- Produces: `FinishResult.correctQids: string[]`, `FinishResult.wrongQids: string[]`
- Consumes: existing `quiz.qids`, `quiz.answers`, `quiz.questions`.

- [ ] Add `removeMistake` / `removeMistakes` actions that delete entries from `mistakes`.
- [ ] Compute `correctQids` and `wrongQids` in `finishQuiz` before clearing `activeQuiz`.
- [ ] Include them in the returned `FinishResult`.
- [ ] Ensure persistence partialize/merge still handles mistakes.

### Task 3: Mistake multi-select UI and post-retest removal

**Files:**
- Modify: `app/study/mistakes/index.tsx`
- Modify: `components/QuizPlayer.tsx`
- Modify: `app/quiz/result/index.tsx`

**Interfaces:**
- Consumes: `removeMistake`, `removeMistakes`, `FinishResult.correctQids`.
- Produces: long-press alert with Keep / Select more / Remove; selection mode with checkboxes and bottom action bar; result prompt for corrected retest questions.

- [ ] Long-press a card → Alert “Have you learned this question?” with Keep, Select more, Remove.
- [ ] “Select more” enters selection mode with that card selected; tapping other cards toggles.
- [ ] Add header Select action, Select all filtered, Clear, and a bottom “Remove selected” bar with confirmation.
- [ ] Keep normal tap = single-question retest.
- [ ] Pass `correctQids` JSON from QuizPlayer to the result route.
- [ ] On retest results, show “Remove corrected questions from mistakes?” with Keep / Remove and call `removeMistakes`.
- [ ] Run typecheck and lint, commit, build the new APK.

---

## Phase 2: Improve hub

### Task 4: Strategy content and selectors

**Files:**
- Create: `assets/data/strategy.json`
- Create: `lib/strategy.ts`
- Create: `lib/stats.ts`

**Interfaces:**
- Produces: `STRATEGY`, `ExamPattern`, `Trick`, `SectionStrategy`
- Produces: `getTrickOfDay(dateISO: string): Trick`
- Produces: `simulateScore(targetScore: number, accuracyPct: number): ScorePlan | null`
- Produces: `rankWeakChapters(input, limit): WeakChapter[]`
- Produces: `rankWeakSections(history): WeakSection[]`
- Produces: `getTodayFocus(...)`

- [ ] Bundle Tier-I (100 Q / 200 marks / 60 min) and Tier-II overview patterns with a “verify official notification” note.
- [ ] Add 40–60 curated shortcuts/tricks across Quant, Reasoning, English, GK, Strategy.
- [ ] Implement score simulator: required attempts = target / (2 × accuracy − 0.5 × (1 − accuracy)).
- [ ] Implement weak-chapter ranking from attempts, accuracy, mistake count, recency, and coverage.
- [ ] Implement section ranking from exam history.

### Task 5: Performance tracking in store and players

**Files:**
- Modify: `store/useAppStore.ts`
- Modify: `components/QuizPlayer.tsx` (only if result params need mode)
- Modify: `components/ExamPlayer.tsx`
- Modify: `app/mock/[mockId].tsx`
- Modify: `app/study/pyq/[examId]/[paperIndex].tsx`
- Modify: `app/study/pyq/[examId]/set/[setIdx].tsx`
- Modify: `app/study/aptitude/play.tsx`

**Interfaces:**
- Produces: `chapterStats`, `quizHistory`, `examHistory`, `examProfile`, `focusDone`
- Produces: `recordExamResult(entry)`, `recordAptitudeResult(subjectId, chapterId, correct, total)`, `setExamProfile`, `toggleFocusTask`
- Consumes: `finishQuiz` qids; `ExamPlayer` sections/answers; aptitude resolved chapter.

- [ ] Add persisted types and defaults.
- [ ] On `finishQuiz`, update chapter stats from qids and append quiz history.
- [ ] On `ExamPlayer` submit, record section-wise exam results once.
- [ ] Pass mock/PYQ metadata into `ExamPlayer`.
- [ ] Record aptitude set results when the user finishes.
- [ ] Clear new progress fields in `resetAllProgress` except exam profile.

### Task 6: Full 100-question mock

**Files:**
- Modify: `lib/mock.ts`
- Modify: `app/(tabs)/mock.tsx`
- Modify: `app/mock/[mockId].tsx`

**Interfaces:**
- Produces: `FULL_MOCK_TESTS`, `buildFullMockPaper`, `getMockPaper` support for full IDs.
- Consumes: bank GA/English pools and aptitude quant/reasoning pools.

- [ ] Build 25 GA + 25 English + 25 Quant + 25 Reasoning, 60 min, +2/−0.5.
- [ ] Keep existing 40-question tests as “Quick Mocks”.
- [ ] Add full mock cards and start route; pass `examMeta` for stats.
- [ ] Verify 100 unique questions and 4 sections.

### Task 7: Improve hub screens

**Files:**
- Create: `app/improve/index.tsx`
- Create: `app/improve/weak-areas.tsx`
- Create: `app/improve/pattern.tsx`
- Create: `app/improve/tricks.tsx`
- Create: `app/improve/focus.tsx`
- Modify: `app/_layout.tsx`
- Modify: `app/(tabs)/home.tsx`
- Modify: `app/(tabs)/more.tsx`

**Interfaces:**
- Consumes: `rankWeakChapters`, `rankWeakSections`, `getTrickOfDay`, `simulateScore`, `getTodayFocus`, store stats.
- Produces: routes `/improve`, `/improve/weak-areas`, `/improve/pattern`, `/improve/tricks`, `/improve/focus`.

- [ ] Hub cards: Weak Areas, Exam Pattern, Shortcuts & Tricks, Today’s Focus.
- [ ] Weak Areas: top chapters with reason chips, Smart Drill 10 Q from top 3, section weak spots.
- [ ] Pattern: Tier-I/Tier-II cards, section strategy, score simulator, Start Full Mock.
- [ ] Tricks: subject filter, expandable cards, trick of the day.
- [ ] Focus: exam date, daily minutes, target score, countdown, three generated tasks with checkboxes.
- [ ] Add Home card and More module.
- [ ] Register routes and titles.
- [ ] Run typecheck, lint, and expo-doctor.

### Task 8: Build, OTA publish, and verify

- [ ] Commit Phase 2.
- [ ] Publish `eas update --channel production --message "Improve hub, full mock, shortcuts" --environment production`.
- [ ] Verify the update is compatible with the Phase 1 runtime version.
- [ ] Report install/update steps and any caveats.
