import {
  BookOpen,
  Download,
  Ellipsis,
  Focus,
  Folder,
  Github,
  Home,
  MessageCircle,
  Keyboard,
  PlaySquare,
  Search,
} from "lucide-react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect, useRef, useState } from "react";
import type { AppModel } from "../../hooks/useAppModel";
import { isTauriRuntime } from "../../lib/tauri";
import { AppearanceControl } from "../common/AppearanceControl";
import "./DesktopChrome.scss";
import "./DesktopPanels.scss";

export type DesktopDestination = "dashboard" | "courses" | "bookmarks" | "notes" | "workspace";
const destinations = [
  { id: "dashboard", label: "Home", icon: Home },
  { id: "courses", label: "My Courses", icon: Folder },
  { id: "workspace", label: "Study workspace", icon: PlaySquare },
] as const;

export function DesktopChrome({
  model,
  destination,
  onNavigate,
  onSearch,
  onDictionary,
  onAssistant,
  onCommands,
  onZen,
  zen,
}: {
  model: AppModel;
  destination: DesktopDestination;
  onNavigate: (destination: DesktopDestination) => void;
  onSearch: () => void;
  onDictionary: () => void;
  onAssistant: () => void;
  onCommands: () => void;
  onZen: () => void;
  zen: boolean;
}) {
  const [error, setError] = useState("");
  const moreMenu = useRef<HTMLDetailsElement>(null);
  const sourceUrl = "https://github.com/abnzrdev/limmud";
  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (moreMenu.current && !moreMenu.current.contains(event.target as Node))
        moreMenu.current.open = false;
    };
    window.addEventListener("pointerdown", closeOutside);
    return () => window.removeEventListener("pointerdown", closeOutside);
  }, []);
  const exportProgress = () => {
    const contents = JSON.stringify(
      {
        format: "study-progress-v1",
        exportedAt: new Date().toISOString(),
        course: model.currentCourseRoot,
        completedLessons: model.completedLessons,
        bookmarkedLessons: model.bookmarkedLessons,
        videoProgress: { lesson: model.selectedEntry?.relativePath, seconds: model.resumeTime },
        studyStats: model.studyStats,
      },
      null,
      2,
    );
    const url = URL.createObjectURL(new Blob([contents], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "study-progress.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <aside className="navigation-rail" aria-label="Application navigation">
      <nav aria-label="Main">
        {destinations.map(({ id, label, icon: Icon }) => (
          <button
            type="button"
            key={id}
            className="rail-button"
            title={label}
            aria-label={label}
            aria-current={destination === id ? "page" : undefined}
            disabled={id === "workspace" && !model.currentCourseRoot}
            onClick={() => onNavigate(id)}
          >
            <Icon aria-hidden="true" />
          </button>
        ))}
        <span className="rail-divider" />
        <button
          type="button"
          className="rail-button"
          aria-label="Search"
          title="Search · Ctrl+K"
          onClick={onSearch}
        >
          <Search aria-hidden="true" />
        </button>
        <button
          type="button"
          className="rail-button"
          aria-label="Dictionary"
          title="Dictionary · Ctrl+Shift+D"
          onClick={onDictionary}
        >
          <BookOpen aria-hidden="true" />
        </button>
        <button
          type="button"
          className="rail-button"
          aria-label="AI chat"
          title="AI chat"
          onClick={onAssistant}
        >
          <MessageCircle aria-hidden="true" />
        </button>
        <button
          type="button"
          className="rail-button"
          aria-label="Commands"
          title="Commands · Ctrl+Shift+P"
          onClick={onCommands}
        >
          <Keyboard aria-hidden="true" />
        </button>
      </nav>
      <div className="rail-bottom">
        <AppearanceControl theme={model.theme} onToggleTheme={model.toggleTheme} />
        <button
          type="button"
          className="rail-button"
          aria-label="Zen Mode"
          title="Zen mode"
          aria-pressed={zen}
          disabled={!model.currentCourseRoot}
          onClick={onZen}
        >
          <Focus aria-hidden="true" />
        </button>
        <details
          className="rail-more"
          ref={moreMenu}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.currentTarget.open = false;
              event.currentTarget.querySelector("summary")?.focus();
            }
          }}
        >
          <summary aria-label="More" title="More">
            <Ellipsis aria-hidden="true" />
          </summary>
          <div className="rail-more-menu">
            <a
              href={sourceUrl}
              target="_blank"
              rel="noreferrer"
              onClick={(event) => {
                if (moreMenu.current) moreMenu.current.open = false;
                if (!isTauriRuntime()) return;
                event.preventDefault();
                void openUrl(sourceUrl).catch((reason) => setError(String(reason)));
              }}
            >
              <Github aria-hidden="true" />
              Source code
            </a>
            <button
              type="button"
              onClick={() => {
                if (moreMenu.current) moreMenu.current.open = false;
                exportProgress();
              }}
              disabled={!model.currentCourseRoot}
            >
              <Download aria-hidden="true" />
              Export study progress
            </button>
            {error ? <p role="alert">Could not open the source link: {error}</p> : null}
          </div>
        </details>
      </div>
    </aside>
  );
}
