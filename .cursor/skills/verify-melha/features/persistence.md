# Persistence

Persistence lets a user leave a course and later recover saved notes and progress from the course folder.

## Sub-features

- `persist-note` keeps a saved lesson note on disk.
- `persist-progress` writes `.learningappoffline/progress.json` for the isolated course.
- `persist-reopen` shows the saved note after returning Home and opening the course again.

## How to get to it (user POV)

- Save a note for `Intro`.
- Return Home.
- Open `Melha Verify Course` again and reopen Notes.

## Driving it with control-melha

Preconditions:

- `Melha verify note` has already been saved for `Intro`.

- **Leave course.** Run `node .cursor/skills/verify-melha/scripts/control-melha.mjs click --role button --name "Home"`. `Learning activity` is visible.
- **Disk read.** Run `node .cursor/skills/verify-melha/scripts/control-melha.mjs files`. The note file still contains `Melha verify note`.
- **Reopen.** Open the course, select `Intro`, open Notes, and confirm the editor still shows `Melha verify note`.
- **Proof.** Store the files report and the reopened notes screenshot under `artifacts/persistence/`.

## Gotchas

- Course progress writes are debounced by about 750 ms. Wait for the file, not a fixed short sleep after the first click.
- `.learningappoffline` is the compatibility state directory. Do not rename it during verification.
- Never inspect the user's real course folders for this proof.
