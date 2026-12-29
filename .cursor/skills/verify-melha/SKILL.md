---
name: verify-melha
description: Drive the Melha Tauri desktop app the way a user does, covering native runtime, course navigation, video playback, notes, and persistence. Use when proving a Melha UI or desktop change.
---

# Verify Melha

Melha is the product name. This skill drives the real Tauri desktop window. It does not treat `npm run dev` in a browser as proof of native filesystem, media, or persistence behavior.

Internal identifiers stay as they are for compatibility: Tauri identifier `com.abnzr.limmud`, Cargo crate `limmud`, config directory `.config/Limmud`, and course state directory `.learningappoffline`. Do not rename those while verifying.

## Launch

From the repository root:

```bash
node .cursor/skills/verify-melha/scripts/control-melha.mjs launch
```

Launch creates an isolated profile under the OS temp directory, seeds `Melha Verify Course` with two short MP4 lessons, writes that course into the isolated `.config/Limmud/config.json`, and starts `npm run tauri -- dev` with WebView2 remote debugging. Ready means the Home dashboard subtitle `Learning activity` is visible. The first launch can take several minutes while Cargo builds.

The helper preserves the real `CARGO_HOME` and `RUSTUP_HOME` so the isolated `USERPROFILE` does not force a Rust toolchain reinstall. It refuses to start if port `1420` is already taken or if a previous verification PID is still alive.

Never drive the installed Melha window at `%LOCALAPPDATA%\Melha\limmud.exe`, and never point this harness at the user's real `%USERPROFILE%\.config\Limmud` data.

Teardown is `cleanup` below. If launch fails, run cleanup before retrying.

## Doctor

```bash
node .cursor/skills/verify-melha/scripts/control-melha.mjs doctor
```

Doctor is read-only. On Windows the recorded launch PID is often the short-lived shell wrapper, so doctor treats the run as alive when that PID or any of its surviving child processes is still running. It also checks that WebView2 CDP answers, the isolated config and course exist, and the run is not using the user's real profile. Run doctor first whenever the window, selectors, or files look wrong.

## Drive

Read [features/README.md](features/README.md) before driving. Use the matching feature file. Prefer accessible names over coordinates.

```bash
node .cursor/skills/verify-melha/scripts/control-melha.mjs click --role button --name "Home"
node .cursor/skills/verify-melha/scripts/control-melha.mjs click --role button --name "Open Melha Verify Course"
node .cursor/skills/verify-melha/scripts/control-melha.mjs click --name "Next Lesson"
node .cursor/skills/verify-melha/scripts/control-melha.mjs click --role button --name "Notes"
node .cursor/skills/verify-melha/scripts/control-melha.mjs fill --value "Verify note"
node .cursor/skills/verify-melha/scripts/control-melha.mjs click --role button --name "Save Notes"
node .cursor/skills/verify-melha/scripts/control-melha.mjs wait --text "Learning activity"
node .cursor/skills/verify-melha/scripts/control-melha.mjs eval --js "document.querySelector('video') && !document.querySelector('video').paused"
node .cursor/skills/verify-melha/scripts/control-melha.mjs files
```

The native folder picker is an OS dialog. The seeded known-course card is the supported open path. Do not automate the picker unless a journey specifically requires it, and then report that path separately.

## Evidence

Proof artifacts go under `.cursor/skills/verify-melha/artifacts/`. Capture the action and the resulting state.

```bash
node .cursor/skills/verify-melha/scripts/control-melha.mjs snapshot --path .cursor/skills/verify-melha/artifacts/home.aria.txt
node .cursor/skills/verify-melha/scripts/control-melha.mjs screenshot --path .cursor/skills/verify-melha/artifacts/home.png
node .cursor/skills/verify-melha/scripts/control-melha.mjs files --path .cursor/skills/verify-melha/artifacts/files.json
```

Standards:

- Exercise the real user path in the Tauri window, including the title bar, Home dashboard, and learning workspace.
- Confirm side effects on disk: `Week 1/Intro.notes.md` and `.learningappoffline/progress.json` inside the isolated course.
- Do not treat a browser-only Vite session as native proof.
- Existing Vitest files such as `src/components/layout/DesktopAppShell.test.tsx` and `src/components/workspace/VideoPlayer.test.tsx` are complementary, not a substitute for driving the window.

## Cleanup

```bash
node .cursor/skills/verify-melha/scripts/control-melha.mjs cleanup
```

Cleanup terminates only processes that belong to the recorded isolated run: matching profile path, debug port, or this repository's debug tree, and only when the process started with that run. A reused Windows PID is ignored. It never kills the installed `%LOCALAPPDATA%\Melha\limmud.exe` process or unrelated processes, and it deletes only the `melha-verify-<runId>` directory under the OS temp folder. Proof artifacts stay in `artifacts/`.

## Helpers

`scripts/control-melha.mjs` is the harness. Commands: `launch`, `doctor`, `click`, `fill`, `wait`, `snapshot`, `screenshot`, `eval`, `files`, `cleanup`.

## Limitations

- Android, the embedded terminal, dictionary packs, and the native folder picker are outside the seed map.
- Video proof depends on WebView2 decoding the generated H.264 fixture.
- Study-time totals need real elapsed playback; a paused first frame is not study-time proof.
- CDP requires the debug WebView2 arguments set at launch. A production install is not driven.
- Two verification runs cannot share port `1420`.
- Course files must live under the isolated profile so Tauri's `$HOME/**` asset scope can serve them.
