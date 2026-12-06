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
- [x] Integrate, format, lint/typecheck/tests/build; fresh whole-change review and targeted browser/native checks.
- [x] Verify hooks/branch, commit after gates, produce code link and install final native app without data loss.
- [ ] Requirement-by-requirement completion audit; leave goal active for any missing/indirect evidence.

Evidence (2026-12-06): 234 frontend tests, 19 native unit tests, full desktop
quality command, successful NSIS build, independent source reviews, and browser
interaction/render checks. Initial branch CI run 47614250169 passed all jobs.
The final installer was installed silently (exit 0); its executable matches the
release payload after normalizing only the NSIS bundle marker in memory. Native
Home retained the real course, selected lesson 6 and 4/367 completion state. The
terminal now shows the actual D:\Torrents course prompt with no UNC warning.
Native outline reopen, explicit Zen exit, command dialog, window close/relaunch,
maximize/restore and minimize/reactivation were exercised. Search/panels and
light/dark styles were also checked in the browser. No course files were edited.

Final follow-up corrects canonical Windows paths passed to CMD, primary control
specificity, and panel shortcuts while editing. Live assistant generation remains
unverified because no local Ollama server/model is installed; the setup and actual
transport/error paths are tested. Final follow-up CI and delivery audit remain.
