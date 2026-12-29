import { describe, expect, it } from "vitest";
import {
  annualHeatmap,
  annualHeatmapGrid,
  appendRecentActivity,
  heatmapIntensity,
  isValidDateKey,
  recordSavedNote,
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

  it("keeps leap-day, daylight-saving, and skipped calendar days distinct", () => {
    let leap = creditStudySeconds(emptyStudyLedger(), {
      date: "2024-02-29",
      courseRoot: "course-a",
      seconds: 6,
      today: "2024-03-01",
    });
    leap = creditStudySeconds(leap, {
      date: "2024-03-01",
      courseRoot: "course-a",
      seconds: 6,
      today: "2024-03-01",
    });
    let dst = creditStudySeconds(emptyStudyLedger(), {
      date: "2026-03-08",
      courseRoot: "course-a",
      seconds: 6,
      today: "2026-03-09",
    });
    dst = creditStudySeconds(dst, {
      date: "2026-03-09",
      courseRoot: "course-a",
      seconds: 6,
      today: "2026-03-09",
    });
    const skipped = creditStudySeconds(
      creditStudySeconds(emptyStudyLedger(), {
        date: "2026-02-28",
        courseRoot: "course-a",
        seconds: 6,
        today: "2026-03-02",
      }),
      {
        date: "2026-03-02",
        courseRoot: "course-a",
        seconds: 6,
        today: "2026-03-02",
      },
    );

    expect(learningStreak(leap, "2024-03-01")).toBe(2);
    expect(learningStreak(dst, "2026-03-09")).toBe(2);
    expect(learningStreak(skipped, "2026-03-02")).toBe(1);
    expect(learningStreak(leap, "2024-02-31")).toBe(0);
  });

  it("records a changed markdown note once across restarts and ignores invalid dates", () => {
    const first = recordSavedNote(emptyStudyLedger(), {
      courseRoot: "course-a",
      target: "Week 1/extra.md",
      contents: "same note",
      at: "2026-12-29T10:00:00.000Z",
    });
    const again = recordSavedNote(first, {
      courseRoot: "course-a",
      target: "Week 1/extra.md",
      contents: "same note",
      at: "2026-12-29T11:00:00.000Z",
    });
    const changed = recordSavedNote(again, {
      courseRoot: "course-a",
      target: "Week 1/extra.md",
      contents: "edited note",
      at: "2026-12-29T12:00:00.000Z",
    });
    expect(again.recentActivity).toHaveLength(1);
    expect(sanitizeStudyLedger(again).noteFingerprints).toEqual(again.noteFingerprints);
    expect(changed.recentActivity).toHaveLength(2);
    expect(isValidDateKey("2024-02-29")).toBe(true);
    expect(isValidDateKey("2026-02-31")).toBe(false);
    expect(
      creditStudySeconds(emptyStudyLedger(), {
        date: "2026-02-31",
        courseRoot: "course-a",
        seconds: 4,
        today: "2026-03-01",
      }).days,
    ).toEqual({});
  });

  it("fills only the missing course seconds when the ledger lags behind course stats", () => {
    const partial = creditStudySeconds(emptyStudyLedger(), {
      date: "2026-12-28",
      courseRoot: "course-a",
      seconds: 4,
      today: "2026-12-29",
    });
    const recovered = migrateCourseStudyHistory(
      partial,
      [
        {
          root: "course-a",
          stats: { ...emptyStats, todaySeconds: 10, totalSeconds: 40, lastStudyDate: "2026-12-28" },
        },
      ],
      "2026-12-29",
    );
    expect(recovered.days["2026-12-28"]?.byCourse["course-a"]).toBe(10);
    const ahead = creditStudySeconds(emptyStudyLedger(), {
      date: "2026-12-28",
      courseRoot: "course-a",
      seconds: 12,
      today: "2026-12-29",
    });
    expect(
      migrateCourseStudyHistory(
        ahead,
        [
          {
            root: "course-a",
            stats: {
              ...emptyStats,
              todaySeconds: 10,
              totalSeconds: 40,
              lastStudyDate: "2026-12-28",
            },
          },
        ],
        "2026-12-29",
      ).days["2026-12-28"]?.byCourse["course-a"],
    ).toBe(12);
    expect(
      migrateCourseStudyHistory(
        recovered,
        [
          {
            root: "course-a",
            stats: {
              ...emptyStats,
              todaySeconds: 10,
              totalSeconds: 40,
              lastStudyDate: "2026-12-28",
            },
          },
        ],
        "2026-12-29",
      ),
    ).toEqual(recovered);
  });

  it("builds a leap-year heatmap grid and marks future days without inventing activity", () => {
    const ledger = creditStudySeconds(emptyStudyLedger(), {
      date: "2024-02-29",
      courseRoot: "course-a",
      seconds: 1800,
      today: "2024-03-01",
    });
    const grid = annualHeatmapGrid(ledger, 2024, "2024-03-01");
    expect(grid).toHaveLength(366);
    expect(grid.find((day) => day.date === "2024-02-29")).toMatchObject({
      seconds: 1800,
      future: false,
    });
    expect(grid.find((day) => day.date === "2024-03-02")).toMatchObject({
      seconds: 0,
      future: true,
    });
    expect(heatmapIntensity(0)).toBe(0);
    expect(heatmapIntensity(60)).toBe(1);
    expect(heatmapIntensity(15 * 60)).toBe(2);
    expect(heatmapIntensity(30 * 60)).toBe(3);
    expect(heatmapIntensity(60 * 60)).toBe(4);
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
    expect(ledger.recentActivity.map((event) => event.id)).toEqual(["note-2", "note-1"]);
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
