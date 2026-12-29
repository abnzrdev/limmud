# Notes

Notes lets a user write Markdown beside the current lesson and save it with `Save Notes`.

## Sub-features

- `notes-open` opens the Notes panel from the study tools rail.
- `notes-edit` enters text in the lesson editor.
- `notes-save` writes `Week 1/Intro.notes.md` beside the lesson.

## How to get to it (user POV)

- Open the course and select `Intro`.
- Choose `Notes` in the study tools rail.
- Type in the editor and choose `Save Notes`.

## Driving it with control-melha

Preconditions:

- The study workspace is open on `Intro`.

- **Open notes.** Pause playback first if the lesson is playing. Run `node .cursor/skills/verify-melha/scripts/control-melha.mjs eval --js "document.querySelector('video')?.pause()"`. Then open the study-tools Notes button, not the library Notes tab: `node .cursor/skills/verify-melha/scripts/control-melha.mjs click --selector ".study-tool-launcher button[aria-label='Notes']"`. The region `Lesson notes` appears.
- **Edit.** Run `node .cursor/skills/verify-melha/scripts/control-melha.mjs fill --value "Melha verify note"`. The editor contains that text.
- **Save.** Run `node .cursor/skills/verify-melha/scripts/control-melha.mjs click --role button --name "Save Notes"`. The save status becomes saved.
- **Confirm file.** Run `node .cursor/skills/verify-melha/scripts/control-melha.mjs files`. `noteBody` contains `Melha verify note`.
- **Proof.** Capture the notes panel and the files report under `artifacts/notes/`.

## Gotchas

- The editor is CodeMirror. Fill `.cm-content`, not a plain textarea.
- A visible draft is not save proof. Read the note file from the isolated course.
- The library `Notes` tab is a different surface. Use the study-tools `Notes` button.
- A 4-second fixture can end and auto-advance to `Next Lesson`. Pause playback before editing notes, and read the note file for the lesson that was selected at save time.
