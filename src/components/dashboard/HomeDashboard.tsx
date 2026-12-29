import {
  Bookmark,
  BookOpen,
  CircleCheck,
  Clock3,
  Flame,
  FolderOpen,
  NotebookPen,
  Play,
  Target,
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
  const recent = model.studyLedger.recentActivity.slice(0, 5);

  return (
    <section className="home-dashboard" aria-label="Home dashboard">
      <header className="home-dashboard-header">
        <div>
          <h1>Home</h1>
          <p>Learning activity</p>
        </div>
        <label className="home-year">
          Year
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
              <small>{resume.name}</small>
              <h2>{resume.selectedLessonName ?? "Resume course"}</h2>
              <p>
                {resume.completedLessons} of {resume.totalLessons} lessons complete
              </p>
              <div className="home-progress" aria-label={`${progressPercent(resume)}% complete`}>
                <span style={{ width: `${progressPercent(resume)}%` }} />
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
          <strong>{streak}</strong>
          <span>{streak === 1 ? "day streak" : "day streak"}</span>
        </div>
        <div>
          <Clock3 aria-hidden="true" />
          <strong>{formatMinutes(goal.studiedSeconds)}</strong>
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
          <div className="home-section-heading">
            <h2>Study activity</h2>
            <p>Each cell is one local day. Darker cells mean more tracked study time.</p>
          </div>
          <div className="home-heatmap-scroll">
            <div className="home-heatmap-months" aria-hidden="true">
              {monthLabels(heatmap).map((label) => (
                <span key={label.key} style={{ gridColumn: label.column }}>
                  {label.text}
                </span>
              ))}
            </div>
            <div className="home-heatmap-grid" role="grid" aria-label={`${year} study heatmap`}>
              {heatmap.map((day, index) => (
                <button
                  type="button"
                  key={day.date}
                  role="gridcell"
                  className={`home-heat-cell home-heat-${day.future ? "future" : heatmapIntensity(day.seconds)}`}
                  style={{
                    gridColumn: Math.floor((index + heatmap[0].weekday) / 7) + 1,
                    gridRow: day.weekday + 1,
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
                  disabled={day.future}
                />
              ))}
            </div>
          </div>
          <p className="home-heatmap-legend">
            Less than 15 min, 15 min, 30 min, and 60 min or more.
          </p>
        </section>

        <div className="home-insights-side">
          <section className="home-goal" aria-label="Daily goal">
            <div className="home-section-heading">
              <h2>
                <Target aria-hidden="true" />
                Daily goal
              </h2>
              <p>
                {formatMinutes(goal.studiedSeconds)} of {goal.goalMinutes} min
              </p>
            </div>
            <div
              className="home-progress"
              aria-label={`${Math.round(goal.ratio * 100)}% of daily goal`}
            >
              <span style={{ width: `${Math.round(goal.ratio * 100)}%` }} />
            </div>
            <form
              className="home-goal-form"
              onSubmit={(event) => {
                event.preventDefault();
                model.setDailyGoalMinutes(Number(goalDraft));
              }}
            >
              <label>
                Goal minutes
                <input
                  aria-label="Daily goal minutes"
                  inputMode="numeric"
                  value={goalDraft}
                  onChange={(event) => setGoalDraft(event.target.value)}
                />
              </label>
              <button type="submit">Save goal</button>
            </form>
          </section>

          <section className="home-activity" aria-label="Recent activity">
            <div className="home-section-heading">
              <h2>Recent activity</h2>
            </div>
            {recent.length ? (
              <ul>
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
                          <small>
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
        </div>
      </div>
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

function formatMinutes(seconds: number) {
  return `${Math.floor(seconds / 60)} min`;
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
  return date.toLocaleString();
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
