# Limmud

**A focused, local-first desktop and Android workspace for studying offline course material.**

Online course platforms are useful for distribution, but their feeds, recommendations, notifications, and browser distractions can make focused study harder. Limmud brings downloaded course material into one desktop workspace so learners can watch lessons, take notes, track progress, and use study tools without sending their course data to a cloud service.

> Project status: active, early-stage development (`0.1.0`). Desktop and Android development builds support the core workflow; signed releases are not available yet.

## Features

- Scan a local course folder and organize nested lessons in a course outline.
- Play local videos with subtitle support and resume saved playback positions.
- Write Markdown notes beside course content with save and recovery handling.
- Mark lessons complete, bookmark lessons, track focused study time, and manage todos.
- Use an embedded multi-pane Git Bash terminal on Windows, directly below the video.
- Search an optional offline dictionary and save course vocabulary locally.
- Resize and persist the course, learning, terminal, tools, and dictionary layouts.
- Switch between light, dark, and distraction-reduced Zen modes.
- Keep the same compact navigation across the library and study workspace, with separate tools for each view.
- Search courses, lessons, notes and materials in an in-app dialog; use direct or batch lesson completion.
- Choose appearance palettes and custom colors through the bottom navigation controls.
- Open a searchable keyboard command guide and an optional local AI chat inside the app.
- On Android, open user-selected course trees through SAF and use a responsive phone/tablet workspace without broad storage access.

## Screenshots

Screenshots are being prepared for the first public release. Place reviewed images in [`docs/screenshots/`](docs/screenshots/) using the filenames documented there.

<!-- Replace this comment with the images after checking that they contain no usernames, local paths, private course names, emails, or licensed course content.
![Main workspace](docs/screenshots/main-workspace.png)
![Course lesson view](docs/screenshots/course-lesson-view.png)
![Notes and todos](docs/screenshots/notes-todos.png)
![Video progress](docs/screenshots/video-progress.png)
-->

## How it works

1. Choose a folder containing offline course files.
2. The Rust backend scans supported files and exposes them to the React interface.
3. Select a lesson to play its video, load subtitles, edit notes, or open related material.
4. Learning state is saved under `.learningappoffline/` inside the selected course folder.
5. App-wide preferences are stored in the operating system's application config directory.

Course videos, notes, progress, todos, vocabulary, and terminal sessions stay on the user's machine. The application does not require an account or a hosted backend. Optional AI chat sends only deliberately submitted messages to a configured local Ollama server.

## Desktop workflow

Notes and Terminal open from the right-side study rail by default. Each view has
a **Dock … below video** / **Move … to right sidebar** control. Positions are saved
with your workspace preferences. Both areas remain resizable; you can keep notes
on the right while using the terminal below, or swap their positions. Moving a
view keeps its editor or running terminal session mounted. Close hides the view;
the rail button or existing keyboard shortcut reopens it.

Folder checkboxes include every nested video lesson. In normal mode they mark
the group done/undone; in **Select lessons** mode they select/deselect the group
for batch actions. A mixed checkbox indicates partial completion or selection.
Notes, subtitles and other non-video files are excluded.

Open a course folder, select a video, and use the outline checkboxes to record completion.
The compact lesson header uses icon controls with tooltips. Use **Edit lesson tags**
to add comma-separated tags (up to eight per lesson); badges appear in the outline
and lesson header. Tags are saved with course state, and badge colors follow the
selected palette. **Prism** adds purple, teal, coral, blue and gold; Appearance
still supports other presets and custom colors. The full lesson path is available
by hovering the lesson title.
Use **Select lessons** for batch done/undone actions. Collapse the outline for more
space; the lesson header provides a button to reopen it. Notes load matching lesson
resources rather than every file in the section. Timer, materials, bookmarks and
tasks open on demand in the resizable right panel. The terminal remains mounted
when switching panels or returning Home; running processes do not survive app exit.

Zen hides the surrounding navigation and tools. Use **Exit Zen** or Escape to return.
Appearance and the compact source/export menu are at the bottom of the main rail.

### Windows terminal

Install [Git for Windows](https://gitforwindows.org/) before using the terminal.
The terminal toolbar's profile selector saves the default for **new** terminals.
Press **+** to add that profile; existing sessions retain their original shell,
including on restart. Each pane shows its profile. Split controls switch between
columns and rows, up to four panes; three panes fill the bottom row without a blank cell.

Windows profiles: **Default shell** (Git Bash), **Git Bash**, **PowerShell**
(Windows PowerShell), **Command Prompt**, and **WSL** (the default installed Linux
distribution). WSL must already be set up; the app reports missing setup and does
not install WSL or a distribution. Its launch uses `wsl --cd` with the course path.
On Linux/macOS, use Default shell (`SHELL`, falling back to `/bin/bash`).

Limmud locates `Git/bin/bash.exe` under `ProgramFiles`, `ProgramFiles(x86)`, then
`LOCALAPPDATA`, in that order. Custom installation locations are not detected.
Choose **Terminal**, then **Start Terminal**. It opens interactive login Bash in
the selected course folder, with Git's Unix tools available. A missing installation
produces an actionable error rather than silently opening Command Prompt.

Git Bash is a Unix-like shell on Windows, not WSL or a Linux virtual machine.
It uses Windows files and programs; commands can modify or delete your course
files. No commands are run automatically. Personal Bash startup files still run
and may override the working directory or other settings.

### Keyboard controls

| Shortcut             | Action                        |
| -------------------- | ----------------------------- |
| Ctrl+Shift+P         | Search commands and shortcuts |
| Ctrl+K               | Search library                |
| Ctrl+`               | Toggle terminal               |
| Alt+N / Alt+O        | Toggle notes / course outline |
| Alt+F                | Toggle Zen                    |
| Alt+T / Alt+M        | Focus timer / materials       |
| Alt+B / Alt+L        | Bookmarks / tasks             |
| Alt+Left / Alt+Right | Previous / next lesson        |
| Alt+D                | Toggle lesson completion      |
| Alt+H / Alt+C        | Home / courses                |
| Ctrl+Shift+D         | Dictionary                    |
| Escape               | Close a popup or leave Zen    |

Navigation and completion shortcuts are guarded while typing. Panel shortcuts
remain available from the terminal and notes editor. These are app shortcuts,
not global Windows bindings.

### Optional AI chat

AI chat is an in-app dialog using a locally running Ollama server and an installed
model. Configure its loopback HTTP endpoint and model in the dialog. Only
`localhost`, `127.0.0.1` and `[::1]` endpoints are accepted. There are no bundled
models or simulated replies. Course content is not attached automatically.

## Tech stack

- [Tauri 2](https://v2.tauri.app/) and Rust
- React 19 and TypeScript
- Vite
- CodeMirror
- xterm.js
- SQLite/FTS5 for optional offline dictionary packs
- Vitest and Testing Library

## Local setup

### Prerequisites

- Node.js LTS and npm
- Rust stable
- Platform dependencies required by Tauri 2
- Git for Windows in a standard installation location for the Windows terminal

Follow the official [Tauri prerequisites guide](https://v2.tauri.app/start/prerequisites/) for Linux, macOS, or Windows before running the desktop app.

### Install and run

```bash
git clone https://github.com/abnzrdev/limmud.git
cd limmud
npm ci
npm run tauri -- dev
```

The browser-only Vite interface can be started with:

```bash
npm run dev
```

Native filesystem, terminal, and persistence features require the Tauri desktop runtime.

## Development commands

```bash
npm run dev                 # Start the Vite development server
npm run tauri -- dev        # Start the desktop app in development
npm run build               # Type-check and build the frontend
npm run build:desktop       # Build the desktop frontend used by Tauri bundles
npm run quality             # Lint, format, tokens, typecheck, tests, desktop build
npm test                    # Run the frontend test suite once
npm run test:watch          # Run frontend tests in watch mode
npm run tauri -- build      # Build a desktop bundle
cargo test --manifest-path src-tauri/Cargo.toml
python3 -m unittest scripts.dictionary.test_build_dictionary_pack
```

The offline dictionary pack builder has its own documentation in [`docs/dictionary-data.md`](docs/dictionary-data.md).
Android architecture, development builds, data behavior, and release limitations are documented in [`docs/android.md`](docs/android.md).

## Data and privacy

Limmud is local-first:

- It has no required account, analytics service, telemetry endpoint, or cloud database.
- Course state is stored inside the selected course folder.
- Global UI preferences are stored in the platform application config directory.
- Imported dictionary packs are local SQLite files.
- Optional AI messages go only to the configured local model endpoint.

Review the contents of a course folder before sharing it: `.learningappoffline/` may contain personal notes, todos, progress, and saved vocabulary.

## Roadmap

- Publish signed, platform-specific desktop builds.
- Improve subtitle search and synchronization controls.
- Persist and restore desktop window bounds.
- Add optional lesson-answer voice recording.

See [`TODO.md`](TODO.md) for the working backlog.

## Contributing

Contributions are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a pull request. Security issues should follow [`SECURITY.md`](SECURITY.md).

Use a feature branch: Husky rejects commits on `main` and `master`. Pre-commit
runs lint, formatting and SCSS token checks; commit-msg enforces conventional
commits; pre-push runs `npm run quality`. CI also runs the Python dictionary tests
and full Rust suite. `npm ci` installs the hooks through the prepare script.
Do not rewrite published history. See [`docs/desktop-quality.md`](docs/desktop-quality.md)
for design-token conventions and validation details.

## Portfolio summary

A concise, factual project summary for portfolio use is available in [`docs/portfolio-summary.md`](docs/portfolio-summary.md).

## License

Copyright © 2026 Abenezer. Released under the [MIT License](LICENSE).
