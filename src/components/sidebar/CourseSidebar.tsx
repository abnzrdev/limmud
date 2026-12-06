import { FolderOpen, PanelLeftClose, PanelLeftOpen, RefreshCw, ListChecks } from "lucide-react";
import { useEffect, useState } from "react";
import type { CourseEntry } from "../../types/course";
import { collectVideoEntries, courseEntryDisplayName } from "../../lib/courseTree";
import { StatusMessage } from "../common/StatusMessage";
import { FileTree } from "./FileTree";

interface CourseSidebarProps {
  lessonTags?: Record<string, string[]>;
  entries: CourseEntry[];
  onOpenCourse: () => void;
  onRefreshCourse?: () => void;
  isRefreshing?: boolean;
  onSelectEntry: (entry: CourseEntry) => void;
  selectedEntry: CourseEntry | null;
  status: string;
  completedLessonPaths?: string[];
  bookmarkedLessonPaths?: string[];
  progressPercent?: number;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  onSetLessonsDone?: (paths: string[], done: boolean) => void;
}

export function CourseSidebar({
  lessonTags,
  entries,
  onOpenCourse,
  onRefreshCourse,
  isRefreshing = false,
  onSelectEntry,
  selectedEntry,
  status,
  completedLessonPaths = [],
  bookmarkedLessonPaths = [],
  progressPercent = 0,
  collapsed = false,
  onToggleCollapsed,
  onSetLessonsDone,
}: CourseSidebarProps) {
  const [selecting, setSelecting] = useState(false);
  const [selection, setSelection] = useState<string[]>([]);
  const videos = collectVideoEntries(entries);
  useEffect(() => {
    setSelection([]);
  }, [entries]);
  return (
    <aside className={`pane panel course-pane${collapsed ? " pane-collapsed" : ""}`}>
      <div className="pane-header">
        {collapsed ? null : (
          <div>
            <p className="pane-label">Course</p>
            <h2 className="pane-title">Course Outline</h2>
          </div>
        )}
        {!collapsed && onSetLessonsDone ? (
          <button
            type="button"
            className="quiet-icon"
            aria-label="Select lessons"
            title="Select lessons"
            aria-pressed={selecting}
            onClick={() => {
              setSelecting((value) => !value);
              setSelection([]);
            }}
          >
            <ListChecks aria-hidden="true" />
          </button>
        ) : null}
        {onToggleCollapsed ? (
          <button
            className="pane-collapse-button"
            type="button"
            aria-label={collapsed ? "Expand course sidebar" : "Collapse course sidebar"}
            title={collapsed ? "Expand course" : "Collapse course"}
            onClick={onToggleCollapsed}
          >
            {collapsed ? (
              <PanelLeftOpen aria-hidden="true" />
            ) : (
              <PanelLeftClose aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>
      {collapsed ? (
        <button
          className="open-course-button open-course-button-rail"
          type="button"
          title="Open course folder"
          aria-label="Open course folder"
          onClick={onOpenCourse}
        >
          <FolderOpen aria-hidden="true" />
        </button>
      ) : (
        <>
          <div className="course-folder-actions">
            <button
              className="open-course-button"
              type="button"
              aria-label="Open Course Folder"
              title="Open course folder"
              onClick={onOpenCourse}
            >
              <FolderOpen aria-hidden="true" />
              Open folder
            </button>
            {onRefreshCourse ? (
              <button
                className="button-secondary course-refresh-button"
                type="button"
                aria-label="Refresh Course"
                title="Refresh Course"
                disabled={isRefreshing}
                onClick={onRefreshCourse}
              >
                <RefreshCw
                  aria-hidden="true"
                  className={isRefreshing ? "is-spinning" : undefined}
                />
              </button>
            ) : null}
          </div>
          {selecting ? (
            <div className="lesson-batch-actions" aria-label="Batch lesson actions">
              <div>
                <strong>{selection.length} selected</strong>
                <button
                  type="button"
                  onClick={() => setSelection(videos.map((entry) => entry.relativePath))}
                >
                  Select all
                </button>
              </div>
              <div>
                <button
                  type="button"
                  disabled={!selection.length}
                  onClick={() => onSetLessonsDone?.(selection, true)}
                >
                  Mark selected done
                </button>
                <button
                  type="button"
                  disabled={!selection.length}
                  onClick={() => onSetLessonsDone?.(selection, false)}
                >
                  Mark selected not done
                </button>
              </div>
              <button type="button" onClick={() => setSelection([])}>
                Clear selection
              </button>
            </div>
          ) : null}
          <FileTree
            onSetLessonsDone={onSetLessonsDone}
            onGroupSelectionChange={(paths, selected) =>
              setSelection((current) =>
                selected
                  ? [...new Set([...current, ...paths])]
                  : current.filter((path) => !paths.includes(path)),
              )
            }
            lessonTags={lessonTags}
            entries={entries}
            onSelect={onSelectEntry}
            selectedId={selectedEntry?.id}
            completedLessonPaths={completedLessonPaths}
            bookmarkedLessonPaths={bookmarkedLessonPaths}
            selection={selecting ? selection : undefined}
            onSelectionChange={(path, checked) =>
              setSelection((current) =>
                checked
                  ? [...new Set([...current, path])]
                  : current.filter((item) => item !== path),
              )
            }
            onSetLessonDone={
              onSetLessonsDone ? (path, done) => onSetLessonsDone([path], done) : undefined
            }
          />
          <StatusMessage>{status}</StatusMessage>
          <div className="course-progress" title={`${progressPercent}% complete`}>
            <div className="course-progress-bar" style={{ width: `${progressPercent}%` }} />
          </div>
          <div className="status-row" title={selectedEntry?.relativePath}>
            <span className="status-dot" />
            <span className="status-text">
              {selectedEntry ? `Now: ${courseEntryDisplayName(selectedEntry)}` : "Offline mode"}
            </span>
          </div>
        </>
      )}
    </aside>
  );
}
