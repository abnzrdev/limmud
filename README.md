# Melha

<img src="docs/assets/learning-spark.png" alt="Melha Learning Spark logo" width="84">

Melha is an offline-first study workspace for downloaded courses. Watch lessons, write Markdown notes, and track study time in one app.

[Download the latest Windows release](https://github.com/abnzrdev/limmud/releases/latest) Â· [Product website](https://abnzrdev.github.io/limmud/)

## Screenshots

| Home in Forest Light | Home in Prism Dark |
| --- | --- |
| ![Home dashboard with an annual study heatmap and daily goal](docs/screenshots/home-light.png) | ![Home dashboard with the dark palette](docs/screenshots/home-dark.png) |

| Learning workspace | Markdown notes |
| --- | --- |
| ![Course outline, video and study tools](docs/screenshots/course-lesson-view.png) | ![Notes beside a lesson](docs/screenshots/notes-todos.png) |

![Markdown notes docked below the video](docs/screenshots/flexible-docks.png)

## Features

- Local video playback, subtitles, saved progress, bookmarks and completion tracking.
- Markdown notes and resizable study docks that remember their positions.
- Study analytics with a daily goal, learning streak and annual activity heatmap.
- Local course search, an embedded terminal, and optional SQLite dictionary packs.
- Light and dark modes, appearance palettes and Zen mode.

## Installation

Download a Windows x64 installer from the latest release, run it, then open a folder containing your course material. Windows uses Microsoft Edge WebView2. Android source and setup instructions are available separately. [Android development](docs/android.md)

## Development

Melha uses React and TypeScript for the interface, Rust and Tauri for native integration, and SQLite for optional dictionary lookup. Install Node.js 24, stable Rust and the Tauri system prerequisites.

```sh
npm ci
npm run tauri -- dev
npm run quality
cargo test --manifest-path src-tauri/Cargo.toml
node .cursor/skills/verify-formal-study/scripts/check-study.mjs
```

## Privacy and license

Melha runs without an account or hosted backend. Course files, notes and progress stay on the device. Course state lives under `.learningappoffline/` and Windows app preferences under `%USERPROFILE%\.config\Limmud\`. Optional assistant chat connects to a configured local Ollama service.

Melha is MIT licensed. Bundled fonts and third-party assets carry their own license terms. [MIT License](LICENSE) Â· [Contribution guide](CONTRIBUTING.md) Â· [Security policy](SECURITY.md) Â· [Changelog](CHANGELOG.md) Â· [Roadmap](ROADMAP.md)
