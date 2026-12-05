import { Binoculars, FileText, Folder, Play, Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { AppModel } from "../../hooks/useAppModel";
import { searchStudyLibrary, type SearchKind, type StudySearchItem } from "../../lib/desktopSearch";
import { StudyDialog } from "./StudyDialog";

export function DesktopSearch({
  open,
  onOpenChange,
  model,
  onChoose,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  model: AppModel;
  onChoose: (item: StudySearchItem) => void;
}) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<SearchKind>("all");
  const result = useMemo(
    () =>
      searchStudyLibrary(query, kind, {
        courses: model.knownCourses,
        entries: model.entries,
        courseRoot: model.currentCourseRoot,
      }),
    [query, kind, model.knownCourses, model.entries, model.currentCourseRoot],
  );
  return (
    <StudyDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search"
      description="Find courses, lessons, notes and course materials."
      className="desktop-search-dialog"
    >
      <label className="desktop-search-input">
        <Search aria-hidden="true" />
        <input
          autoFocus
          aria-label="Search your study library"
          placeholder="Search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <div className="search-filters" role="group" aria-label="Search kind">
        {(
          [
            ["all", "All"],
            ["lessons", "Lessons"],
            ["notes", "Notes"],
            ["materials", "Materials"],
          ] as const
        ).map(([value, label]) => (
          <button
            type="button"
            key={value}
            aria-pressed={kind === value}
            onClick={() => setKind(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {!query.trim() ? (
        <div className="search-empty">
          <Binoculars className="search-illustration" aria-hidden="true" />
          <strong>Enter keywords to search</strong>
          <p>Your courses and local materials stay on this device.</p>
        </div>
      ) : !result.items.length ? (
        <div className="search-empty">
          <Search className="search-illustration" aria-hidden="true" />
          <strong>No results for “{query}”</strong>
          <p>Try a lesson name or a different filter.</p>
        </div>
      ) : (
        <div className="search-results" aria-label="Search results">
          {result.items.map((item) => (
            <button
              type="button"
              key={item.id}
              disabled={!item.available}
              onClick={() => {
                onChoose(item);
                onOpenChange(false);
              }}
            >
              {item.kind === "course" ? (
                <Folder aria-hidden="true" />
              ) : item.kind === "lessons" ? (
                <Play aria-hidden="true" />
              ) : (
                <FileText aria-hidden="true" />
              )}
              <span>
                <strong>{item.label}</strong>
                <small>{item.description}</small>
              </span>
            </button>
          ))}
          {result.total > result.items.length ? (
            <p className="search-limit">
              Showing the first {result.items.length} of {result.total} results. Add more keywords
              to narrow the search.
            </p>
          ) : null}
        </div>
      )}
    </StudyDialog>
  );
}
