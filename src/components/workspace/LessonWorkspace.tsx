import {
  Bookmark,
  CheckCircle2,
  Focus,
  Minimize2,
  NotebookPen,
  PanelLeftOpen,
  SquareTerminal,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Group, Panel, Separator, usePanelRef } from "react-resizable-panels";
import { relatedLessonMaterials } from "../../lib/courseTree";
import type { SaveNoteError } from "../../lib/tauri";
import type { CourseEntry } from "../../types/course";
import { NotesTabs } from "./NotesTabs";
import { VideoPlayer } from "./VideoPlayer";
import { LessonTagEditor, TagBadges } from "../common/LessonTags";
import { PersistentDock } from "../layout/PersistentDock";

interface LessonWorkspaceProps {
  notesTarget?: HTMLElement | null;
  terminalTarget?: HTMLElement | null;
  notesOnRight?: boolean;
  terminalOnRight?: boolean;
  rightTool?: string | null;
  onMovePanel?: (panel: "notes" | "terminal", position: "right" | "bottom") => void;
  tags?: string[];
  onSaveTags?: (tags: string[]) => void;
  onShowCourseOutline?: () => void;
  dockRequest?: { panel: "notes" | "terminal"; sequence: number; open?: boolean };
  currentCourseRoot: string | null;
  selectedEntry: CourseEntry | null;
  selectedSubtitle: CourseEntry | null;
  lessonEntries: CourseEntry[];
  resumeTime: number;
  shouldAutoPlaySelectedEntry: boolean;
  noteBody: string;
  noteSaveStatus: "saved" | "unsaved" | "saving" | "failed";
  noteSaveError?: SaveNoteError | null;
  recoveredUnsavedDraft?: boolean;
  onNoteChange: (value: string) => void;
  onSaveNote: (contents?: string) => void;
  onLoadTextFile?: (relativePath: string) => Promise<string>;
  onSaveTextFile?: (relativePath: string, contents: string) => Promise<void>;
  onLookupSelection?: (text: string) => void;
  onRefreshCourse?: () => void;
  isRefreshingCourse?: boolean;
  onOpenLessonFolder?: () => void;
  onVideoProgress: (seconds: number) => void;
  onVideoEnded: (seconds: number) => void;
  onWatchedSeconds?: (seconds: number, courseRoot: string | null) => void;
  onPlaybackFlush?: () => void;
  onVideoStudyActivityChange?: (active: boolean) => void;
  isLessonDone: boolean;
  isLessonBookmarked: boolean;
  onToggleLessonDone: () => void;
  onToggleLessonBookmark: () => void;
  isFocusMode?: boolean;
  onToggleFocus?: () => void;
  terminal?: ReactNode;
  requestedNote?: CourseEntry | null;
  dockSplit?: number;
  onDockResize?: (value: number) => void;
  onTerminalVisibilityChange?: (visible: boolean) => void;
  onNotesVisibilityChange?: (visible: boolean) => void;
}

export function LessonWorkspace({
  notesTarget = null,
  terminalTarget = null,
  notesOnRight = false,
  terminalOnRight = false,
  rightTool,
  onMovePanel,
  tags = [],
  onSaveTags,
  onShowCourseOutline,
  dockRequest,
  currentCourseRoot,
  selectedEntry,
  selectedSubtitle,
  lessonEntries,
  resumeTime,
  shouldAutoPlaySelectedEntry,
  noteBody,
  noteSaveStatus,
  noteSaveError = null,
  recoveredUnsavedDraft = false,
  onNoteChange,
  onSaveNote,
  onLoadTextFile,
  onSaveTextFile,
  onLookupSelection,
  onRefreshCourse = () => {},
  isRefreshingCourse = false,
  onOpenLessonFolder = () => {},
  onVideoProgress,
  onVideoEnded,
  onWatchedSeconds,
  onPlaybackFlush,
  onVideoStudyActivityChange,
  isLessonDone,
  isLessonBookmarked,
  onToggleLessonDone,
  onToggleLessonBookmark,
  isFocusMode = false,
  onToggleFocus,
  terminal,
  requestedNote,
  dockSplit = 60,
  onDockResize,
  onTerminalVisibilityChange,
  onNotesVisibilityChange,
}: LessonWorkspaceProps) {
  const noteEntries = useMemo(() => {
    const related =
      selectedEntry?.kind === "video"
        ? relatedLessonMaterials(selectedEntry.relativePath, lessonEntries)
        : [];
    return requestedNote &&
      !related.some((entry) => entry.relativePath === requestedNote.relativePath)
      ? [...related, requestedNote]
      : related;
  }, [selectedEntry, lessonEntries, requestedNote]);
  const hasNotes = Boolean(
    noteBody.trim() || noteEntries.length || recoveredUnsavedDraft || noteSaveStatus !== "saved",
  );
  const [dock, setDock] = useState<"notes" | "terminal" | null>(hasNotes ? "notes" : null);
  const [focusDock, setFocusDock] = useState<"notes" | null>(null);
  const dockPanel = usePanelRef();
  const previousLesson = useRef(selectedEntry?.id);
  const dismissed = useRef(false);
  const requestedDock = isFocusMode ? focusDock : dock;
  const shownDock =
    (requestedDock === "notes" && notesOnRight) || (requestedDock === "terminal" && terminalOnRight)
      ? null
      : requestedDock;
  const handledDockRequest = useRef(0);
  useEffect(() => {
    onNotesVisibilityChange?.(shownDock === "notes" || (notesOnRight && rightTool === "notes"));
  }, [shownDock, notesOnRight, rightTool, onNotesVisibilityChange]);
  useEffect(() => {
    setFocusDock(null);
  }, [isFocusMode]);
  useEffect(() => {
    if (!dockRequest || handledDockRequest.current === dockRequest.sequence) return;
    handledDockRequest.current = dockRequest.sequence;
    dismissed.current = false;
    if (isFocusMode && dockRequest.panel === "notes")
      setFocusDock((current) => (current ? null : "notes"));
    else
      setDock((current) =>
        dockRequest.open
          ? dockRequest.panel
          : current === dockRequest.panel
            ? null
            : dockRequest.panel,
      );
  }, [dockRequest, isFocusMode]);
  useEffect(() => {
    if (previousLesson.current !== selectedEntry?.id) {
      previousLesson.current = selectedEntry?.id;
      dismissed.current = false;
      setDock((current) => (current === "terminal" ? "terminal" : hasNotes ? "notes" : null));
    } else if (hasNotes && !dismissed.current) setDock((current) => current ?? "notes");
  }, [selectedEntry?.id, hasNotes]);
  useEffect(() => {
    if (requestedNote) setDock("notes");
  }, [requestedNote]);
  useEffect(() => {
    if (shownDock) dockPanel.current?.expand();
    else dockPanel.current?.collapse();
  }, [shownDock, dockPanel]);
  useEffect(() => {
    onTerminalVisibilityChange?.(
      shownDock === "terminal" || (terminalOnRight && rightTool === "terminal"),
    );
  }, [shownDock, terminalOnRight, rightTool, onTerminalVisibilityChange]);
  const emptyMessage =
    selectedEntry?.kind === "directory"
      ? "No videos in this folder"
      : currentCourseRoot
        ? "No supported videos found"
        : "Select a lesson";
  const breadcrumb = selectedEntry
    ? workspaceSectionLabel(selectedEntry)
    : "Open a course to begin";

  return (
    <main className={`pane panel workspace-pane${isFocusMode ? " workspace-pane-focus" : ""}`}>
      <div className="pane-header">
        <div className="lesson-heading">
          {onShowCourseOutline && !isFocusMode ? (
            <button
              type="button"
              className="quiet-icon"
              aria-label="Show course outline"
              title="Show course outline · Alt+O"
              onClick={onShowCourseOutline}
            >
              <PanelLeftOpen aria-hidden="true" />
            </button>
          ) : null}
          <div>
            <h2 className="pane-title" title={selectedEntry?.relativePath}>
              {selectedEntry ? selectedEntry.name : "No course loaded"}
            </h2>
            <div className="workspace-breadcrumb" title={selectedEntry?.relativePath}>
              {breadcrumb}
            </div>
          </div>
        </div>
        {selectedEntry?.kind === "video" ? (
          <div className="workspace-actions">
            {!isFocusMode && onSaveTags ? (
              <>
                <TagBadges tags={tags} />
                <LessonTagEditor
                  key={`${currentCourseRoot}/${selectedEntry.id}`}
                  tags={tags}
                  onSave={onSaveTags}
                />
              </>
            ) : null}
            {!isFocusMode && (
              <button
                className="button-secondary"
                type="button"
                title={isLessonDone ? "Mark lesson not done" : "Mark lesson done"}
                aria-label={isLessonDone ? "Done" : "Mark Done"}
                onClick={onToggleLessonDone}
              >
                <CheckCircle2 aria-hidden="true" />
              </button>
            )}
            {onToggleFocus ? (
              <button
                type="button"
                className={isFocusMode ? "quiet-action zen-exit" : "quiet-icon"}
                aria-label={isFocusMode ? "Exit Zen" : "Focus on this lesson"}
                title={isFocusMode ? "Exit Zen" : "Zen mode"}
                onClick={onToggleFocus}
              >
                {isFocusMode ? (
                  <>
                    <Minimize2 aria-hidden="true" />
                    Exit Zen<kbd>Esc</kbd>
                  </>
                ) : (
                  <Focus aria-hidden="true" />
                )}
              </button>
            ) : null}
            {!isFocusMode && (
              <button
                className="button-secondary"
                type="button"
                title={isLessonBookmarked ? "Remove bookmark" : "Bookmark lesson"}
                aria-label={isLessonBookmarked ? "Bookmarked" : "Bookmark"}
                onClick={onToggleLessonBookmark}
              >
                <Bookmark aria-hidden="true" />
              </button>
            )}
          </div>
        ) : null}
      </div>
      <section className="workspace-card">
        <Group
          id="lesson-dock-layout"
          orientation="vertical"
          className="lesson-dock-layout"
          defaultLayout={{ "lesson-video": dockSplit, "lesson-dock": 100 - dockSplit }}
          onLayoutChanged={(layout, meta) => {
            const split = layout["lesson-video"];
            if (meta.isUserInteraction && shownDock && split >= 30 && split <= 80)
              onDockResize?.(split);
          }}
        >
          <Panel id="lesson-video" minSize="20%">
            <VideoPlayer
              courseRoot={currentCourseRoot}
              selectedEntry={selectedEntry}
              subtitleEntry={selectedSubtitle}
              emptyMessage={emptyMessage}
              resumeTime={resumeTime}
              autoPlay={shouldAutoPlaySelectedEntry}
              onProgressChange={onVideoProgress}
              onEnded={onVideoEnded}
              onWatchedSeconds={onWatchedSeconds}
              onPlaybackFlush={onPlaybackFlush}
              onStudyActivityChange={onVideoStudyActivityChange}
            />
          </Panel>
          <Separator
            className="study-separator study-separator--horizontal"
            aria-label="Resize video and lesson dock"
            title="Drag to resize the lesson dock"
            hidden={!shownDock}
          />
          <Panel
            id="lesson-dock"
            panelRef={dockPanel}
            minSize="20%"
            collapsible
            collapsedSize="0%"
            className="lesson-dock-panel"
          >
            <div className="lesson-dock-content" hidden={!shownDock}>
              <PersistentDock target={notesTarget}>
                <div
                  hidden={notesOnRight ? rightTool !== "notes" : shownDock !== "notes"}
                  className="lesson-notes-content docked-panel"
                >
                  {onMovePanel ? (
                    <button
                      className="dock-move-control"
                      type="button"
                      onClick={() => onMovePanel("notes", notesOnRight ? "bottom" : "right")}
                    >
                      {notesOnRight ? "Dock notes below video" : "Move notes to right sidebar"}
                    </button>
                  ) : null}
                  <NotesTabs
                    courseRoot={currentCourseRoot}
                    lessonPath={selectedEntry?.kind === "video" ? selectedEntry.relativePath : null}
                    lessonEntries={noteEntries}
                    requestedPath={requestedNote?.relativePath}
                    noteBody={noteBody}
                    noteSaveStatus={noteSaveStatus}
                    noteSaveError={noteSaveError}
                    recoveredUnsavedDraft={recoveredUnsavedDraft}
                    onNoteChange={onNoteChange}
                    onSaveNote={onSaveNote}
                    onLoadTextFile={onLoadTextFile}
                    onSaveTextFile={onSaveTextFile}
                    onLookupSelection={onLookupSelection}
                    onRefreshCourse={onRefreshCourse}
                    isRefreshingCourse={isRefreshingCourse}
                    onOpenLessonFolder={onOpenLessonFolder}
                  />
                </div>
              </PersistentDock>
              <PersistentDock target={terminalTarget}>
                <div
                  hidden={terminalOnRight ? rightTool !== "terminal" : shownDock !== "terminal"}
                  className="lesson-terminal-content docked-panel"
                >
                  {onMovePanel ? (
                    <button
                      className="dock-move-control"
                      type="button"
                      onClick={() => onMovePanel("terminal", terminalOnRight ? "bottom" : "right")}
                    >
                      {terminalOnRight
                        ? "Dock terminal below video"
                        : "Move terminal to right sidebar"}
                    </button>
                  ) : null}
                  {terminal}
                </div>
              </PersistentDock>
            </div>
          </Panel>
        </Group>
        <div
          className="lesson-dock-toolbar"
          role="group"
          aria-label="Lesson workspace panels"
          hidden={Boolean(onMovePanel) || (notesOnRight && terminalOnRight)}
        >
          <button
            hidden={notesOnRight || Boolean(onMovePanel)}
            type="button"
            aria-pressed={shownDock === "notes"}
            title="Notes · Alt+N"
            onClick={() => {
              dismissed.current = false;
              if (isFocusMode) setFocusDock("notes");
              else setDock("notes");
            }}
          >
            <NotebookPen aria-hidden="true" />
            Notes{noteEntries.length ? ` (${noteEntries.length})` : ""}
          </button>
          {terminal ? (
            <button
              hidden={terminalOnRight || Boolean(onMovePanel)}
              type="button"
              aria-pressed={shownDock === "terminal"}
              title="Terminal · Ctrl+`"
              onClick={() => {
                if (isFocusMode) onToggleFocus?.();
                setDock("terminal");
              }}
            >
              <SquareTerminal aria-hidden="true" />
              Terminal
            </button>
          ) : null}
          {shownDock ? (
            <button
              type="button"
              className="quiet-icon"
              aria-label="Close lesson panel"
              title="Close lesson panel"
              onClick={() => {
                dismissed.current = true;
                if (isFocusMode) setFocusDock(null);
                else setDock(null);
              }}
            >
              <X aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </section>
    </main>
  );
}

function workspaceSectionLabel(entry: CourseEntry): string {
  const parts = entry.relativePath.replace(/\\/g, "/").split("/").filter(Boolean);
  if (entry.kind === "directory") {
    return parts[parts.length - 1] ?? entry.name;
  }

  return parts[parts.length - 2] ?? "Current lesson";
}
