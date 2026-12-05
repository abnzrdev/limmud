import { expect, it } from "vitest";
import { commandForKey, studyCommands } from "./studyCommands";
const key = {
  key: "p",
  code: "KeyP",
  ctrlKey: true,
  shiftKey: true,
  altKey: false,
  metaKey: false,
  repeat: false,
  isComposing: false,
};
it("matches exact shortcuts and preserves typing, composition and held keys", () => {
  expect(commandForKey(key, true)).toBe("commands");
  expect(commandForKey({ ...key, repeat: true }, false)).toBeNull();
  expect(commandForKey({ ...key, isComposing: true }, false)).toBeNull();
  expect(commandForKey({ ...key, metaKey: true }, false)).toBeNull();
  expect(commandForKey({ ...key, shiftKey: false }, false)).toBeNull();
  expect(
    commandForKey(
      {
        ...key,
        key: "ArrowRight",
        code: "ArrowRight",
        ctrlKey: false,
        shiftKey: false,
        altKey: true,
      },
      true,
    ),
  ).toBeNull();
  expect(
    commandForKey(
      {
        ...key,
        key: "ArrowRight",
        code: "ArrowRight",
        ctrlKey: false,
        shiftKey: false,
        altKey: true,
      },
      false,
    ),
  ).toBe("next");
  expect(commandForKey({ ...key, key: "`", code: "Backquote", shiftKey: false }, true)).toBe(
    "terminal",
  );
});
it("has a unique binding and action for every listed command", () => {
  expect(new Set(studyCommands.map((command) => command.keys)).size).toBe(studyCommands.length);
  expect(new Set(studyCommands.map((command) => command.id)).size).toBe(studyCommands.length);
});
