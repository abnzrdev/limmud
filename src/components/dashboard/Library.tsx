import {
  Bookmark,
  BookOpen,
  CircleCheck,
  FolderOpen,
  MoreHorizontal,
  NotebookPen,
  Play,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { AppModel, DashboardCourse } from "../../hooks/useAppModel";
import "./library.scss";

export type LibrarySection = "dashboard" | "courses" | "bookmarks" | "notes";
interface LibraryProps {
  model: AppModel;
  section?: LibrarySection;
  isOpeningCourse?: boolean;
  onOpenCourse: (root: string) => void;
  onOpenFolder: () => void;
  onDictionary?: () => void;
  onSectionChange?: (section: LibrarySection) => void;
}

export function Library({
  model,
  section = "dashboard",
  isOpeningCourse = false,
  onOpenCourse,
  onOpenFolder,
  onSectionChange,
}: LibraryProps) {
  const courses = model.knownCourses;
  const resume = courses.find((course) => course.available && course.selectedEntryId);
  return (
    <section className="library-view">
      <header className="library-view-header">
        <div>
          <h1>
            {section === "courses" || section === "dashboard"
              ? "My Courses"
              : section[0].toUpperCase() + section.slice(1)}
          </h1>
          <p>
            {courses.length} {courses.length === 1 ? "course" : "courses"}
          </p>
        </div>
        <button
          type="button"
          className="quiet-action"
          disabled={isOpeningCourse}
          aria-busy={isOpeningCourse}
          onClick={onOpenFolder}
        >
          <FolderOpen aria-hidden="true" />
          {isOpeningCourse ? "Opening…" : "Open Course Folder"}
        </button>
      </header>
      {onSectionChange ? (
        <nav className="library-section-tabs" aria-label="Library views">
          {(
            [
              ["courses", "Courses"],
              ["bookmarks", "Bookmarks"],
              ["notes", "Notes"],
            ] as const
          ).map(([value, label]) => (
            <button
              type="button"
              key={value}
              aria-current={
                section === value || (value === "courses" && section === "dashboard")
                  ? "page"
                  : undefined
              }
              onClick={() => onSectionChange(value)}
            >
              {label}
            </button>
          ))}
        </nav>
      ) : null}
      <div className="library-view-content">
        {section === "bookmarks" || section === "notes" ? (
          <LibraryList
            courses={courses}
            kind={section}
            isOpeningCourse={isOpeningCourse}
            onOpenCourse={onOpenCourse}
          />
        ) : (
          <section aria-label="Course library" className="library-course-list">
            {section === "dashboard" && resume ? (
              <div className="library-resume">
                <div>
                  <small>Continue learning · {resume.name}</small>
                  <h2>{resume.selectedLessonName ?? "Resume course"}</h2>
                  <p>{progressText(resume)}</p>
                </div>
                <button
                  type="button"
                  className="library-primary"
                  disabled={isOpeningCourse}
                  aria-busy={isOpeningCourse}
                  aria-label={`Continue ${resume.selectedLessonName ?? resume.name}`}
                  onClick={() => onOpenCourse(resume.root)}
                >
                  <Play aria-hidden="true" />
                  Continue learning
                </button>
              </div>
            ) : null}
            {courses.map((course) => (
              <CourseCard
                key={course.root}
                course={course}
                model={model}
                isOpeningCourse={isOpeningCourse}
                onOpen={() => onOpenCourse(course.root)}
              />
            ))}
            {!courses.length ? (
              <div className="library-empty">
                <BookOpen className="library-empty-icon" aria-hidden="true" />
                <h2>No courses yet</h2>
                <p>Open a course folder to add it to this library.</p>
                <button
                  type="button"
                  className="library-primary"
                  disabled={isOpeningCourse}
                  onClick={onOpenFolder}
                >
                  <FolderOpen aria-hidden="true" />
                  Open Course Folder
                </button>
              </div>
            ) : null}
          </section>
        )}
      </div>
    </section>
  );
}

function CourseCard({
  course,
  model,
  isOpeningCourse,
  onOpen,
}: {
  course: DashboardCourse;
  model: AppModel;
  isOpeningCourse: boolean;
  onOpen: () => void;
}) {
  const percent = course.totalLessons
    ? Math.round((course.completedLessons / course.totalLessons) * 100)
    : 0;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const closeMenu = () => setMenuOpen(false);
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuTrigger.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);
  return (
    <article className="library-course-row">
      <button
        type="button"
        onClick={onOpen}
        disabled={!course.available || isOpeningCourse}
        aria-busy={isOpeningCourse}
        aria-label={`Open ${course.name}`}
        className="library-course-card"
      >
        <div className="library-course-cover">
          {course.coverUrl ? (
            <img src={course.coverUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <BookOpen className="size-9" />
            </div>
          )}
        </div>
        <div className="library-course-info">
          <div className="grid gap-1">
            <h2>{course.name}</h2>
            {course.available && course.selectedLessonName ? (
              <p className="library-next-lesson">
                <Play className="size-3 shrink-0" fill="currentColor" />
                <span className="truncate">Next: {course.selectedLessonName}</span>
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                {course.available ? progressText(course) : "Folder could not be reached"}
              </p>
            )}
          </div>

          <div className="library-course-meta">
            <span className="inline-flex items-center gap-1">
              <CircleCheck className="size-3 text-primary" />
              {course.completedLessons}/{course.totalLessons} lessons
            </span>
            {course.bookmarkedLessonNames.length ? (
              <span className="inline-flex items-center gap-1">
                <Bookmark className="size-3 text-primary" />
                {course.bookmarkedLessonNames.length}
              </span>
            ) : null}
            {course.noteNames.length ? (
              <span className="inline-flex items-center gap-1">
                <NotebookPen className="size-3 text-primary" />
                {course.noteNames.length}
              </span>
            ) : null}
            <span>{relativeTime(course.lastOpenedAt)}</span>
          </div>

          <div className="library-course-progress" aria-label={`${percent}% complete`}>
            <span
              className="block h-full rounded-full bg-primary"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
        <span className="library-course-percent">
          {course.available ? `${percent}%` : "Unavailable"}
        </span>
      </button>
      {menuOpen ? (
        <div className="fixed inset-0 z-30 cursor-default" aria-hidden="true" onClick={closeMenu} />
      ) : null}
      <button
        ref={menuTrigger}
        type="button"
        aria-label={`Course actions for ${course.name}`}
        aria-expanded={menuOpen}
        onClick={(event) => {
          event.stopPropagation();
          setMenuOpen((open) => !open);
        }}
        className="library-course-menu-trigger"
      >
        <MoreHorizontal className="size-4" />
      </button>
      {menuOpen ? (
        <div className="library-course-menu">
          <MenuButton
            onClick={() => {
              closeMenu();
              void model.changeCourseCover(course.root);
            }}
          >
            {course.coverPath ? "Change Cover" : "Choose Cover"}
          </MenuButton>
          {course.coverPath ? (
            <MenuButton
              onClick={() => {
                closeMenu();
                void model.clearCourseCover(course.root);
              }}
            >
              Remove Cover
            </MenuButton>
          ) : null}
          {!course.available ? (
            <MenuButton
              onClick={() => {
                closeMenu();
                void model.locateCourse(course.root);
              }}
            >
              Locate Folder
            </MenuButton>
          ) : null}
          <MenuButton
            onClick={() => {
              closeMenu();
              void model.forgetCourse(course.root);
            }}
          >
            Remove from Library
          </MenuButton>
        </div>
      ) : null}
    </article>
  );
}

function MenuButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-lg border-0 bg-transparent px-3 py-2 text-left text-sm text-popover-foreground transition-colors hover:bg-surface-strong hover:text-foreground"
    >
      {children}
    </button>
  );
}

function LibraryList({
  courses,
  kind,
  isOpeningCourse,
  onOpenCourse,
}: {
  courses: DashboardCourse[];
  kind: "bookmarks" | "notes";
  isOpeningCourse: boolean;
  onOpenCourse: (root: string) => void;
}) {
  const rows = courses.flatMap((course) =>
    (kind === "bookmarks" ? course.bookmarkedLessonNames : course.noteNames).map((name) => ({
      course,
      name,
    })),
  );
  if (!rows.length) {
    return (
      <div className="library-empty col-span-full">
        <BookOpen className="library-empty-icon" aria-hidden="true" />
        <h2 className="text-lg font-semibold">No {kind} found</h2>
        <p className="text-sm text-muted-foreground">
          Items saved in remembered courses will appear here.
        </p>
      </div>
    );
  }
  return (
    <section className="grid gap-2">
      {rows.map(({ course, name }, index) => (
        <button
          key={`${course.root}-${name}-${index}`}
          type="button"
          disabled={!course.available || isOpeningCourse}
          aria-busy={isOpeningCourse}
          onClick={() => onOpenCourse(course.root)}
          className="library-saved-row"
        >
          {kind === "bookmarks" ? (
            <Bookmark className="library-item-icon" />
          ) : (
            <NotebookPen className="library-item-icon" />
          )}
          <span className="grid min-w-0">
            <strong className="truncate text-sm">{name}</strong>
            <small className="text-xs text-muted-foreground">{course.name}</small>
          </span>
        </button>
      ))}
    </section>
  );
}

function progressText(course: DashboardCourse) {
  return course.totalLessons
    ? `${course.completedLessons} of ${course.totalLessons} lessons complete`
    : "No video lessons found";
}

function relativeTime(value: string) {
  const time = Date.parse(value);
  if (!Number.isFinite(time) || time === 0) return "Previously opened";
  const days = Math.max(0, Math.floor((Date.now() - time) / 86_400_000));
  return days === 0 ? "Opened today" : days === 1 ? "Opened yesterday" : `Opened ${days} days ago`;
}
