# Native Tauri runtime

Native Tauri runtime lets a user open Melha as a desktop window, see the Home library, and keep that session isolated from any installed Melha copy.

## Sub-features

- `native-launch` starts the Tauri dev window and reaches the Home dashboard.
- `native-chrome` shows the application rail with `Home` and `Search`, plus the title bar and native window controls.
- `native-isolation` writes config under the disposable profile, not the user's real `.config/Limmud`.

## How to get to it (user POV)

- Start Melha from a development build.
- Look at the Home dashboard titled `Home` with the subtitle `Learning activity`.

## Driving it with control-melha

Preconditions:

- Port `1420` is free.
- `control-melha doctor` is not already holding a live verification PID.

- **Launch.** Run `node .cursor/skills/verify-melha/scripts/control-melha.mjs launch`. The command exits 0 and prints the isolated `courseRoot`.
- **Doctor.** Run `node .cursor/skills/verify-melha/scripts/control-melha.mjs doctor`. The report has `ok: true`, `pidAlive: true`, and `isolatedConfig: true`.
- **Home chrome.** Run `node .cursor/skills/verify-melha/scripts/control-melha.mjs wait --text "Learning activity"`. The Home dashboard is present.
- **Title bar.** Confirm `.desktop-windowbar` has `data-tauri-drag-region`, a 1px bottom border, and the native minimize, maximize, and close buttons.
- **Proof.** Run snapshot and screenshot into `artifacts/native-tauri/`. The artifacts show `Home`, `Learning activity`, `Melha Verify Course`, and the title bar.

## Gotchas

- The installed app can stay open. Do not attach to it.
- A browser tab at `http://localhost:1420` is the Vite server, not proof of the native window.
- Config still lives in `.config/Limmud` inside the isolated profile. That directory name is compatibility, not the product name.
