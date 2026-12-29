// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { HomeDashboard } from "./HomeDashboard";
import type { AppModel } from "../../hooks/useAppModel";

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
  expect(screen.getByText("No courses yet")).toBeInTheDocument();
  expect(screen.getByText("No learning events have been recorded yet.")).toBeInTheDocument();
  expect(screen.getByText("day streak")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Daily goal minutes"), { target: { value: "45" } });
  fireEvent.click(screen.getByRole("button", { name: "Save goal" }));
  expect(setDailyGoalMinutes).toHaveBeenCalledWith(45);
});

it("resumes the most recently opened available course", () => {
  const onOpenCourse = vi.fn();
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
      days: { "2026-12-29": { date: "2026-12-29", seconds: 120, byCourse: { "/course-b": 120 } } },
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

  expect(screen.getByRole("heading", { name: "Lesson Two" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Resume Lesson" }));
  expect(onOpenCourse).toHaveBeenCalledWith("/course-b");
});
