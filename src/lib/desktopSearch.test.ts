import { expect, it } from "vitest";
import { searchStudyLibrary } from "./desktopSearch";

const sources = {
  courseRoot: "/course",
  courses: [
    {
      root: "/course",
      name: "Python",
      available: true,
      lessonNames: ["Variables"],
      noteNames: ["Variables notes"],
      bookmarkedLessonNames: [],
    },
  ],
  entries: [
    {
      id: "v",
      name: "Variables.mp4",
      relativePath: "Day 1/Variables.mp4",
      absolutePath: "/course/Day 1/Variables.mp4",
      kind: "video" as const,
    },
    {
      id: "n",
      name: "Variables.notes.md",
      relativePath: "Day 1/Variables.notes.md",
      absolutePath: "/course/Day 1/Variables.notes.md",
      kind: "note" as const,
    },
  ],
};

it("leaves blank search empty and matches actual lesson paths without duplicate registry rows", () => {
  expect(searchStudyLibrary(" ", "all", sources).items).toEqual([]);
  const result = searchStudyLibrary("variables", "lessons", sources);
  expect(result.items).toHaveLength(1);
  expect(result.items[0].entry?.relativePath).toBe("Day 1/Variables.mp4");
});

it("filters notes and preserves unavailable course information", () => {
  expect(searchStudyLibrary("variables", "notes", sources).items.map((item) => item.kind)).toEqual([
    "notes",
  ]);
  const result = searchStudyLibrary("Offline", "all", {
    courses: [{ root: "/gone", name: "Offline", available: false, lessonNames: [], noteNames: [] }],
    entries: [],
    courseRoot: null,
  });
  expect(result.items[0].available).toBe(false);
});
