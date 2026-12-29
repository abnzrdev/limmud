// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DesktopAppShell } from "./DesktopAppShell";

const model = vi.hoisted(() => ({
  knownCourses: [
    {
      root: "/synthetic/course-a",
      name: "Course A",
      lastOpenedAt: "2026-08-10T10:00:00.000Z",
      coverPath: null,
      coverUrl: null,
      available: true,
      completedLessons: 1,
      totalLessons: 2,
      selectedEntryId: "lesson-2",
      selectedLessonName: "Lesson Two",
      lessonNames: ["Lesson One", "Lesson Two"],
      bookmarkedLessonNames: [],
      noteNames: [],
    },
  ],
  theme: "dark",
  currentCourseRoot: null as string | null,
  selectedEntry: null,
  entries: [],
  studyLedger: {
    version: 1,
    dailyGoalMinutes: 60,
    days: {},
    recentActivity: [],
    migratedCourseDays: [],
  },
  setDailyGoalMinutes: vi.fn(),
  openKnownCourse: vi.fn(async () => true),
  locateCourse: vi.fn(async () => true),
  openCourse: vi.fn(),
  toggleTheme: vi.fn(),
  changeCourseCover: vi.fn(),
  clearCourseCover: vi.fn(),
  forgetCourse: vi.fn(),
}));

vi.mock("../../hooks/useAppModel", () => ({ useAppModel: () => model }));
vi.mock("./AppShell", () => ({
  AppShell: () => (
    <div>
      <h1>Study workspace</h1>
      <input aria-label="Retained workspace draft" />
    </div>
  ),
}));
vi.mock("../dictionary/DictionaryDrawer", () => ({ DictionaryDrawer: () => null }));
afterEach(() => {
  cleanup();
  model.currentCourseRoot = null;
  vi.clearAllMocks();
});

it("starts on Dashboard, resumes the existing workspace, and returns home", async () => {
  render(<DesktopAppShell />);
  expect(screen.getByRole("heading", { name: "Home" })).toBeInTheDocument();
  expect(document.querySelector(".desktop-windowbar")).toHaveAttribute("data-tauri-drag-region");
  expect(screen.queryByText("Zen Mode")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Resume Lesson" }));
  await waitFor(() => expect(model.openKnownCourse).toHaveBeenCalledWith("/synthetic/course-a"));
  expect(screen.getByRole("heading", { name: "Study workspace" })).toBeInTheDocument();
  expect(document.querySelector(".desktop-windowbar")).toHaveAttribute("data-tauri-drag-region");

  fireEvent.click(screen.getByRole("button", { name: "Home" }));
  expect(screen.getByRole("heading", { name: "Home" })).toBeInTheDocument();
});

it("keeps one navigation rail and a mounted workspace across Home, with in-app dialogs", async () => {
  render(<DesktopAppShell />);
  const navigation = screen.getByLabelText("Application navigation");
  fireEvent.click(screen.getByRole("button", { name: "Resume Lesson" }));
  await waitFor(() =>
    expect(screen.getByRole("heading", { name: "Study workspace" })).toBeVisible(),
  );
  const draft = screen.getByLabelText("Retained workspace draft");
  fireEvent.change(draft, { target: { value: "Keep this session" } });
  fireEvent.click(screen.getByRole("button", { name: "Home" }));
  expect(screen.getByLabelText("Application navigation")).toBe(navigation);
  expect(draft).toHaveValue("Keep this session");
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  expect(screen.getByRole("dialog", { name: "Search" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Close Search" }));
  fireEvent.click(screen.getByRole("button", { name: "AI chat" }));
  expect(screen.getByRole("dialog", { name: "AI chat" })).toBeVisible();
});

it("closes the More menu after an outside click", () => {
  render(<DesktopAppShell />);
  const more = screen.getByLabelText("More").closest("details");
  fireEvent.click(screen.getByLabelText("More"));
  expect(more).toHaveAttribute("open");
  expect(screen.getByRole("link", { name: "Source code" })).toBeVisible();
  fireEvent.pointerDown(screen.getByRole("heading", { name: "Home" }));
  expect(more).not.toHaveAttribute("open");
});

it("closes course actions with Escape and returns keyboard focus to the trigger", () => {
  render(<DesktopAppShell />);
  fireEvent.click(screen.getByRole("button", { name: "My Courses" }));
  const trigger = screen.getByRole("button", { name: "Course actions for Course A" });
  fireEvent.click(trigger);
  expect(screen.getByRole("button", { name: "Choose Cover" })).toBeInTheDocument();
  screen.getByRole("button", { name: "Choose Cover" }).focus();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("button", { name: "Choose Cover" })).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
});

it("registers the command guide shortcut and removes its listener on unmount", () => {
  const { unmount } = render(<DesktopAppShell />);
  fireEvent.keyDown(window, { key: "P", code: "KeyP", ctrlKey: true, shiftKey: true });
  expect(screen.getByRole("dialog", { name: "Commands" })).toBeVisible();
  fireEvent.change(screen.getByRole("combobox", { name: "Find a command" }), {
    target: { value: "terminal" },
  });
  expect(screen.getByRole("option", { name: /Toggle terminal/ })).toBeDisabled();
  unmount();
  const event = new KeyboardEvent("keydown", {
    key: "P",
    code: "KeyP",
    ctrlKey: true,
    shiftKey: true,
    cancelable: true,
    bubbles: true,
  });
  expect(window.dispatchEvent(event)).toBe(true);
});
