# Melha development roadmap

Product name: Melha. Compatibility identifiers stay unchanged unless a separate migration is approved: Tauri id `com.abnzr.limmud`, crate `limmud`, npm package `limmud`, config directory `.config/Limmud`, and course state `.learningappoffline`.

## Milestone status

| Milestone             | Branch                        | Status                                                                               |
| --------------------- | ----------------------------- | ------------------------------------------------------------------------------------ |
| 1. Stabilization      | `feat/flexible-study-docks`   | PR #13, #14, and #15 merged into the integration branch. Nothing merged into `main`. |
| 2. Branding migration | `chore/melha-brand-migration` | In progress. User-facing Melha labels; internal identifiers preserved.               |
| 3. Study accounting   | `feat/home-study-accounting`  | Not started.                                                                         |
| 4. Home dashboard     | `feat/home-dashboard`         | Not started.                                                                         |
| 5. Motion             | `feat/home-motion`            | Not started.                                                                         |
| 6. Onboarding         | `feat/onboarding`             | Not started.                                                                         |
| 7. Settings polish    | `feat/settings-polish`        | Not started.                                                                         |
| 8. Release readiness  | `chore/release-readiness`     | Not started.                                                                         |

## Open follow-up PRs

- [#16](https://github.com/abnzrdev/limmud/pull/16) Windows dictionary SQLite file-lock fix. Waiting for approval.
- [#17](https://github.com/abnzrdev/limmud/pull/17) Verification doctor PID and Windows profile cleanup. Waiting for approval.

## Branding notes

Desktop titles, notifications, and most in-app copy already say Melha. Remaining user-facing Limmud strings were the Android launcher labels, media-session title, permission prompt title, and current product docs.

Historical `docs/superpowers` plans and specs keep the former name because they record earlier implementation work. GitHub repository references such as `LearningAppOffline` stay as repository identifiers.
