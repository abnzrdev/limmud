# Home dashboard

Home dashboard shows the learner's real study history, the daily goal, and recent activity, under a native title bar that stays available on every destination.

## Sub-features

- `home-titlebar` shows a distinct title-bar background, a thin divider, native window controls, and a drag region.
- `home-layout` places study activity beside the daily goal, with recent activity below both.
- `home-ledger` reads streak, today's minutes, completed lessons, heatmap cells, and recent events from the persisted study ledger.

## How to get to it (user POV)

- Start Melha. The default destination is Home.
- Choose `Home` in the application rail after opening a course.

## Driving it with control-melha

Preconditions:

- Melha is healthy on the isolated verification instance.
- The Home dashboard subtitle `Learning activity` is visible.

- **Title bar.** Run `node .cursor/skills/verify-melha/scripts/control-melha.mjs eval --js "document.querySelector('.desktop-windowbar').hasAttribute('data-tauri-drag-region')"`. The value is `true`. Then read `getComputedStyle(document.querySelector('.desktop-windowbar')).borderBottomWidth` and confirm the minimize and close buttons exist. The divider is a hairline, and both window controls are present.
- **Two-column layout.** Run `node .cursor/skills/verify-melha/scripts/control-melha.mjs eval --js "getComputedStyle(document.querySelector('.home-insights')).gridTemplateColumns"`. The value contains two tracks at the default window width.
- **Real ledger.** Confirm the page shows `Melha Verify Course`, `study streak`, `studied today`, and `Daily goal`. Empty recent activity reads `No learning events have been recorded yet.` until a real event is recorded.
- **Appearance.** Run `node .cursor/skills/verify-melha/scripts/check-home-appearance.mjs` against the isolated native run. It replaces only the fixture history, fixes the clock and viewport, and captures all preset palettes in both modes under `artifacts/home-appearance/`. Compare the captures with [the design reference](../references/home-forest-light.png). Review captures before approving any as a regression baseline.
- **Before and after.** Use `--before` to write the before captures and geometry under `artifacts/home-before/`. The checks use the same synthetic ledger and device scale at 1100 × 720, 1280 × 800, 1440 × 900, 1650 × 928, and 1920 × 1080.
- **Restart persistence.** Run `node .cursor/skills/verify-melha/scripts/control-melha.mjs restart`, then run the appearance check with `--after-restart`. This reuses the isolated profile and checks that Forest Light and light mode were restored.
- **Workspace chrome.** Open the seeded course. The same title bar, divider, and window controls remain visible above the learning workspace.
- **Proof.** Capture Home and the learning workspace under `artifacts/home-dashboard/`.

## Gotchas

- Window min width is 1100px, so the default window uses the two-column Home layout.
- Study seconds stay at 0 while the native window is unfocused. Focus the isolated window before treating today's minutes as playback proof.
- Do not treat mock statistics as ledger proof. Read the isolated `.config/Limmud/config.json` `studyLedger` after a real event.
