# Consistent desktop study workspace

Source: user goal-objective.md and four screenshots in attachment 407cc655-e4db-430c-acb8-361407e18598. This document preserves the full requested end state; prior styling is only a starting point.

## Requirements and proof

1. One persistent rail with identical structure on Home, Courses, Bookmarks, Notes and study view. Remove visible Limmud logo/name, including the native caption. Put Appearance, Zen and source-code access at the bottom. Navigation and mode controls retain accessible names/tooltips. Prove with component route tests and native screenshots.
2. Centered, in-app search dialog matching reference hierarchy: input, kind filters, helpful SVG empty state, results, close/Escape/focus return. Search course names and available lessons/notes/materials. Reuse open-source Lucide SVGs with attribution; no copied TickTick assets. Prove real keyboard/browser interaction and filtered result tests.
3. AI chat opens inside this app as a dialog, never a new browser/window. No provider exists in current code. Provider question sent to user; implement honest connection/setup/error states and actual configured transport, without fake replies. No course content sent automatically. Prove dialog tests and transport validation; live-provider check if one is supplied.
4. Video leads center workspace. Terminal moves into a dock directly below video, kept mounted across tab/panel changes. Notes dock populates relevant text/code/notes for the selected lesson, not every sibling resource. Empty notes are opened deliberately; recovered/dirty drafts remain reachable. Keep timer; tools drawer on right opens on request and remains resizable. Prove lifecycle, filtering, persistence tests and runtime panels.
5. Outline offers direct done checkboxes plus multi-select batch done/undone, Select all and clear. Actions remain reachable without scrolling to bottom. Validate/deduplicate current course video paths and preserve unrelated completion state. Prove model and outline tests with realistic mixed paths.
6. Compact native window controls preserve minimize/maximize/restore/close and window dragging with no app-brand header. Retain fullscreen/Zen exit. Tauri permissions limited to these window operations. Preserve technical app identifier/state paths until user chooses the future name. Prove native installed interactions.
7. SCSS owns desktop design values through centralized tokens. Migrate the four desktop CSS sheets and legacy sheet, introduce shared chrome SCSS, remove arbitrary inline/Tailwind design values in rewritten components. Runtime percentages and editor/terminal API dimensions remain dynamic data. Token checker rejects raw design values outside token definitions. Follow minigames story-4 conventions. Prove Sass/build, checker positive/negative self-tests and quality commands.
8. Husky pre-commit/pre-push, conventional commit validation, main/master branch guard and source-code link. Work on feat/study-workspace-system, commit reviewable changes only after gates. Do not rewrite published history. Push only this branch after required checks if authorized by objective; no merge into main. Prove hooks run and reject invalid cases without changing user branches.
9. Rea research supports understanding the installed TickTick; preserve evidence and limits. Existing Rea evidence identified WPF/.NET resources; inspect current popup/window structure without modifying TickTick data. Do not copy proprietary code/assets.
10. Deliver and install the working Windows build, preserve real course/progress/notes, verify installed payload and runtime. Keep full goal active until every requirement has direct evidence.

## Architecture

DesktopAppShell owns persistent DesktopChrome, route, shared search/assistant dialogs and window controls. Library renders content only with controlled section. AppShell owns resizable outline/study/tools, with a terminal/notes dock below video. Pure lesson helpers select relevant material; AppModel owns batched completion. Existing dictionary, timer, todos, attachments and video components remain integrated. Root shell handles global shortcuts and Zen state, no separate navigation copy per route.

SCSS token module exposes reusable spacing/type/color/radius/layer/motion/breakpoint values. Styles consume Sass tokens and runtime semantic CSS custom properties. Existing native persistence paths and data formats retained; layout values migrated compatibly. No fake analytics or assistant responses.

## Research reference

minigames story-4 package scripts and .husky hooks inspected: Sass tokens, lint:tokens, prepare husky, lint/format hooks, commitlint. Limmud uses existing React/Tauri libraries (Radix dialog, Lucide, react-resizable-panels), plus requested development tooling.
