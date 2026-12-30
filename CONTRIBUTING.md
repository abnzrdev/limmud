# Contributing

Thanks for considering a contribution to Melha.

## Before opening a change

1. Search existing issues and pull requests.
2. Open an issue before starting a large feature or behavior change.
3. Keep changes focused; avoid unrelated refactors or dependency upgrades.
4. Never commit course material, personal study data, generated dictionary packs, credentials, or local paths.

## Development

Install the prerequisites and dependencies described in [`README.md`](README.md), then run:

```bash
npm run quality
cargo test --manifest-path src-tauri/Cargo.toml
node .cursor/skills/verify-formal-study/scripts/check-study.mjs
git diff --check
```

Add or update tests for behavior changes. If a check cannot run on your platform, explain that in the pull request.

### Offline voice notes

Run `python scripts/prepare_tinyasr.py` with Python 3.11 or newer before starting desktop development or building the app. This one-time setup downloads and verifies the pinned runtime, English/Russian and Amharic packs, and TinyLID language detection model. Desktop builds include the prepared files, and transcription uses them locally.

Open a lesson's Notes dock and choose **ASR (TinyASR)**. Choose English, Russian, Amharic, or **Auto**. The inline preview updates at the captured cursor. **Stop** makes it editable, **Save** writes the note, and **Cancel** clears the preview. Auto shows the detected language and can switch between English, Russian, and Amharic when enough speech supports a change. Brief switches inside a phrase can still be missed.

## Pull requests

- Describe the problem and the smallest solution.
- Include manual verification steps for user-interface changes.
- Add screenshots only when they contain no personal data or licensed course content.
- Update documentation when commands, storage, or user-visible behavior changes.

By contributing, you agree that your contribution is licensed under the MIT License.
