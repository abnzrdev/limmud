import { expect, it } from "vitest";
import { normalizeTags, parseLessonTags, tagTone } from "./lessonTags";
import {
  withDefaultLessonState,
  serializeLessonStateRecord,
  deserializeLessonStateRecord,
} from "./persistence";
it("round trips tags with existing completion intact", () => {
  const state = withDefaultLessonState({ completedLessons: ["intro.mp4"] });
  const record = serializeLessonStateRecord({
    ...state,
    lessonTags: { "intro.mp4": [" Python ", "python"] },
  });
  const restored = deserializeLessonStateRecord(record as Record<string, string>);
  expect(restored.lessonTags).toEqual({ "intro.mp4": ["python"] });
  expect(restored.completedLessons).toEqual(["intro.mp4"]);
});
it("normalizes and bounds user tags", () => {
  expect(normalizeTags([" Python ", "python", "", null, "Project"])).toEqual(["python", "project"]);
  expect(normalizeTags(Array.from({ length: 12 }, (_, i) => `tag${i}`))).toHaveLength(8);
});
it("handles legacy and damaged saved data", () => {
  expect(parseLessonTags(undefined)).toEqual({});
  expect(parseLessonTags("bad json")).toEqual({});
  expect(parseLessonTags('{"1.mp4":[" Review ","review"],"2.mp4":42}')).toEqual({
    "1.mp4": ["review"],
    "2.mp4": [],
  });
  expect(tagTone("python")).toBe(tagTone("python"));
  expect(tagTone("python")).toBeLessThan(5);
});
