# Study workspace implementation plan

Goal: Implement and verify every requirement in ../specs/2026-12-05-study-workspace-system.md.

Tech: React/TypeScript/Tauri, Radix dialog, Lucide SVG, Sass, Husky, existing Vitest.

- [x] Read full objective/images, inspect current repo and minigames reference; create feature branch.
- [x] Data: tested batch completion and related-lesson material helper.
- [x] Tooling: Sass/Husky/commitlint/token checks with self-tests.
- [x] Styles: desktop SCSS and shared panel controls consume centralized tokens; unused dashboard and stylesheet removed.
- [x] Shared shell: consistent main rail, bottom controls, branding removal, native window controls, controlled Library route.
- [x] Search and assistant: in-app dialogs, keyboard/focus, source link and SVG empty states; validated local assistant transport with explicit setup state.
- [x] Study: terminal dock below video, relevant notes only, resizable on-demand right tools and retained timer.
- [x] Outline: direct done, batch actions, and reachable reopen control in the lesson header.
- [x] Follow-ups: clear Exit Zen button; separate library tabs and lesson tools; searchable keyboard command guide.
- [x] Terminal regressions: queue early ConPTY cursor response until session id; preserve renderer across activity callback changes; Windows shell exit cleanup.
- [ ] Integrate, format, lint/typecheck/tests/build; fresh whole-change review and targeted browser/native checks.
- [ ] Verify hooks/branch, commit after gates, produce code link and install final native app without data loss.
- [ ] Requirement-by-requirement completion audit; leave goal active for any missing/indirect evidence.

Evidence: 234 frontend tests, 19 native unit tests, full desktop quality command,
successful NSIS build, two independent source reviews and browser interaction/render
checks. Native installation/check of the latest keyboard/terminal fixes is pending
after physical Escape stopped computer control. Earlier installed versions were
checked against the release payload and opened the real course with progress intact.

Previous goal turn made progress through tested fixes and a fresh installer.
Completion remains unproven until the final native checks and branch delivery finish.
