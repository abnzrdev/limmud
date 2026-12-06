import type { CourseEntry } from "../../types/course";
import {
  collectVideoEntries,
  courseEntryDisplayName,
  visibleCourseEntries,
} from "../../lib/courseTree";
import { Bookmark, CheckCircle2 } from "lucide-react";
import { TagBadges } from "../common/LessonTags";

interface FileTreeProps {
  onGroupSelectionChange?: (paths: string[], selected: boolean) => void;
  onSetLessonsDone?: (paths: string[], done: boolean) => void;
  lessonTags?: Record<string, string[]>;
  entries: CourseEntry[];
  onSelect: (entry: CourseEntry) => void;
  selectedId?: string;
  completedLessonPaths?: string[];
  bookmarkedLessonPaths?: string[];
  selection?: string[];
  onSelectionChange?: (path: string, selected: boolean) => void;
  onSetLessonDone?: (path: string, done: boolean) => void;
}

export function FileTree({
  onGroupSelectionChange,
  onSetLessonsDone,
  lessonTags = {},
  entries,
  onSelect,
  selectedId,
  completedLessonPaths = [],
  bookmarkedLessonPaths = [],
  selection,
  onSelectionChange,
  onSetLessonDone,
}: FileTreeProps) {
  const visibleEntries = visibleCourseEntries(entries);

  return (
    <ul className="sidebar-list">
      {visibleEntries.map((entry) => {
        const paths =
          entry.kind === "directory"
            ? collectVideoEntries(entry.children ?? []).map((video) => video.relativePath)
            : [];
        const chosen = selection ?? completedLessonPaths;
        const checkedCount = paths.filter((path) => chosen.includes(path)).length;
        const all = paths.length > 0 && checkedCount === paths.length;
        const mixed = checkedCount > 0 && !all;
        return (
          <li key={entry.id}>
            <div className="tree-row">
              <button
                className={`tree-entry tree-entry-${entry.kind === "directory" ? "folder" : "video"}${entry.id === selectedId ? " tree-entry-selected" : ""}`}
                type="button"
                onClick={() => onSelect(entry)}
                title={entry.relativePath || entry.name}
              >
                <span className="tree-entry-label">{courseEntryDisplayName(entry)}</span>
                {entry.kind === "video" &&
                completedLessonPaths.includes(entry.relativePath) &&
                (!onSetLessonDone || selection) ? (
                  <CheckCircle2 className="tree-entry-icon" aria-label="Done" />
                ) : null}
                {entry.kind === "video" && bookmarkedLessonPaths.includes(entry.relativePath) ? (
                  <Bookmark className="tree-entry-icon" aria-label="Bookmarked" />
                ) : null}
              </button>
              {paths.length > 0 && (selection ? onGroupSelectionChange : onSetLessonsDone) ? (
                <input
                  type="checkbox"
                  className="lesson-check"
                  aria-label={
                    selection
                      ? `Select folder ${courseEntryDisplayName(entry)}`
                      : `Mark folder ${courseEntryDisplayName(entry)} done`
                  }
                  checked={all}
                  aria-checked={mixed ? "mixed" : all}
                  ref={(node) => {
                    if (node) node.indeterminate = mixed;
                  }}
                  onChange={(event) =>
                    selection
                      ? onGroupSelectionChange?.(paths, event.target.checked)
                      : onSetLessonsDone?.(paths, event.target.checked)
                  }
                />
              ) : null}
              {entry.kind === "video" && lessonTags[entry.relativePath]?.length ? (
                <TagBadges tags={lessonTags[entry.relativePath]} />
              ) : null}
              {entry.kind === "video" && (selection || onSetLessonDone) ? (
                <input
                  type="checkbox"
                  className="lesson-check"
                  aria-label={
                    selection
                      ? `Select ${courseEntryDisplayName(entry)}`
                      : `Mark ${courseEntryDisplayName(entry)} done`
                  }
                  checked={
                    selection
                      ? selection.includes(entry.relativePath)
                      : completedLessonPaths.includes(entry.relativePath)
                  }
                  onChange={(event) =>
                    selection
                      ? onSelectionChange?.(entry.relativePath, event.target.checked)
                      : onSetLessonDone?.(entry.relativePath, event.target.checked)
                  }
                />
              ) : null}
            </div>
            {entry.children?.length ? (
              <div className="tree-children">
                <FileTree
                  onGroupSelectionChange={onGroupSelectionChange}
                  onSetLessonsDone={onSetLessonsDone}
                  lessonTags={lessonTags}
                  entries={entry.children}
                  onSelect={onSelect}
                  selectedId={selectedId}
                  completedLessonPaths={completedLessonPaths}
                  bookmarkedLessonPaths={bookmarkedLessonPaths}
                  selection={selection}
                  onSelectionChange={onSelectionChange}
                  onSetLessonDone={onSetLessonDone}
                />
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
