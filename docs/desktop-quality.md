# Desktop quality checks

Use a conventional feature branch, for example `git switch -c feat/study-workspace-system`.
`npm install` installs the Husky hooks through `prepare`. Commits on `main` and
`master` are blocked. Commit messages follow Conventional Commits, for example
`feat(workspace): add lesson navigation`.

- `npm run lint`: ESLint for desktop component directories and maintained model/palette helpers.
- `npm run format` / `npm run format:check`: write/check Prettier formatting in that same scope and tooling.
- `npm run lint:tokens`: checker self-tests, then token validation.
- `npm run typecheck`: TypeScript validation.
- `npm run quality`: all the above checks, tests, and the reproducible desktop production build.
- `npm run build:desktop`: TypeScript and Vite using committed `vite.desktop.config.ts`.
  The original `npm run build` remains the Lovable web build.

Pre-commit runs lint, formatting, and tokens. Commit-msg runs commitlint.
Pre-push and CI run the full quality command. Checks inspect the complete maintained
scope even after a commit, rather than relying on a working-tree diff.

Sass values belong in `src/styles/abstracts/_tokens.scss`. Desktop SCSS under
`src/components/{common,layout,dashboard,sidebar,workspace,right,dictionary}`,
`src/styles`, and `src/styles-legacy.scss` is checked. Literal colors, dimensions
(including duration units), weights, and numeric stacking values are rejected.
Structural `0`, `1`, percentages (including runtime dynamic percentages), ratios,
and `:nth-child` / `:nth-of-type` selector arguments are allowed. Use Sass token
references, Sass functions, or runtime `var(--name)` references; literal fallbacks
remain subject to checking. `transparent`, `currentColor`, and CSS inheritance
keywords are structural. Token declarations are exempt only in the token file.
Android/mobile and third-party styles are outside this desktop migration.

The token checker is a lightweight source guard; Sass/Vite compilation validates
actual syntax. Add a checker self-test when extending its accepted grammar.

Desktop keyboard controls are defined once in `src/lib/studyCommands.ts` and listed
in the searchable Commands popup (`Ctrl+Shift+P`, or the keyboard icon). `Ctrl+K`
searches the library, `Ctrl+Backquote` toggles the terminal, `Alt+N` notes, `Alt+O`
the outline, `Alt+F` Zen, and `Alt+Left/Right` changes lessons. Escape exits Zen.
The listener ignores composition, held keys and dialog input, and preserves normal
editor/terminal typing. Terminal pane shortcuts remain Ctrl+Shift+T (new),
Ctrl+Shift+Backslash (split), and Ctrl+Shift+W (close).

These are in-app Windows-friendly bindings inspired by the keyboard-driven
[Omarchy workflow](https://omarchy.org/manual/hotkeys/); no Windows-wide bindings
or desktop configuration are installed. Library section tabs are separate from
lesson tools, while the shared main rail keeps the same structure on both screens.
