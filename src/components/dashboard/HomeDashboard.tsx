import {
  Bookmark,
  BookOpen,
  CircleCheck,
  Clock3,
  Flame,
  FolderOpen,
  NotebookPen,
  Pencil,
  Play,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { AppModel, DashboardCourse } from "../../hooks/useAppModel";
import { localDateKey } from "../../lib/persistence";
import {
  annualHeatmapGrid,
  dailyGoalProgress,
  heatmapIntensity,
  learningStreak,
  type RecentActivityEvent,
} from "../../lib/studyAccounting";
import "./homeDashboard.scss";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HEAT_LEVELS = ["No study", "Under 15 min", "15–29 min", "30–59 min", "60+ min"];

export function HomeDashboard({
  model,
  isOpeningCourse = false,
  onOpenCourse,
  onOpenFolder,
  onOpenActivity,
}: {
  model: AppModel;
  isOpeningCourse?: boolean;
  onOpenCourse: (root: string) => void;
  onOpenFolder: () => void;
  onOpenActivity: (event: RecentActivityEvent) => void;
}) {
  const today = localDateKey(new Date());
  const currentYear = Number(today.slice(0, 4));
  const years = useMemo(() => {
    const found = new Set(
      Object.keys(model.studyLedger.days).map((date) => Number(date.slice(0, 4))),
    );
    found.add(currentYear);
    return [...found].filter((year) => Number.isFinite(year)).sort((left, right) => right - left);
  }, [currentYear, model.studyLedger.days]);
  const [year, setYear] = useState(currentYear);
  const [goalDraft, setGoalDraft] = useState(String(model.studyLedger.dailyGoalMinutes));
  const [editingGoal, setEditingGoal] = useState(false);
  const [showAllActivity, setShowAllActivity] = useState(false);
  useEffect(() => {
    setGoalDraft(String(model.studyLedger.dailyGoalMinutes));
  }, [model.studyLedger.dailyGoalMinutes]);
  const resume = mostRecentAvailableCourse(model.knownCourses);
  const unavailable = model.knownCourses.filter((course) => !course.available);
  const streak = learningStreak(model.studyLedger, today);
  const goal = dailyGoalProgress(model.studyLedger, today);
  const completedLessons = model.knownCourses.reduce(
    (sum, course) => sum + course.completedLessons,
    0,
  );
  const heatmap = annualHeatmapGrid(model.studyLedger, year, today);
  const activity = model.studyLedger.recentActivity;
  const recent = showAllActivity ? activity : activity.slice(0, 4);

  return (
    <section className="home-dashboard" aria-label="Home dashboard">
      <header className="home-dashboard-header">
        <div>
          <h1>Home</h1>
          <p>Learning activity</p>
        </div>
        <label className="home-year">
          <span>Year</span>
          <select
            aria-label="Activity year"
            value={year}
            onChange={(event) => setYear(Number(event.target.value))}
          >
            {years.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
      </header>

      <section className="home-continue" aria-label="Continue learning">
        <p className="home-continue-label">Continue learning</p>
        {resume ? (
          <>
            <div className="home-continue-cover">
              {resume.coverUrl ? (
                <img src={resume.coverUrl} alt="" />
              ) : (
                <BookOpen aria-hidden="true" />
              )}
            </div>
            <div className="home-continue-copy">
              <h2 title={resume.name}>{resume.name}</h2>
              <small title={resume.selectedLessonName ?? undefined}>
                {resume.selectedLessonName ?? "Choose a lesson"}
              </small>
              <div className="home-course-progress">
                <div className="home-progress" aria-label={`${progressPercent(resume)}% complete`}>
                  <span style={{ width: `${progressPercent(resume)}%` }} />
                </div>
                <p>
                  {resume.completedLessons} of {resume.totalLessons} lessons complete
                </p>
              </div>
            </div>
            <button
              type="button"
              className="home-primary"
              disabled={isOpeningCourse}
              aria-busy={isOpeningCourse}
              onClick={() => onOpenCourse(resume.root)}
            >
              <Play aria-hidden="true" />
              Resume Lesson
            </button>
          </>
        ) : (
          <div className="home-empty">
            <h2>{model.knownCourses.length ? "No course is ready to resume" : "No courses yet"}</h2>
            <p>
              {model.knownCourses.length
                ? "A remembered folder is missing. Open My Courses to locate it."
                : "Open a course folder to start tracking real study activity."}
            </p>
            <button
              type="button"
              className="home-primary"
              disabled={isOpeningCourse}
              onClick={onOpenFolder}
            >
              <FolderOpen aria-hidden="true" />
              Open Course Folder
            </button>
          </div>
        )}
      </section>

      {unavailable.length ? (
        <p className="home-warning" role="status">
          {unavailable.length === 1
            ? `${unavailable[0].name} could not be reached.`
            : `${unavailable.length} course folders could not be reached.`}
        </p>
      ) : null}

      <section className="home-stats" aria-label="Learning statistics">
        <div>
          <Flame aria-hidden="true" />
          <strong>
            {streak} {streak === 1 ? "day" : "days"}
          </strong>
          <span>study streak</span>
        </div>
        <div>
          <Clock3 aria-hidden="true" />
          <strong>{formatDuration(goal.studiedSeconds)}</strong>
          <span>studied today</span>
        </div>
        <div>
          <CircleCheck aria-hidden="true" />
          <strong>{completedLessons}</strong>
          <span>{completedLessons === 1 ? "lesson completed" : "lessons completed"}</span>
        </div>
      </section>

      <div className="home-insights">
        <section className="home-heatmap" aria-label="Annual study activity">
          <h2>Study activity</h2>
          <p className="home-heatmap-description">
            Each square is a day. Stronger colors show more time spent studying.
          </p>
          <div className="home-heatmap-grid" role="group" aria-label={`${year} study heatmap`}>
            {monthLabels(heatmap).map((label) => (
              <span
                className="home-heat-label"
                key={label.key}
                style={{ gridColumn: label.column + 1, gridRow: 1 }}
                aria-hidden="true"
              >
                {label.text}
              </span>
            ))}
            {WEEKDAYS.map((day, index) => (
              <span
                className="home-heat-label home-heat-weekday"
                key={day}
                style={{ gridColumn: 1, gridRow: index + 2 }}
                aria-hidden="true"
              >
                {day}
              </span>
            ))}
            {heatmap.map((day, index) => (
              <span
                key={day.date}
                role="img"
                className={`home-heat-cell home-heat-${day.future ? "future" : heatmapIntensity(day.seconds)}`}
                style={{
                  gridColumn: Math.floor((index + heatmap[0].weekday) / 7) + 2,
                  gridRow: day.weekday + 2,
                }}
                title={
                  day.future
                    ? `${day.date}: future date`
                    : `${day.date}: ${formatDuration(day.seconds)}`
                }
                aria-label={
                  day.future
                    ? `${day.date}, future date`
                    : `${day.date}, ${formatDuration(day.seconds)}`
                }
              />
            ))}
          </div>
          <ul className="home-heatmap-legend" aria-label="Daily study time legend">
            {HEAT_LEVELS.map((label, level) => (
              <li key={label}>
                <span className={`home-heat-cell home-heat-${level}`} aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>
        </section>

        <section className="home-goal" aria-label="Daily goal">
          <div className="home-section-heading">
            <h2>Daily goal</h2>
            <p>
              {formatDuration(goal.studiedSeconds)} of {goal.goalMinutes} min
            </p>
          </div>
          <div
            className="home-progress"
            aria-label={`${Math.round(goal.ratio * 100)}% of daily goal`}
          >
            {goal.ratio > 0 && <span style={{ width: `${goal.ratio * 100}%` }} />}
          </div>
          {editingGoal ? (
            <form
              className="home-goal-form"
              onSubmit={(event) => {
                event.preventDefault();
                model.setDailyGoalMinutes(Number(goalDraft));
                setEditingGoal(false);
              }}
            >
              <label>
                Goal minutes
                <input
                  aria-label="Daily goal minutes"
                  autoFocus
                  inputMode="numeric"
                  value={goalDraft}
                  onChange={(event) => setGoalDraft(event.target.value)}
                />
              </label>
              <button type="submit">Save goal</button>
              <button type="button" onClick={() => setEditingGoal(false)}>
                Cancel
              </button>
            </form>
          ) : (
            <div className="home-goal-value">
              <div>
                Goal time<strong>{goal.goalMinutes} min</strong>
              </div>
              <button
                type="button"
                onClick={() => {
                  setGoalDraft(String(goal.goalMinutes));
                  setEditingGoal(true);
                }}
              >
                <Pencil aria-hidden="true" /> Edit goal
              </button>
            </div>
          )}
        </section>
      </div>

      <section className="home-activity" aria-label="Recent activity">
        <div className="home-section-heading">
          <h2>Recent activity</h2>
          {activity.length > 4 && (
            <button
              className="home-activity-toggle"
              type="button"
              aria-expanded={showAllActivity}
              aria-controls="home-activity-list"
              onClick={() => setShowAllActivity(!showAllActivity)}
            >
              {showAllActivity ? "Show fewer" : "View all"}
            </button>
          )}
        </div>
        {recent.length ? (
          <ul
            id="home-activity-list"
            className={showAllActivity ? "home-activity-expanded" : undefined}
          >
            {recent.map((event) => {
              const course = model.knownCourses.find((item) => item.root === event.courseRoot);
              return (
                <li key={event.id}>
                  <button
                    type="button"
                    disabled={!course?.available || isOpeningCourse}
                    onClick={() => onOpenActivity(event)}
                  >
                    {activityIcon(event.type)}
                    <span>
                      <strong>{activityLabel(event)}</strong>
                      <small
                        title={
                          course
                            ? `${lessonTitle(event.target)} · ${course.name}`
                            : lessonTitle(event.target)
                        }
                      >
                        {lessonTitle(event.target)}
                        {course ? ` · ${course.name}` : ""}
                      </small>
                    </span>
                    <time dateTime={event.at}>{formatTimestamp(event.at)}</time>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="home-empty-copy">No learning events have been recorded yet.</p>
        )}
      </section>
    </section>
  );
}

function mostRecentAvailableCourse(courses: DashboardCourse[]) {
  return [...courses]
    .filter((course) => course.available)
    .sort((left, right) => right.lastOpenedAt.localeCompare(left.lastOpenedAt))[0];
}

function progressPercent(course: DashboardCourse) {
  return course.totalLessons
    ? Math.round((course.completedLessons / course.totalLessons) * 100)
    : 0;
}

function formatDuration(seconds: number) {
  if (seconds < 60) return `${seconds} sec`;
  const minutes = Math.floor(seconds / 60);
  const remain = seconds % 60;
  return remain ? `${minutes} min ${remain} sec` : `${minutes} min`;
}

function formatTimestamp(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown time";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function lessonTitle(target: string) {
  return (
    target
      .replace(/\\/g, "/")
      .split("/")
      .pop()
      ?.replace(/\.[^.]+$/, "") || target
  );
}

function activityLabel(event: RecentActivityEvent) {
  if (event.type === "lesson-completed") return "Lesson completed";
  if (event.type === "lesson-bookmarked") return "Lesson bookmarked";
  return "Note saved";
}

function activityIcon(type: RecentActivityEvent["type"]) {
  if (type === "lesson-completed") return <CircleCheck aria-hidden="true" />;
  if (type === "lesson-bookmarked") return <Bookmark aria-hidden="true" />;
  return <NotebookPen aria-hidden="true" />;
}

function monthLabels(days: Array<{ date: string; weekday: number }>) {
  const labels: Array<{ key: string; text: string; column: number }> = [];
  let previousMonth = "";
  days.forEach((day, index) => {
    const month = day.date.slice(5, 7);
    if (month !== previousMonth) {
      labels.push({
        key: day.date,
        text: MONTHS[Number(month) - 1],
        column: Math.floor((index + days[0].weekday) / 7) + 1,
      });
      previousMonth = month;
    }
  });
  return labels;
}
