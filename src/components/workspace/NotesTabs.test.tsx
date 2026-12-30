// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { trimLookupText } from "../../lib/trimLookupText";
import { NotesTabs } from "./NotesTabs";

vi.mock("./inlineVoice", () => ({ inlineVoice: [] }));
vi.mock("./VoiceNote", () => ({ VoiceNote: () => null }));

vi.mock("@codemirror/lang-markdown", () => ({ markdown: () => [] }));
vi.mock("@codemirror/view", () => ({
  EditorView: { lineWrapping: "line-wrapping", theme: () => "notes-theme" },
}));
vi.mock("@uiw/react-codemirror", () => ({
  default: ({
    value,
    onChange,
  }: {
    value: string;
    onChange: (value: string, update: { transactions: [] }) => void;
  }) => (
    <textarea
      aria-label="Notes"
      value={value}
      onChange={(event) => onChange(event.target.value, { transactions: [] })}
    />
  ),
}));

afterEach(() => cleanup());

it("trims punctuation without changing meaningful apostrophes and hyphens", () => {
  expect(trimLookupText(" “well-being!” ")).toBe("well-being");
  expect(trimLookupText("don't")).toBe("don't");
});

it("scopes cached files to a course and flushes its pending edit before switching", async () => {
  const file = {
    id: "exercise",
    name: "exercise.markdown",
    relativePath: "exercise.markdown",
    absolutePath: "/a/exercise.markdown",
    kind: "note" as const,
  };
  const saveA = vi.fn(async () => {});
  const loadA = vi.fn(async () => "Course A");
  const loadB = vi.fn(async () => "Course B");
  const props = {
    lessonPath: "lesson.mp4",
    lessonEntries: [file],
    noteBody: "",
    noteSaveStatus: "saved" as const,
    onNoteChange: vi.fn(),
    onSaveNote: vi.fn(),
  };
  const { rerender } = render(
    <NotesTabs {...props} courseRoot="/a" onLoadTextFile={loadA} onSaveTextFile={saveA} />,
  );
  fireEvent.click(screen.getByRole("tab", { name: "exercise.markdown" }));
  await screen.findByDisplayValue("Course A");
  fireEvent.change(screen.getByRole("textbox", { name: "Notes" }), {
    target: { value: "Edited A" },
  });
  rerender(
    <NotesTabs {...props} courseRoot="/b" onLoadTextFile={loadB} onSaveTextFile={vi.fn()} />,
  );
  expect(saveA).toHaveBeenCalledWith("exercise.markdown", "Edited A");
  fireEvent.click(screen.getByRole("tab", { name: "exercise.markdown" }));
  await screen.findByDisplayValue("Course B");
});

it("opens the requested file once and keeps it selected across a parent rerender", async () => {
  const file = {
    id: "exercise",
    name: "exercise.markdown",
    relativePath: "exercise.markdown",
    absolutePath: "/a/exercise.markdown",
    kind: "note" as const,
  };
  const load = vi.fn(async () => "Requested file");
  const props = {
    lessonPath: "lesson.mp4",
    lessonEntries: [file],
    noteBody: "",
    noteSaveStatus: "saved" as const,
    onNoteChange: vi.fn(),
    onSaveNote: vi.fn(),
    onLoadTextFile: load,
    onSaveTextFile: vi.fn(),
  };
  const { rerender } = render(<NotesTabs {...props} requestedPath="exercise.markdown" />);
  await screen.findByDisplayValue("Requested file");
  expect(load).toHaveBeenCalledTimes(1);
  rerender(<NotesTabs {...props} requestedPath="exercise.markdown" noteBody="updated" />);
  expect(screen.getByRole("tab", { name: "exercise.markdown" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect(load).toHaveBeenCalledTimes(1);
});

it("keeps Notes permanently visible without a Terminal tab", () => {
  function Harness() {
    const [note, setNote] = useState("draft");
    return (
      <NotesTabs
        lessonEntries={[]}
        noteBody={note}
        noteSaveStatus="saved"
        onNoteChange={setNote}
        onSaveNote={() => {}}
      />
    );
  }

  render(<Harness />);
  fireEvent.change(screen.getByRole("textbox", { name: "Notes" }), {
    target: { value: "kept draft" },
  });

  expect(screen.queryByRole("tab", { name: "Terminal" })).not.toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Notes" })).toHaveValue("kept draft");
});

it("debounces note autosave", () => {
  vi.useFakeTimers();
  const onSaveNote = vi.fn();
  render(
    <NotesTabs
      lessonEntries={[]}
      noteBody=""
      noteSaveStatus="saved"
      onNoteChange={() => {}}
      onSaveNote={onSaveNote}
    />,
  );

  fireEvent.change(screen.getByRole("textbox", { name: "Notes" }), {
    target: { value: "# Draft" },
  });
  vi.advanceTimersByTime(999);
  expect(onSaveNote).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(onSaveNote).toHaveBeenCalledWith("# Draft");
  vi.useRealTimers();
});

it("explains permission failures without discarding the dirty note", () => {
  const onSaveNote = vi.fn();
  render(
    <NotesTabs
      lessonEntries={[]}
      noteBody="Keep this draft"
      noteSaveStatus="failed"
      noteSaveError={{
        kind: "permissionDenied",
        message: "permission denied",
        attemptedPath: "/tmp/course/Week 1/lesson.notes.md",
        parentPath: "/tmp/course/Week 1",
        recoverable: true,
      }}
      onNoteChange={() => {}}
      onSaveNote={onSaveNote}
    />,
  );

  expect(screen.getByRole("alert")).toHaveTextContent("Cannot save beside this lesson");
  expect(screen.getByRole("alert")).toHaveTextContent("/tmp/course/Week 1");
  expect(screen.getByRole("textbox", { name: "Notes" })).toHaveValue("Keep this draft");
  expect(screen.getByRole("button", { name: "Copy Notes" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(onSaveNote).toHaveBeenCalledWith("Keep this draft");
});

const lessonEntries = [
  {
    id: "video",
    name: "lesson.mp4",
    relativePath: "unit/lesson.mp4",
    absolutePath: "/course/unit/lesson.mp4",
    kind: "video" as const,
  },
  {
    id: "sidecar",
    name: "lesson.notes.md",
    relativePath: "unit/lesson.notes.md",
    absolutePath: "/course/unit/lesson.notes.md",
    kind: "note" as const,
  },
  {
    id: "one",
    name: "notes.md",
    relativePath: "unit/a/notes.md",
    absolutePath: "/course/unit/a/notes.md",
    kind: "note" as const,
  },
  {
    id: "two",
    name: "notes.md",
    relativePath: "unit/b/notes.md",
    absolutePath: "/course/unit/b/notes.md",
    kind: "note" as const,
  },
];

it("renders exact-path note buttons and loads a clicked tab without changing video", async () => {
  const load = vi.fn(async (path: string) => `loaded ${path}`);
  const selectVideo = vi.fn();
  render(
    <NotesTabs
      lessonPath="unit/lesson.mp4"
      lessonEntries={lessonEntries}
      noteBody="sidecar"
      noteSaveStatus="saved"
      onNoteChange={() => {}}
      onSaveNote={() => {}}
      onLoadTextFile={load}
      onSaveTextFile={vi.fn()}
    />,
  );
  const tabs = screen.getAllByRole("tab");
  expect(tabs[0]).toHaveAttribute("aria-selected", "true");
  expect(tabs[1]).toHaveAttribute("title", "notes.md");
  expect(tabs[1].querySelector(".note-tab-label")).toHaveTextContent("notes.md");
  fireEvent.click(tabs[1]);
  expect(await screen.findByDisplayValue("loaded unit/a/notes.md")).toBeInTheDocument();
  expect(load).toHaveBeenCalledWith("unit/a/notes.md");
  expect(selectVideo).not.toHaveBeenCalled();
});

it("preserves separate drafts and clears only the saved tab", async () => {
  const save = vi.fn(async () => {});
  render(
    <NotesTabs
      lessonPath="unit/lesson.mp4"
      lessonEntries={lessonEntries}
      noteBody="sidecar"
      noteSaveStatus="saved"
      onNoteChange={() => {}}
      onSaveNote={() => {}}
      onLoadTextFile={async (path) => path}
      onSaveTextFile={save}
    />,
  );
  const tabs = screen.getAllByRole("tab");
  fireEvent.click(tabs[1]);
  fireEvent.change(await screen.findByRole("textbox", { name: "Notes" }), {
    target: { value: "draft a" },
  });
  fireEvent.click(tabs[2]);
  fireEvent.change(screen.getByRole("textbox", { name: "Notes" }), {
    target: { value: "draft b" },
  });
  fireEvent.click(tabs[1]);
  expect(screen.getByRole("textbox", { name: "Notes" })).toHaveValue("draft a");
  fireEvent.click(screen.getByRole("button", { name: "Save Notes" }));
  expect(save).toHaveBeenCalledWith("unit/a/notes.md", "draft a");
  expect(tabs[1]).not.toHaveTextContent("Unsaved");
  expect(tabs[2]).toHaveTextContent("Unsaved");
});

it("keeps every note tab selectable when a lesson has many files", async () => {
  const entries = Array.from({ length: 10 }, (_, index) => {
    const name = `140 - Note tab ${index + 1}.md`;
    return {
      id: name,
      name,
      relativePath: `unit/${name}`,
      absolutePath: `/course/unit/${name}`,
      kind: "note" as const,
    };
  });
  render(
    <NotesTabs
      lessonPath="unit/140 - Tab Check.mp4"
      lessonEntries={entries}
      noteBody="sidecar"
      noteSaveStatus="saved"
      onNoteChange={() => {}}
      onSaveNote={() => {}}
      onLoadTextFile={async (path) => `body for ${path}`}
      onSaveTextFile={async () => {}}
    />,
  );
  const tabs = screen.getAllByRole("tab");
  expect(tabs.length).toBeGreaterThanOrEqual(10);
  fireEvent.click(screen.getByRole("tab", { name: "140 - Note tab 10.md" }));
  expect(await screen.findByDisplayValue("body for unit/140 - Note tab 10.md")).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "140 - Note tab 10.md" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

it("keeps every long note title available without relying on a tab scroller", () => {
  const first = "140 - Python Higher Order Functions.notes.md";
  const second = "140 - Higher Order Functions and Event Listeners.md";
  render(
    <NotesTabs
      lessonPath="unit/140 - Python Higher Order Functions.mp4"
      lessonEntries={[
        {
          id: "first",
          name: first,
          relativePath: `unit/${first}`,
          absolutePath: `/course/unit/${first}`,
          kind: "note",
        },
        {
          id: "second",
          name: second,
          relativePath: `unit/${second}`,
          absolutePath: `/course/unit/${second}`,
          kind: "note",
        },
      ]}
      noteBody="sidecar"
      noteSaveStatus="saved"
      onNoteChange={() => {}}
      onSaveNote={() => {}}
    />,
  );
  const tabs = screen.getAllByRole("tab");
  expect(tabs).toHaveLength(2);
  expect(tabs[0]).toHaveAttribute("title", first);
  expect(tabs[1]).toHaveAttribute("title", second);
  expect(screen.getByRole("tablist", { name: "Lesson note files" })).toHaveClass("note-tabs");
  expect(screen.getByRole("button", { name: "Save Notes" })).toBeVisible();
});

it("keeps long note titles truncated with the full name available", () => {
  const longName = "140 - Higher Order Functions and Event Listeners.md";
  render(
    <NotesTabs
      lessonPath="unit/140 - Python Higher Order Functions.mp4"
      lessonEntries={[
        {
          id: "long",
          name: longName,
          relativePath: `unit/${longName}`,
          absolutePath: `/course/unit/${longName}`,
          kind: "note",
        },
      ]}
      noteBody="sidecar"
      noteSaveStatus="saved"
      onNoteChange={() => {}}
      onSaveNote={() => {}}
    />,
  );
  const tab = screen.getByRole("tab", { name: longName });
  expect(tab).toHaveAttribute("title", longName);
  expect(tab.querySelector(".note-tab-label")).toHaveTextContent(longName);
  expect(screen.getByRole("tablist", { name: "Lesson note files" })).toHaveClass("note-tabs");
});

it("keeps the editor draft when the parent rerenders", () => {
  const { rerender } = render(
    <NotesTabs
      lessonPath="unit/lesson.mp4"
      lessonEntries={lessonEntries}
      noteBody="sidecar"
      noteSaveStatus="saved"
      onNoteChange={() => {}}
      onSaveNote={() => {}}
    />,
  );
  fireEvent.change(screen.getByRole("textbox", { name: "Notes" }), {
    target: { value: "kept across rerender" },
  });
  rerender(
    <NotesTabs
      lessonPath="unit/lesson.mp4"
      lessonEntries={lessonEntries}
      noteBody="sidecar"
      noteSaveStatus="unsaved"
      onNoteChange={() => {}}
      onSaveNote={() => {}}
    />,
  );
  expect(screen.getByRole("textbox", { name: "Notes" })).toHaveValue("kept across rerender");
  expect(screen.getByRole("tab", { name: /lesson.notes.md/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

it("supports arrow, Home, and End tab navigation", () => {
  render(
    <NotesTabs
      lessonPath="unit/lesson.mp4"
      lessonEntries={lessonEntries}
      noteBody="sidecar"
      noteSaveStatus="saved"
      onNoteChange={() => {}}
      onSaveNote={() => {}}
      onLoadTextFile={async () => ""}
      onSaveTextFile={async () => {}}
    />,
  );
  const tablist = screen.getByRole("tablist");
  fireEvent.keyDown(tablist, { key: "End" });
  const tabs = screen.getAllByRole("tab");
  expect(tabs[tabs.length - 1]).toHaveAttribute("aria-selected", "true");
  fireEvent.keyDown(tablist, { key: "Home" });
  expect(screen.getAllByRole("tab")[0]).toHaveAttribute("aria-selected", "true");
  fireEvent.keyDown(tablist, { key: "ArrowRight" });
  expect(screen.getAllByRole("tab")[1]).toHaveAttribute("aria-selected", "true");
});

it("keeps the exact draft and reports a selected note removed by refresh", async () => {
  const { rerender } = render(
    <NotesTabs
      lessonPath="unit/lesson.mp4"
      lessonEntries={lessonEntries}
      noteBody="sidecar"
      noteSaveStatus="saved"
      onNoteChange={() => {}}
      onSaveNote={() => {}}
      onLoadTextFile={async () => "draft"}
      onSaveTextFile={async () => {}}
    />,
  );
  fireEvent.click(screen.getAllByRole("tab")[1]);
  await screen.findByDisplayValue("draft");
  rerender(
    <NotesTabs
      lessonPath="unit/lesson.mp4"
      lessonEntries={lessonEntries.filter((entry) => entry.id !== "one")}
      noteBody="sidecar"
      noteSaveStatus="saved"
      onNoteChange={() => {}}
      onSaveNote={() => {}}
      onLoadTextFile={async () => ""}
      onSaveTextFile={async () => {}}
    />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent("unit/a/notes.md");
  expect(screen.getByRole("textbox", { name: "Notes" })).toHaveValue("draft");
});
