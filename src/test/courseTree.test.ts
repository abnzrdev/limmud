import { describe, expect, it } from "vitest";
import { findFirstVideo, findNextVideo, listLessonEntriesForSelection, relatedLessonMaterials } from "../lib/courseTree";
import type { CourseEntry } from "../types/course";

describe("relatedLessonMaterials", () => {
  const material = (path: string, kind: CourseEntry["kind"] = "note"): CourseEntry => ({
    id: path, name: path.split("/").at(-1)!, relativePath: path, absolutePath: `/course/${path}`, kind,
  });

  it("matches canonical notes, normalized basenames and bounded lesson numbers in the same directory", () => {
    const paths = ["Week/01 - Intro.notes.md", "Week/01 - Intro.txt", "Week/01 exercises.md", "Week/1 handout.txt", "Week/11 handout.txt", "Week/notes.md", "Other/01 exercises.md", "Week/01 slides.pdf"];
    const entries = paths.map((path) => material(path, path.endsWith(".md") ? "note" : "other"));
    expect(relatedLessonMaterials("Week\\01 - Intro.mp4", entries).map((entry) => entry.relativePath)).toEqual(paths.slice(0, 4));
  });

  it("matches unnumbered titles without shared materials or subtitles", () => {
    const entries = [material("INTRO.notes.md"), material("intro.txt", "other"), material("intro.py", "other"), material("intro.srt", "subtitle"), material("notes.md"), material("intro extra.md")];
    expect(relatedLessonMaterials("Intro.mp4", entries).map((entry) => entry.relativePath)).toEqual(["INTRO.notes.md", "intro.txt", "intro.py"]);
  });
});

describe("findFirstVideo", () => {
  it("returns the first nested video entry", () => {
    const entries: CourseEntry[] = [
      {
        id: "week-1",
        name: "Week 1",
        relativePath: "Week 1",
        absolutePath: "/tmp/course/Week 1",
        kind: "directory",
        children: [
          {
            id: "week-1/lesson.mp4",
            name: "lesson.mp4",
            relativePath: "Week 1/lesson.mp4",
            absolutePath: "/tmp/course/Week 1/lesson.mp4",
            kind: "video",
          },
        ],
      },
    ];

    expect(findFirstVideo(entries)?.name).toBe("lesson.mp4");
  });
});

describe("listLessonEntriesForSelection", () => {
  it("returns siblings from the selected file's directory", () => {
    const entries: CourseEntry[] = [
      {
        id: "week-1",
        name: "Week 1",
        relativePath: "Week 1",
        absolutePath: "/tmp/course/Week 1",
        kind: "directory",
        children: [
          {
            id: "week-1/lesson.mp4",
            name: "lesson.mp4",
            relativePath: "Week 1/lesson.mp4",
            absolutePath: "/tmp/course/Week 1/lesson.mp4",
            kind: "video",
          },
          {
            id: "week-1/lesson.notes.md",
            name: "lesson.notes.md",
            relativePath: "Week 1/lesson.notes.md",
            absolutePath: "/tmp/course/Week 1/lesson.notes.md",
            kind: "note",
          },
        ],
      },
    ];

    expect(
      listLessonEntriesForSelection(entries, "week-1/lesson.mp4").map(
        (entry) => entry.name,
      ),
    ).toEqual(["lesson.mp4", "lesson.notes.md"]);
  });
});

describe("findNextVideo", () => {
  it("returns the next video after the current lesson", () => {
    const entries: CourseEntry[] = [
      {
        id: "week-1",
        name: "Week 1",
        relativePath: "Week 1",
        absolutePath: "/tmp/course/Week 1",
        kind: "directory",
        children: [
          {
            id: "week-1/intro.mp4",
            name: "intro.mp4",
            relativePath: "Week 1/intro.mp4",
            absolutePath: "/tmp/course/Week 1/intro.mp4",
            kind: "video",
          },
          {
            id: "week-1/deep-dive.mp4",
            name: "deep-dive.mp4",
            relativePath: "Week 1/deep-dive.mp4",
            absolutePath: "/tmp/course/Week 1/deep-dive.mp4",
            kind: "video",
          },
        ],
      },
    ];

    expect(findNextVideo(entries, "week-1/intro.mp4")?.id).toBe("week-1/deep-dive.mp4");
  });

  it("preserves nested course section order", () => {
    const entries: CourseEntry[] = [
      {
        id: "week-1",
        name: "Week 1",
        relativePath: "Week 1",
        absolutePath: "/tmp/course/Week 1",
        kind: "directory",
        children: [
          {
            id: "week-1/intro.mp4",
            name: "intro.mp4",
            relativePath: "Week 1/intro.mp4",
            absolutePath: "/tmp/course/Week 1/intro.mp4",
            kind: "video",
          },
        ],
      },
      {
        id: "week-2",
        name: "Week 2",
        relativePath: "Week 2",
        absolutePath: "/tmp/course/Week 2",
        kind: "directory",
        children: [
          {
            id: "week-2/topic-a",
            name: "Topic A",
            relativePath: "Week 2/Topic A",
            absolutePath: "/tmp/course/Week 2/Topic A",
            kind: "directory",
            children: [
              {
                id: "week-2/topic-a/lesson.mp4",
                name: "lesson.mp4",
                relativePath: "Week 2/Topic A/lesson.mp4",
                absolutePath: "/tmp/course/Week 2/Topic A/lesson.mp4",
                kind: "video",
              },
            ],
          },
        ],
      },
    ];

    expect(findNextVideo(entries, "week-1/intro.mp4")?.id).toBe("week-2/topic-a/lesson.mp4");
  });

  it("returns null for the last video in the course", () => {
    const entries: CourseEntry[] = [
      {
        id: "week-1/final.mp4",
        name: "final.mp4",
        relativePath: "Week 1/final.mp4",
        absolutePath: "/tmp/course/Week 1/final.mp4",
        kind: "video",
      },
    ];

    expect(findNextVideo(entries, "week-1/final.mp4")).toBeNull();
  });
});
