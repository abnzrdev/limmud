import { describe, expect, it } from "vitest";
import {
  annualHeatmap,
  appendRecentActivity,
  creditStudySeconds,
  dailyGoalProgress,
  emptyStudyLedger,
  learningStreak,
  migrateCourseStudyHistory,
  sanitizeStudyLedger,
  setDailyGoalMinutes,
  totalStudySeconds,
} from "../lib/studyAccounting";

const emptyStats = {
  todaySeconds: 0,
  totalSeconds: 0,
  streakDays: 0,
  lastStudyDate: null,
  todayBySource: { videoSeconds: 0, terminalSeconds: 0 },
  totalBySource: { videoSeconds: 0, terminalSeconds: 0 },
};

describe("study accounting ledger", () => {
  it("aggregates courses on the same local day without double-counting a later migration", () => {
    let ledger = emptyStudyLedger();
    ledger = creditStudySeconds(ledger, {
      date: "2026-12-29",
      courseRoot: "course-a",
      seconds: 40,
      today: "2026-12-29",
    });
    ledger = creditStudySeconds(ledger, {
      date: "2026-12-29",
      courseRoot: "course-b",
      seconds: 20,
      today: "2026-12-29",
    });

    expect(ledger.days["2026-12-29"]).toEqual({
      date: "2026-12-29",
      seconds: 60,
      byCourse: { "course-a": 40, "course-b": 20 },
    });
    expect(totalStudySeconds(ledger, "2026-12-29")).toBe(60);
  });

  it("ignores idle, future, and empty credits", () => {
    const ledger = creditStudySeconds(emptyStudyLedger(), {
      date: "2026-12-30",
      courseRoot: "course-a",
      seconds: 12,
      today: "2026-12-29",
    });
    expect(ledger.days).toEqual({});
    expect(
      creditStudySeconds(emptyStudyLedger(), {
        date: "2026-12-29",
        courseRoot: "course-a",
        seconds: 0,
        today: "2026-12-29",
      }).days,
    ).toEqual({});
  });

  it("rolls credit onto the new local date at midnight", () => {
    let ledger = creditStudySeconds(emptyStudyLedger(), {
      date: "2026-12-28",
      courseRoot: "course-a",
      seconds: 15,
      today: "2026-12-28",
    });
    ledger = creditStudySeconds(ledger, {
      date: "2026-12-29",
      courseRoot: "course-a",
      seconds: 5,
      today: "2026-12-29",
    });
    expect(ledger.days["2026-12-28"]?.seconds).toBe(15);
    expect(ledger.days["2026-12-29"]?.seconds).toBe(5);
    expect(dailyGoalProgress(ledger, "2026-12-29").studiedSeconds).toBe(5);
  });

  it("keeps yesterday's streak alive through today and ignores future days", () => {
    let ledger = emptyStudyLedger();
    ledger = creditStudySeconds(ledger, {
      date: "2026-12-27",
      courseRoot: "course-a",
      seconds: 10,
      today: "2026-12-29",
    });
    ledger = creditStudySeconds(ledger, {
      date: "2026-12-28",
      courseRoot: "course-b",
      seconds: 10,
      today: "2026-12-29",
    });
    ledger = creditStudySeconds(ledger, {
      date: "2026-12-30",
      courseRoot: "course-a",
      seconds: 10,
      today: "2026-12-30",
    });

    expect(learningStreak(ledger, "2026-12-29")).toBe(2);
    expect(learningStreak(ledger, "2026-12-28")).toBe(2);
    expect(learningStreak(ledger, "2026-12-26")).toBe(0);
  });

  it("counts multiple courses on one day as a single streak day", () => {
    let ledger = creditStudySeconds(emptyStudyLedger(), {
      date: "2026-12-29",
      courseRoot: "course-a",
      seconds: 8,
      today: "2026-12-29",
    });
    ledger = creditStudySeconds(ledger, {
      date: "2026-12-29",
      courseRoot: "course-b",
      seconds: 8,
      today: "2026-12-29",
    });
    expect(learningStreak(ledger, "2026-12-29")).toBe(1);
  });

  it("defaults invalid daily goals and reports progress from real activity", () => {
    const ledger = setDailyGoalMinutes(
      creditStudySeconds(emptyStudyLedger(), {
        date: "2026-12-29",
        courseRoot: "course-a",
        seconds: 1800,
        today: "2026-12-29",
      }),
      -4,
    );
    expect(ledger.dailyGoalMinutes).toBe(60);
    expect(dailyGoalProgress(setDailyGoalMinutes(ledger, 30), "2026-12-29")).toEqual({
      goalMinutes: 30,
      studiedSeconds: 1800,
      ratio: 1,
    });
  });

  it("builds heatmap data only for elapsed days in the requested year", () => {
    let ledger = creditStudySeconds(emptyStudyLedger(), {
      date: "2026-12-28",
      courseRoot: "course-a",
      seconds: 9,
      today: "2026-12-29",
    });
    ledger = creditStudySeconds(ledger, {
      date: "2025-12-31",
      courseRoot: "course-a",
      seconds: 9,
      today: "2026-12-29",
    });
    expect(annualHeatmap(ledger, 2026, "2026-12-29")).toEqual([{ date: "2026-12-28", seconds: 9 }]);
  });

  it("records recent activity once and replaces unchanged note autosaves", () => {
    let ledger = appendRecentActivity(emptyStudyLedger(), {
      id: "note-1",
      type: "note-saved",
      courseRoot: "course-a",
      target: "lesson.md",
      at: "2026-12-29T10:00:00.000Z",
    });
    ledger = appendRecentActivity(ledger, {
      id: "note-1",
      type: "note-saved",
      courseRoot: "course-a",
      target: "lesson.md",
      at: "2026-12-29T10:00:00.000Z",
    });
    ledger = appendRecentActivity(ledger, {
      id: "note-2",
      type: "note-saved",
      courseRoot: "course-a",
      target: "lesson.md",
      at: "2026-12-29T10:05:00.000Z",
    });
    expect(ledger.recentActivity).toHaveLength(1);
    expect(ledger.recentActivity[0]?.id).toBe("note-2");
  });

  it("migrates only recoverable last-study days and stays idempotent", () => {
    const courses = [
      {
        root: "course-a",
        stats: { ...emptyStats, todaySeconds: 25, totalSeconds: 400, lastStudyDate: "2026-12-28" },
      },
      {
        root: "course-b",
        stats: { ...emptyStats, todaySeconds: 0, totalSeconds: 90, lastStudyDate: "2026-12-20" },
      },
    ];
    const once = migrateCourseStudyHistory(emptyStudyLedger(), courses, "2026-12-29");
    const twice = migrateCourseStudyHistory(once, courses, "2026-12-29");
    expect(once.days["2026-12-28"]).toEqual({
      date: "2026-12-28",
      seconds: 25,
      byCourse: { "course-a": 25 },
    });
    expect(once.days["2026-12-20"]).toBeUndefined();
    expect(twice).toEqual(once);
  });

  it("repairs malformed persisted ledgers", () => {
    expect(
      sanitizeStudyLedger({
        dailyGoalMinutes: "nope",
        days: {
          "2026-12-29": { seconds: 4, byCourse: { "course-a": 4, "": 9 } },
          someday: { seconds: 8 },
        },
        recentActivity: [{ id: "bad" }],
      }),
    ).toMatchObject({
      dailyGoalMinutes: 60,
      days: { "2026-12-29": { seconds: 4, byCourse: { "course-a": 4 } } },
      recentActivity: [],
    });
  });
});
