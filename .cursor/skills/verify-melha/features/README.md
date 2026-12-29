# Melha verification map

This directory is the maintained source for verifying Melha's user-facing desktop behavior. Read this index before driving the app, then use the matching feature file.

## Baseline preconditions

- Launch with `node .cursor/skills/verify-melha/scripts/control-melha.mjs launch`.
- The isolated profile contains `Melha Verify Course` with lessons `Intro` and `Next Lesson`.
- Run `node .cursor/skills/verify-melha/scripts/control-melha.mjs doctor` and require `ok: true`.
- Never drive the installed Melha app or the user's real `.config/Limmud` directory.
- Internal storage names `.config/Limmud` and `.learningappoffline` are compatibility paths, not product branding.

## Driving conventions

- Start every recipe from the baseline library unless its preconditions say otherwise.
- Prefer ARIA labels and visible names: `Home`, `Open Melha Verify Course`, `Notes`, `Save Notes`.
- Keep quoted names unchanged.
- Restore or relaunch after a mutation that would poison the next journey.
- Cleanup removes the isolated instance, never the proof artifacts.

## Proof and skip reporting

- Capture the user action and the resulting state.
- UI proof includes an accessibility snapshot and a screenshot.
- Persistence proof includes a second read of the isolated course files.
- Report an unreachable path with the attempted command and the unmet precondition.
- Do not report a skipped entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph. It then uses exactly four H2 sections: `Sub-features`, `How to get to it (user POV)`, `Driving it with control-melha`, and `Gotchas`.

## Features

- [Native Tauri runtime](./native-tauri.md) covers isolated launch, library chrome, and native config isolation.
- [Home dashboard](./home-dashboard.md) covers the title bar, two-column Home layout, and real study-ledger data.
- [Course navigation](./course-navigation.md) covers opening the seeded course and moving between lessons.
- [Video playback](./video-playback.md) covers playing the selected lesson in the native window.
- [Notes](./notes.md) covers writing and saving a lesson note.
- [Persistence](./persistence.md) covers reopening saved notes and course progress from disk.
