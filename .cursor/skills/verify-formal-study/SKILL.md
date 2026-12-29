---
name: verify-formal-study
description: Formally check Melha study-time accounting, course isolation, asynchronous persistence, and duplicate study activity. Use when those paths change.
---

# Verify formal study accounting

Melha must credit each eligible study second once, keep that credit on the course that earned it, and persist the latest course snapshot. A break inflates study totals, mixes two courses, or restores an older progress file after a newer save.

This skill is development-only. It does not change production behavior.

## Property

For the modeled Melha study loop:

1. Recorded seconds for a course never exceed eligible elapsed seconds for that course.
2. A late record from another course does not change the current course totals.
3. After every started write for a course finishes, the disk holds the newest write, not an older one. `persistPendingCourseState` queues each persist turn on one chain, and a turn writes the latest pending snapshot after the previous `write_course_state` finishes. Do not weaken the invariant.
4. `DailyMatchesCourses` is an in-memory invariant. `DurableConfigLags` is the durable guarantee: a queued `writeAppConfig` may lag behind memory, but disk credit must not exceed the in-memory total, and only one config write runs at a time.

Harm: a learner sees the wrong study time, or one course inherits another course's minutes.

## Tool

TLC model-checks `specs/StudyAccounting.tla`. The question is whether events can land in a bad order, so a model checker is the right tool. Java 17 is already available. The pinned jar is TLA+ tools 1.8.0 at `tools/tla2tools.jar` (SHA-1 `125b1b2e65ce3d6568a7a0d4b6305f3b64ecd23b`).

Existing Vitest files are reused as complementary checks, not as a replacement for TLC:

- `src/hooks/studyActivityTracker.test.ts`
- `src/hooks/useStudyActivityTracker.test.tsx`
- `src/hooks/useAppModel.test.tsx`
- `src/test/persistence.test.ts`
- `src/test/studyAccounting.test.ts`
- `src/test/latestWriteQueue.test.ts`

## Coverage

Last confirmed against commit `2b884316c0fad6e01af720a624f76f93d952815b`.

| Model action | Code |
| --- | --- |
| `Tick` / terminal priority | `createStudyActivityTracker` in `src/hooks/studyActivityTracker.ts` |
| course remainder reset | `setContext` in the same file |
| `LateRecord` guard | `recordStudySeconds` in `src/hooks/useAppModel.ts` |
| floor seconds | `recordStudySeconds` in `src/lib/persistence.ts` |
| `StartWrite` / `FinishWrite` | `persistPendingCourseState` in `src/hooks/useAppModel.ts` and `write_course_state` in `src-tauri/src/commands/course.rs` |
| no second video credit path | `AppShell.tsx` records study time through `useStudyActivityTracker` only |
| `StartConfig` / `FinishConfig` | `createLatestWriteQueue` around `writeAppConfig` in `src/hooks/useAppModel.ts` and `write_json_map` in `src-tauri/src/persistence.rs` |
| `DailyMatchesCourses` | in-memory `creditStudySeconds` in `src/lib/studyAccounting.ts` |
| `DurableConfigLags` | queued global config write; disk may lag, never lead |

If any covered file changed after the sync commit, re-read the code, update the model if the design changed, rerun the check, and move the sync commit forward only after the model still describes the code.

## Run

```bash
node .cursor/skills/verify-formal-study/scripts/check-study.mjs
```

The script fails if a covered guard disappeared, if TLC finds an invariant violation, or if the existing Vitest files fail. A `NoStaleOverwrite` violation is a current finding, not a reason to edit the model. Read every TLA+ result with `/statechart`. Do not copy `/statechart` commands into this skill. On this machine, `/statechart` needs `TLA2TOOLS` pointing at `tools/tla2tools.jar`. TLA+ tools 1.8.0 XML makes the current `/statechart` parser throw `Cannot read properties of undefined (reading 'tag')`. If that happens, read `artifacts/tlc.txt` and the TLC counterexample in the code's words. Do not treat that parser crash as a product bug.

## Reading a result

- A missing course-root guard is a real isolation bug.
- A TLC `NoStaleOverwrite` counterexample is a persistence-order finding: an older `write_course_state` finished after a newer one.
- A TLC parse error or a model that no longer matches the code is a modeling error. Fix the model, not the product, unless the user asked for a product change.
- Passing TLC covers this bounded model: two courses, two recorded seconds, and one in-flight write. It does not prove the React renderer, the filesystem, or Android SAF.
- Debounced persistence is checked by `src/hooks/useAppModel.test.tsx`, not by matching a source-text timeout.

## Able to fail

`CheckCourseGuard = FALSE` in a scratch config must violate `NoDuplicateCredit` or `CourseIsolation`. After restoring the real guard, the check must return to the previous result.

## Limitations

- The model counts whole seconds. Sub-second remainders in `studyActivityTracker.ts` are outside the bound.
- Hidden-window and sleep-gap discards are tested in Vitest, not expanded in this TLC bound.
- `write_json_map` writes files without a generation number. The model treats each `write_course_state` as one write of the study-seconds field.
- Internal names `limmud` and `.learningappoffline` stay unchanged.
