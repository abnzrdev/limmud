// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { AppShell } from "./AppShell";
import type { AppModel } from "../../hooks/useAppModel";

const panelMocks = vi.hoisted(() => ({ setLayout: vi.fn(), terminalMounts: 0 }));

vi.mock("react-resizable-panels", () => ({
  Group: ({
    children,
    id,
    onLayoutChanged,
  }: {
    children: React.ReactNode;
    id: string;
    onLayoutChanged?: (
      layout: Record<string, number>,
      meta: { isUserInteraction: boolean },
    ) => void;
  }) => (
    <div data-testid={id}>
      {children}
      <button
        type="button"
        aria-label={`Test resize ${id}`}
        onClick={() =>
          onLayoutChanged?.(
            id === "workspace-layout"
              ? { "course-workspace": 12, "center-workspace": 52, "right-workspace": 36 }
              : { "lesson-video": 62, "lesson-dock": 38 },
            { isUserInteraction: true },
          )
        }
      />
    </div>
  ),
  Panel: ({ children, id }: { children: React.ReactNode; id: string }) => (
    <div data-panel={id}>{children}</div>
  ),
  Separator: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
    <div role="separator" tabIndex={0} {...props}>
      {children}
    </div>
  ),
  useGroupRef: () => ({ current: { setLayout: panelMocks.setLayout } }),
  usePanelRef: () => ({ current: null }),
}));

vi.mock("../workspace/CourseTerminal", () => ({
  CourseTerminal: ({
    visible,
    maximized,
    onToggleMaximized,
  }: {
    visible: boolean;
    maximized: boolean;
    onToggleMaximized: () => void;
  }) => {
    useEffect(() => {
      panelMocks.terminalMounts += 1;
    }, []);
    return (
      <section aria-label="Course terminal" data-visible={visible} data-maximized={maximized}>
        <span>terminal-session</span>
        <button type="button" onClick={onToggleMaximized}>
          {maximized ? "Restore Terminal" : "Maximize Terminal"}
        </button>
      </section>
    );
  },
}));
vi.mock("../dictionary/DictionaryDrawer", () => ({
  DictionaryDrawer: ({ open, onClose }: { open: boolean; onClose: () => void }) => (
    <aside aria-label="Dictionary drawer" hidden={!open}>
      Dictionary open
      <button type="button" onClick={onClose}>
        Close Dictionary
      </button>
    </aside>
  ),
}));

vi.mock("@codemirror/lang-markdown", () => ({
  markdown: () => [],
}));

vi.mock("@uiw/react-codemirror", () => ({
  default: ({ value }: { value: string }) => <div>{value}</div>,
}));

afterEach(cleanup);

it("moves the same terminal between the sidebar and bottom while preserving its session", () => {
  panelMocks.terminalMounts = 0;
  const { container } = render(<AppShell model={modelStub()} />);
  const terminal = screen.getByLabelText("Course terminal");
  expect(terminal.closest('[data-panel="right-workspace"]')).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Terminal" }));
  expect(terminal).toHaveAttribute("data-visible", "true");
  fireEvent.click(screen.getByRole("button", { name: "Dock terminal below video" }));
  expect(terminal.closest('[data-panel="lesson-dock"]')).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Move terminal to right sidebar" }));
  expect(terminal.closest('[data-panel="right-workspace"]')).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Focus timer" }));
  expect(screen.getByLabelText("Study tools panel")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Close study tools" }));
  expect(screen.getByLabelText("Study tools panel")).not.toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Terminal" }));
  fireEvent.click(screen.getByRole("button", { name: "Maximize Terminal" }));
  expect(container.querySelector(".study-terminal--maximized")).toBeInTheDocument();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(container.querySelector(".study-terminal--maximized")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Focus on this lesson" }));
  expect(screen.getByRole("button", { name: "Exit Zen" })).toHaveTextContent("Exit Zen");
  expect(screen.queryByRole("button", { name: "Mark Done" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Bookmark" })).not.toBeInTheDocument();
  expect(terminal).toHaveAttribute("data-visible", "false");
  fireEvent.keyDown(window, { key: "Escape" });
  expect(terminal).toHaveAttribute("data-visible", "true");
  expect(panelMocks.terminalMounts).toBe(1);
});

it("keeps the open note draft when notes move between the sidebar and bottom dock", () => {
  render(
    <AppShell
      model={modelStub({
        noteBody: "dock draft",
        lessonEntries: [
          {
            id: "note",
            name: "140 - Higher Order Functions and Event Listeners.md",
            relativePath: "140 - Higher Order Functions and Event Listeners.md",
            absolutePath: "/tmp/course/140 - Higher Order Functions and Event Listeners.md",
            kind: "note",
          },
        ],
        selectedEntry: {
          id: "lesson",
          name: "140 - Python Higher Order Functions.mp4",
          relativePath: "140 - Python Higher Order Functions.mp4",
          absolutePath: "/tmp/course/140 - Python Higher Order Functions.mp4",
          kind: "video",
        },
      })}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Notes" }));
  expect(screen.getByText("dock draft")).toBeInTheDocument();
  expect(
    screen.getByRole("tab", { name: "140 - Higher Order Functions and Event Listeners.md" }),
  ).toHaveAttribute("title", "140 - Higher Order Functions and Event Listeners.md");
  expect(screen.getByRole("button", { name: "Save Notes" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Dock notes below video" }));
  expect(screen.getByText("dock draft").closest('[data-panel="lesson-dock"]')).toBeInTheDocument();
  expect(screen.getByRole("separator", { name: "Resize video and lesson dock" })).toHaveAttribute(
    "title",
    "Drag to resize the lesson dock",
  );
  expect(screen.getByRole("button", { name: "Move notes to right sidebar" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Save Notes" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Move notes to right sidebar" }));
  expect(
    screen.getByText("dock draft").closest('[data-panel="right-workspace"]'),
  ).toBeInTheDocument();
});

it("persists user resizing and collapses the outline", () => {
  const setWorkspaceLayout = vi.fn();
  render(<AppShell model={modelStub({ setWorkspaceLayout })} />);
  fireEvent.click(screen.getByRole("button", { name: "Focus timer" }));
  fireEvent.click(screen.getByRole("button", { name: "Test resize workspace-layout" }));
  fireEvent.click(screen.getByRole("button", { name: "Notes" }));
  fireEvent.click(screen.getByRole("button", { name: "Dock notes below video" }));
  fireEvent.click(screen.getByRole("button", { name: "Test resize lesson-dock-layout" }));
  expect(setWorkspaceLayout).toHaveBeenCalledWith(
    expect.objectContaining({ courseSize: 12, rightSize: 36 }),
  );
  expect(setWorkspaceLayout).toHaveBeenCalledWith(expect.objectContaining({ verticalSplit: 62 }));
  fireEvent.click(screen.getByRole("button", { name: "Collapse course sidebar" }));
  expect(screen.getByRole("button", { name: "Show course outline" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Show course outline" }));
  expect(screen.getByRole("heading", { name: "Course Outline" })).toBeVisible();
  expect(setWorkspaceLayout).toHaveBeenLastCalledWith(
    expect.objectContaining({ courseCollapsed: false }),
  );
});

it("reveals the retained terminal and outline when a keyboard command exits Zen", () => {
  const model = modelStub();
  const { rerender } = render(<AppShell model={model} />);
  fireEvent.click(screen.getByRole("button", { name: "Terminal" }));
  rerender(<AppShell model={model} zenMode />);
  expect(screen.getByLabelText("Course terminal")).toHaveAttribute("data-visible", "false");
  rerender(
    <AppShell
      model={model}
      zenMode={false}
      workspaceRequest={{ action: "terminal", sequence: 1, open: true }}
    />,
  );
  expect(screen.getByLabelText("Course terminal")).toHaveAttribute("data-visible", "true");
  rerender(
    <AppShell
      model={model}
      zenMode
      workspaceRequest={{ action: "terminal", sequence: 1, open: true }}
    />,
  );
  rerender(
    <AppShell
      model={model}
      zenMode={false}
      workspaceRequest={{ action: "outline", sequence: 2, open: true }}
    />,
  );
  expect(screen.getByRole("heading", { name: "Course Outline" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Show course outline" })).not.toBeInTheDocument();
});

it("only populates matching lesson materials and opens empty notes deliberately", async () => {
  const matching = {
    id: "note",
    name: "lesson.txt",
    relativePath: "lesson.txt",
    absolutePath: "/tmp/course/lesson.txt",
    kind: "note" as const,
  };
  const unrelated = { ...matching, id: "other", name: "other.txt", relativePath: "other.txt" };
  const { rerender } = render(
    <AppShell model={modelStub({ noteBody: "", lessonEntries: [unrelated] })} />,
  );
  expect(screen.getByRole("button", { name: "Notes" })).toHaveAttribute("aria-pressed", "false");
  expect(screen.queryByRole("tab", { name: /other/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Notes" }));
  expect(screen.getByRole("button", { name: "Notes" })).toHaveAttribute("aria-pressed", "true");
  rerender(<AppShell model={modelStub({ noteBody: "", lessonEntries: [matching, unrelated] })} />);
  await waitFor(() => expect(screen.getByRole("tab", { name: /lesson.txt/ })).toBeInTheDocument());
  expect(screen.queryByRole("tab", { name: /other/ })).not.toBeInTheDocument();
});

it("offers direct completion and batch actions above the lesson list", () => {
  const setLessonsDone = vi.fn();
  const first = {
    id: "a",
    name: "one.mp4",
    relativePath: "one.mp4",
    absolutePath: "/tmp/course/one.mp4",
    kind: "video" as const,
  };
  const second = { ...first, id: "b", name: "two.mp4", relativePath: "two.mp4" };
  render(<AppShell model={modelStub({ entries: [first, second], setLessonsDone })} />);
  fireEvent.click(screen.getByRole("checkbox", { name: "Mark one done" }));
  expect(setLessonsDone).toHaveBeenCalledWith(["one.mp4"], true);
  fireEvent.click(screen.getByRole("button", { name: "Select lessons" }));
  fireEvent.click(screen.getByRole("button", { name: "Select all" }));
  fireEvent.click(screen.getByRole("button", { name: "Mark selected done" }));
  expect(setLessonsDone).toHaveBeenCalledWith(["one.mp4", "two.mp4"], true);
  fireEvent.click(screen.getByRole("button", { name: "Mark selected not done" }));
  expect(setLessonsDone).toHaveBeenCalledWith(["one.mp4", "two.mp4"], false);
  fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
  expect(screen.getByRole("button", { name: "Mark selected done" })).toBeDisabled();
});

function modelStub(overrides: Partial<AppModel> = {}): AppModel {
  return {
    entries: [],
    selectedEntry: {
      id: "lesson",
      name: "lesson.mp4",
      relativePath: "lesson.mp4",
      absolutePath: "/tmp/course/lesson.mp4",
      kind: "video",
    },
    selectedSubtitle: null,
    lessonEntries: [],
    currentCourseRoot: "/tmp/course",
    lastOpenedCourse: "/tmp/course",
    theme: "dark",
    timerPresets: [25],
    workspaceLayout: {
      courseSize: 14,
      rightSize: 28,
      verticalSplit: 55,
      courseCollapsed: false,
      rightCollapsed: false,
      openTools: ["stats", "resources"],
    },
    dictionaryLayout: { width: 420 },
    noteBody: "# Notes",
    noteSaveStatus: "saved",
    noteSaveError: null,
    recoveredUnsavedDraft: false,
    timerMode: "focus",
    timerPreset: 25,
    resumeTime: 0,
    shouldAutoPlaySelectedEntry: false,
    todos: [],
    quickNote: "",
    resources: [],
    completedLessons: [],
    bookmarkedLessons: [],
    bookmarkedEntries: [],
    studyStats: {
      todaySeconds: 35 * 60,
      totalSeconds: 8 * 60 * 60 + 20 * 60,
      streakDays: 3,
      lastStudyDate: "2026-07-09",
      todayBySource: { videoSeconds: 30 * 60, terminalSeconds: 5 * 60 },
      totalBySource: { videoSeconds: 8 * 60 * 60, terminalSeconds: 20 * 60 },
    },
    studyLedger: {
      version: 1,
      dailyGoalMinutes: 60,
      days: {},
      recentActivity: [],
      migratedCourseDays: [],
      noteFingerprints: {},
    },
    setDailyGoalMinutes: vi.fn(),
    progressPercent: 0,
    knownCourses: [],
    status: "Loaded",
    openCourse: vi.fn(),
    openKnownCourse: vi.fn(),
    locateCourse: vi.fn(),
    changeCourseCover: vi.fn(),
    clearCourseCover: vi.fn(),
    forgetCourse: vi.fn(),
    refreshCourse: vi.fn(),
    isRefreshingCourse: false,
    openLessonFolder: vi.fn(),
    selectEntry: vi.fn(),
    setNoteBody: vi.fn(),
    saveNote: vi.fn(),
    loadTextFile: vi.fn(async () => ""),
    saveTextFile: vi.fn(async () => {}),
    pickTimerPreset: vi.fn(),
    toggleTimerMode: vi.fn(),
    toggleTheme: vi.fn(),
    setWorkspaceLayout: vi.fn(),
    setDictionaryLayout: vi.fn(),
    addTodo: vi.fn(),
    toggleTodo: vi.fn(),
    setQuickNote: vi.fn(),
    updateVideoProgress: vi.fn(),
    recordStudySeconds: vi.fn(),
    flushCourseState: vi.fn(),
    advanceToNextLesson: vi.fn(),
    importLessonResources: vi.fn(),
    openResource: vi.fn(),
    openCourseMaterial: vi.fn(),
    toggleLessonDone: vi.fn(),
    setLessonsDone: vi.fn(),
    toggleLessonBookmark: vi.fn(),
    ...overrides,
  };
}
