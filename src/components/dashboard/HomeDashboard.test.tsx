// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { HomeDashboard } from "./HomeDashboard";
import type { AppModel } from "../../hooks/useAppModel";
import { localDateKey } from "../../lib/persistence";

afterEach(cleanup);

it("shows honest empty states and saves a daily goal from real ledger data", () => {
  const setDailyGoalMinutes = vi.fn();
  const model = {
    knownCourses: [],
    studyLedger: {
      version: 1,
      dailyGoalMinutes: 60,
      days: {},
      recentActivity: [],
      migratedCourseDays: [],
      noteFingerprints: {},
    },
    setDailyGoalMinutes,
  } as unknown as AppModel;

  render(
    <HomeDashboard
      model={model}
      onOpenCourse={vi.fn()}
      onOpenFolder={vi.fn()}
      onOpenActivity={vi.fn()}
    />,
  );

  expect(screen.getByRole("heading", { name: "Home" })).toBeInTheDocument();
  expect(screen.getByText("Learning activity")).toBeInTheDocument();
  expect(screen.getByLabelText("Activity year")).toBeInTheDocument();
  expect(screen.getByText("No courses yet")).toBeInTheDocument();
  expect(screen.getByText("No learning events have been recorded yet.")).toBeInTheDocument();
  expect(screen.getByText("study streak")).toBeInTheDocument();
  const continueLearning = screen.getByRole("region", { name: "Continue learning" });
  const stats = screen.getByRole("region", { name: "Learning statistics" });
  const studyActivity = screen.getByRole("region", { name: "Annual study activity" });
  const dailyGoal = screen.getByRole("region", { name: "Daily goal" });
  const recentActivity = screen.getByRole("region", { name: "Recent activity" });
  expect(continueLearning.compareDocumentPosition(stats) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  expect(stats.compareDocumentPosition(studyActivity) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  expect(studyActivity.compareDocumentPosition(dailyGoal) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  expect(dailyGoal.compareDocumentPosition(recentActivity) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  expect(screen.queryByLabelText("Daily goal minutes")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Edit goal" }));
  fireEvent.change(screen.getByLabelText("Daily goal minutes"), { target: { value: "45" } });
  fireEvent.click(screen.getByRole("button", { name: "Save goal" }));
  expect(setDailyGoalMinutes).toHaveBeenCalledWith(45);
});

it("resumes the most recently opened available course", () => {
  const onOpenCourse = vi.fn();
  const today = localDateKey(new Date());
  const model = {
    knownCourses: [
      {
        root: "/course-b",
        name: "Course B",
        lastOpenedAt: "2026-12-29T10:00:00.000Z",
        coverPath: null,
        coverUrl: null,
        available: true,
        completedLessons: 1,
        totalLessons: 4,
        selectedEntryId: "lesson-2",
        selectedLessonName: "Lesson Two",
        lessonNames: [],
        bookmarkedLessonNames: [],
        noteNames: [],
        studyStats: null,
      },
    ],
    studyLedger: {
      version: 1,
      dailyGoalMinutes: 60,
      days: { [today]: { date: today, seconds: 42, byCourse: { "/course-b": 42 } } },
      recentActivity: [],
      migratedCourseDays: [],
      noteFingerprints: {},
    },
    setDailyGoalMinutes: vi.fn(),
  } as unknown as AppModel;

  render(
    <HomeDashboard
      model={model}
      onOpenCourse={onOpenCourse}
      onOpenFolder={vi.fn()}
      onOpenActivity={vi.fn()}
    />,
  );

  expect(screen.getByRole("heading", { name: "Course B" })).toBeInTheDocument();
  expect(screen.getByText("Lesson Two")).toBeInTheDocument();
  expect(screen.getByText("42 sec")).toBeInTheDocument();
  expect(screen.getByText("42 sec of 60 min")).toBeInTheDocument();
  expect(screen.getByRole("img", { name: `${today}, 42 sec` })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Resume Lesson" }));
  expect(onOpenCourse).toHaveBeenCalledWith("/course-b");
});

it("opens a recent activity event from the recorded ledger", () => {
  const onOpenActivity = vi.fn();
  const event = {
    id: "note-1",
    type: "note-saved" as const,
    courseRoot: "/course-b",
    target: "notes/lesson-two.md",
    at: "2026-12-29T10:05:00.000Z",
  };
  const model = {
    knownCourses: [
      {
        root: "/course-b",
        name: "Course B",
        lastOpenedAt: "2026-12-29T10:00:00.000Z",
        coverPath: null,
        coverUrl: null,
        available: true,
        completedLessons: 1,
        totalLessons: 4,
        selectedEntryId: "lesson-2",
        selectedLessonName: "Lesson Two",
        lessonNames: [],
        bookmarkedLessonNames: [],
        noteNames: [],
        studyStats: null,
      },
    ],
    studyLedger: {
      version: 1,
      dailyGoalMinutes: 60,
      days: {},
      recentActivity: [event],
      migratedCourseDays: [],
      noteFingerprints: {},
    },
    setDailyGoalMinutes: vi.fn(),
  } as unknown as AppModel;

  render(
    <HomeDashboard
      model={model}
      onOpenCourse={vi.fn()}
      onOpenFolder={vi.fn()}
      onOpenActivity={onOpenActivity}
    />,
  );

  fireEvent.click(screen.getByRole("button", { name: /Note saved/ }));
  expect(onOpenActivity).toHaveBeenCalledWith(event);
});
