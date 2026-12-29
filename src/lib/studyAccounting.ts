import type { StudyStats } from "./persistence";

export const DEFAULT_DAILY_GOAL_MINUTES = 60;
export const MAX_RECENT_ACTIVITY = 40;
export const STUDY_LEDGER_VERSION = 1;

export type RecentActivityType = "lesson-completed" | "note-saved" | "lesson-bookmarked";

export interface DailyStudyRecord {
  date: string;
  seconds: number;
  byCourse: Record<string, number>;
}

export interface RecentActivityEvent {
  id: string;
  type: RecentActivityType;
  courseRoot: string;
  target: string;
  at: string;
}

export interface StudyLedger {
  version: number;
  dailyGoalMinutes: number;
  days: Record<string, DailyStudyRecord>;
  recentActivity: RecentActivityEvent[];
  migratedCourseDays: string[];
}

export interface CourseStudySnapshot {
  root: string;
  stats: StudyStats;
}

export function emptyStudyLedger(): StudyLedger {
  return {
    version: STUDY_LEDGER_VERSION,
    dailyGoalMinutes: DEFAULT_DAILY_GOAL_MINUTES,
    days: {},
    recentActivity: [],
    migratedCourseDays: [],
  };
}

export function sanitizeDailyGoalMinutes(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_DAILY_GOAL_MINUTES;
  }
  const minutes = Math.floor(value);
  if (minutes < 1 || minutes > 24 * 60) {
    return DEFAULT_DAILY_GOAL_MINUTES;
  }
  return minutes;
}

export function sanitizeStudyLedger(value: unknown): StudyLedger {
  const source =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const days: Record<string, DailyStudyRecord> = {};
  if (source.days && typeof source.days === "object" && !Array.isArray(source.days)) {
    for (const [date, record] of Object.entries(source.days as Record<string, unknown>)) {
      const sanitized = sanitizeDay(date, record);
      if (sanitized) days[date] = sanitized;
    }
  }

  return {
    version: STUDY_LEDGER_VERSION,
    dailyGoalMinutes: sanitizeDailyGoalMinutes(source.dailyGoalMinutes),
    days,
    recentActivity: sanitizeRecentActivity(source.recentActivity),
    migratedCourseDays: stringList(source.migratedCourseDays),
  };
}

export function creditStudySeconds(
  ledger: StudyLedger,
  input: { date: string; courseRoot: string; seconds: number; today?: string },
): StudyLedger {
  const today = input.today ?? localDateKey(new Date());
  const added = Math.max(0, Math.floor(input.seconds));
  if (added < 1 || !input.courseRoot || !isDateKey(input.date) || input.date > today) {
    return ledger;
  }

  const current = ledger.days[input.date] ?? { date: input.date, seconds: 0, byCourse: {} };
  const previousCourse = current.byCourse[input.courseRoot] ?? 0;
  return {
    ...ledger,
    days: {
      ...ledger.days,
      [input.date]: {
        date: input.date,
        seconds: current.seconds + added,
        byCourse: {
          ...current.byCourse,
          [input.courseRoot]: previousCourse + added,
        },
      },
    },
  };
}

export function setDailyGoalMinutes(ledger: StudyLedger, minutes: unknown): StudyLedger {
  return { ...ledger, dailyGoalMinutes: sanitizeDailyGoalMinutes(minutes) };
}

export function learningStreak(ledger: StudyLedger, today = localDateKey(new Date())): number {
  if (!isDateKey(today)) return 0;
  let cursor = qualifyingSeconds(ledger, today) > 0 ? today : previousDateKey(today);
  if (!cursor || qualifyingSeconds(ledger, cursor) < 1) return 0;

  let streak = 0;
  while (cursor && qualifyingSeconds(ledger, cursor) > 0) {
    streak += 1;
    cursor = previousDateKey(cursor);
  }
  return streak;
}

export function dailyGoalProgress(
  ledger: StudyLedger,
  today = localDateKey(new Date()),
): { goalMinutes: number; studiedSeconds: number; ratio: number } {
  const studiedSeconds = qualifyingSeconds(ledger, today);
  const goalSeconds = ledger.dailyGoalMinutes * 60;
  return {
    goalMinutes: ledger.dailyGoalMinutes,
    studiedSeconds,
    ratio: goalSeconds > 0 ? Math.min(1, studiedSeconds / goalSeconds) : 0,
  };
}

export function annualHeatmap(
  ledger: StudyLedger,
  year: number,
  today = localDateKey(new Date()),
): Array<{ date: string; seconds: number }> {
  return Object.values(ledger.days)
    .filter((day) => day.date.startsWith(`${year}-`) && day.date <= today && day.seconds > 0)
    .sort((left, right) => left.date.localeCompare(right.date))
    .map((day) => ({ date: day.date, seconds: day.seconds }));
}

export function appendRecentActivity(ledger: StudyLedger, event: RecentActivityEvent): StudyLedger {
  if (!event.id || !event.courseRoot || !event.target || !event.at) return ledger;
  if (ledger.recentActivity.some((item) => item.id === event.id)) return ledger;
  const latest = ledger.recentActivity[0];
  if (
    event.type === "note-saved" &&
    latest?.type === "note-saved" &&
    latest.courseRoot === event.courseRoot &&
    latest.target === event.target
  ) {
    return {
      ...ledger,
      recentActivity: [event, ...ledger.recentActivity.slice(1)].slice(0, MAX_RECENT_ACTIVITY),
    };
  }
  return {
    ...ledger,
    recentActivity: [event, ...ledger.recentActivity].slice(0, MAX_RECENT_ACTIVITY),
  };
}

export function migrateCourseStudyHistory(
  ledger: StudyLedger,
  courses: CourseStudySnapshot[],
  today = localDateKey(new Date()),
): StudyLedger {
  let next = ledger;
  for (const course of courses) {
    const date = course.stats.lastStudyDate;
    const seconds = Math.max(0, Math.floor(course.stats.todaySeconds));
    if (!course.root || !date || !isDateKey(date) || date > today || seconds < 1) continue;
    const marker = `${course.root}|${date}`;
    if (next.migratedCourseDays.includes(marker)) continue;
    const existing = next.days[date]?.byCourse[course.root] ?? 0;
    if (existing < seconds) {
      next = creditStudySeconds(next, {
        date,
        courseRoot: course.root,
        seconds: seconds - existing,
        today,
      });
    }
    next = {
      ...next,
      migratedCourseDays: [...next.migratedCourseDays, marker],
    };
  }
  return next;
}

export function totalStudySeconds(ledger: StudyLedger, today = localDateKey(new Date())): number {
  return Object.values(ledger.days)
    .filter((day) => day.date <= today)
    .reduce((sum, day) => sum + day.seconds, 0);
}

function qualifyingSeconds(ledger: StudyLedger, date: string): number {
  return ledger.days[date]?.seconds ?? 0;
}

function sanitizeDay(date: string, value: unknown): DailyStudyRecord | null {
  if (!isDateKey(date) || !value || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const byCourse: Record<string, number> = {};
  if (source.byCourse && typeof source.byCourse === "object" && !Array.isArray(source.byCourse)) {
    for (const [root, seconds] of Object.entries(source.byCourse as Record<string, unknown>)) {
      if (!root) continue;
      const amount = nonNegativeInteger(seconds);
      if (amount > 0) byCourse[root] = amount;
    }
  }
  const courseTotal = Object.values(byCourse).reduce((sum, seconds) => sum + seconds, 0);
  const seconds = Math.max(courseTotal, nonNegativeInteger(source.seconds));
  if (seconds < 1 && courseTotal < 1) return null;
  return { date, seconds: courseTotal || seconds, byCourse };
}

function sanitizeRecentActivity(value: unknown): RecentActivityEvent[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const events: RecentActivityEvent[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const source = item as Record<string, unknown>;
    if (
      typeof source.id !== "string" ||
      !source.id ||
      seen.has(source.id) ||
      (source.type !== "lesson-completed" &&
        source.type !== "note-saved" &&
        source.type !== "lesson-bookmarked") ||
      typeof source.courseRoot !== "string" ||
      !source.courseRoot ||
      typeof source.target !== "string" ||
      !source.target ||
      typeof source.at !== "string" ||
      Number.isNaN(Date.parse(source.at))
    ) {
      continue;
    }
    seen.add(source.id);
    events.push({
      id: source.id,
      type: source.type,
      courseRoot: source.courseRoot,
      target: source.target,
      at: source.at,
    });
    if (events.length >= MAX_RECENT_ACTIVITY) break;
  }
  return events;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? [
        ...new Set(
          value.filter((item): item is string => typeof item === "string" && item.length > 0),
        ),
      ]
    : [];
}

function nonNegativeInteger(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isDateKey(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function previousDateKey(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}
