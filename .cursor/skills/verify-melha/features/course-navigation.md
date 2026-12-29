# Course navigation

Course navigation lets a user open `Melha Verify Course` from Home and move between `Intro` and `Next Lesson`.

## Sub-features

- `nav-open-course` opens the seeded course from the library card.
- `nav-select-lesson` selects another lesson from the outline.
- `nav-home` returns to the Home dashboard without losing the known course.

## How to get to it (user POV)

- Choose `Open Melha Verify Course` on the Home card.
- Choose a lesson name in the course outline.
- Choose `Home` in the application rail.

## Driving it with control-melha

Preconditions:

- Melha is healthy on the isolated verification instance.
- The library shows `Melha Verify Course`.

- **Open course.** Run `node .cursor/skills/verify-melha/scripts/control-melha.mjs click --role button --name "Open Melha Verify Course"`. The study workspace appears.
- **Select lesson.** Run `node .cursor/skills/verify-melha/scripts/control-melha.mjs click --selector ".tree-entry-video[title='Week 1/Next Lesson.mp4']"`. The outline selection moves to `Next Lesson`.
- **Return Home.** Run `node .cursor/skills/verify-melha/scripts/control-melha.mjs click --role button --name "Home"`. The heading `Home` and subtitle `Learning activity` return.
- **Proof.** Capture the workspace and the returned library under `artifacts/course-navigation/`.

## Gotchas

- The native `Open Course Folder` button opens an OS picker. Use the seeded card unless the journey is specifically about the picker.
- Lesson buttons use the display name, not the `.mp4` filename.
