import {
  Activity,
  Bookmark,
  BookMarked,
  ListTodo,
  NotebookPen,
  SquareTerminal,
  PanelRightClose,
  Timer,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Group, Panel, Separator, usePanelRef, type Layout } from "react-resizable-panels";
import type { AppModel } from "../../hooks/useAppModel";
import { useStudyActivityTracker } from "../../hooks/useStudyActivityTracker";
import type { WorkspaceLayout } from "../../lib/persistence";
import { isTauriRuntime } from "../../lib/tauri";
import type { CourseEntry } from "../../types/course";
import { AttachmentsPanel } from "../right/AttachmentsPanel";
import { FocusTimer } from "../right/FocusTimer";
import { TodoPanel } from "../right/TodoPanel";
import { CourseSidebar } from "../sidebar/CourseSidebar";
import { CourseTerminal } from "../workspace/CourseTerminal";
import { LessonWorkspace } from "../workspace/LessonWorkspace";

export type StudyTool =
  "timer" | "stats" | "resources" | "bookmarks" | "todos" | "notes" | "terminal";
const tools = [
  { id: "notes", label: "Notes", icon: NotebookPen },
  { id: "terminal", label: "Terminal", icon: SquareTerminal },
  { id: "timer", label: "Focus timer", icon: Timer },
  { id: "stats", label: "Study statistics", icon: Activity },
  { id: "resources", label: "Course materials", icon: BookMarked },
  { id: "bookmarks", label: "Lesson bookmarks", icon: Bookmark },
  { id: "todos", label: "Lesson tasks", icon: ListTodo },
] as const;

export function AppShell({
  workspaceRequest,
  model,
  zenMode,
  onZenModeChange,
  activeTool,
  onToolChange,
  onLookupSelection,
  requestedNote = null,
  visible = true,
}: {
  workspaceRequest?: { action: "outline" | "notes" | "terminal"; sequence: number; open?: boolean };
  model: AppModel;
  zenMode?: boolean;
  onZenModeChange?: (value: boolean) => void;
  activeTool?: StudyTool | null;
  onToolChange?: (tool: StudyTool | null) => void;
  onLookupSelection?: (query: string) => void;
  requestedNote?: CourseEntry | null;
  visible?: boolean;
}) {
  const [localZen, setLocalZen] = useState(false);
  const [localTool, setLocalTool] = useState<StudyTool | null>(null);
  const [courseCollapsed, setCourseCollapsed] = useState(model.workspaceLayout.courseCollapsed);
  const [terminalMaximized, setTerminalMaximized] = useState(false);
  const [terminalActive, setTerminalActive] = useState(false);
  const [notesActive, setNotesActive] = useState(false);
  const [notesTarget, setNotesTarget] = useState<HTMLElement | null>(null);
  const [terminalTarget, setTerminalTarget] = useState<HTMLElement | null>(null);
  const [notesPosition, setNotesPosition] = useState(model.workspaceLayout.notesDock ?? "right");
  const [terminalPosition, setTerminalPosition] = useState(
    model.workspaceLayout.terminalDock ?? "right",
  );
  const [videoActive, setVideoActive] = useState(false);
  const [dockRequest, setDockRequest] = useState<{
    panel: "notes" | "terminal";
    sequence: number;
    open?: boolean;
  }>();
  const handledRequest = useRef(0);
  const dockSequence = useRef(0);
  const zen = zenMode ?? localZen;
  const tool = activeTool === undefined ? localTool : activeTool;
  const coursePanel = usePanelRef();
  const toolPanel = usePanelRef();
  const layout = useRef(model.workspaceLayout);
  const stage = useRef<HTMLDivElement>(null);
  const setZen = useCallback(
    (value: boolean) => {
      setLocalZen(value);
      onZenModeChange?.(value);
    },
    [onZenModeChange],
  );
  const saveLayout = useCallback(
    (patch: Partial<WorkspaceLayout>) => {
      layout.current = { ...layout.current, ...patch };
      model.setWorkspaceLayout(layout.current);
    },
    [model],
  );
  const chooseTool = (value: StudyTool | null) => {
    if (
      (value === "notes" && notesPosition === "bottom") ||
      (value === "terminal" && terminalPosition === "bottom")
    ) {
      setDockRequest({ panel: value, sequence: ++dockSequence.current });
      return;
    }
    setLocalTool(value);
    onToolChange?.(value);
    saveLayout({ rightCollapsed: !value, openTools: value ? [value] : [] });
  };
  const study = useStudyActivityTracker({
    courseRoot: model.currentCourseRoot,
    lessonId: model.selectedEntry?.relativePath ?? null,
    videoActive: visible && videoActive,
    terminalVisible: visible && terminalActive && !zen,
    onRecord: (root, source, seconds) => model.recordStudySeconds(source, seconds, root),
  });
  useEffect(() => {
    if (!workspaceRequest || handledRequest.current === workspaceRequest.sequence) return;
    handledRequest.current = workspaceRequest.sequence;
    if (workspaceRequest.action === "outline") {
      const collapsed = workspaceRequest.open ? false : !courseCollapsed;
      setCourseCollapsed(collapsed);
      saveLayout({ courseCollapsed: collapsed });
    } else if (
      (workspaceRequest.action === "notes" && notesPosition === "right") ||
      (workspaceRequest.action === "terminal" && terminalPosition === "right")
    ) {
      const value =
        tool === workspaceRequest.action && !workspaceRequest.open ? null : workspaceRequest.action;
      setLocalTool(value);
      onToolChange?.(value);
    } else
      setDockRequest({
        panel: workspaceRequest.action,
        sequence: ++dockSequence.current,
        open: workspaceRequest.open,
      });
  }, [
    workspaceRequest,
    courseCollapsed,
    saveLayout,
    notesPosition,
    terminalPosition,
    tool,
    onToolChange,
  ]);

  useEffect(() => {
    if (!requestedNote || notesPosition !== "right") return;
    setLocalTool("notes");
    onToolChange?.("notes");
  }, [requestedNote, notesPosition, onToolChange]);

  useEffect(() => {
    layout.current = model.workspaceLayout;
  }, [model.workspaceLayout]);
  useEffect(() => {
    setCourseCollapsed(model.workspaceLayout.courseCollapsed);
  }, [model.workspaceLayout.courseCollapsed]);
  useEffect(() => {
    if (courseCollapsed || zen) coursePanel.current?.collapse();
    else coursePanel.current?.expand();
  }, [courseCollapsed, zen, coursePanel, visible]);
  useEffect(() => {
    if (!tool || zen) toolPanel.current?.collapse();
    else toolPanel.current?.expand();
  }, [tool, zen, toolPanel, visible]);
  useEffect(() => {
    if (!visible) stage.current?.querySelector("video")?.pause();
  }, [visible]);
  useEffect(() => {
    if (!isTauriRuntime()) return;
    let current = true;
    void import("@tauri-apps/api/window")
      .then(({ getCurrentWindow }) => {
        if (current)
          void getCurrentWindow()
            .setFullscreen(zen && visible)
            .catch((error) => console.warn("Could not change fullscreen", error));
      })
      .catch((error) => console.warn("Could not change fullscreen", error));
    return () => {
      current = false;
    };
  }, [zen, visible]);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (
        !visible ||
        event.defaultPrevented ||
        (event.target instanceof HTMLElement && event.target.closest('[role="dialog"]'))
      )
        return;
      if (event.key === "Escape" && terminalMaximized) {
        event.preventDefault();
        setTerminalMaximized(false);
      } else if (event.key === "Escape" && zen) {
        event.preventDefault();
        setZen(false);
      }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [terminalMaximized, zen, setZen, visible]);
  const resized = (next: Layout, meta: { isUserInteraction: boolean }) => {
    if (!meta.isUserInteraction) return;
    const patch: Partial<WorkspaceLayout> = {};
    const left = next["course-workspace"];
    const right = next["right-workspace"];
    if (Number.isFinite(left) && left >= 10 && left <= 30) patch.courseSize = left;
    if (tool && Number.isFinite(right) && right >= 15 && right <= 50) patch.rightSize = right;
    if (Object.keys(patch).length) saveLayout(patch);
  };
  return (
    <div className={`study-workspace${zen ? " study-workspace--zen" : ""}`} ref={stage}>
      <Group
        id="workspace-layout"
        orientation="horizontal"
        className="study-panels"
        defaultLayout={{
          "course-workspace": layout.current.courseSize,
          "center-workspace": 100 - layout.current.courseSize - layout.current.rightSize,
          "right-workspace": layout.current.rightSize,
        }}
        onLayoutChanged={resized}
      >
        <Panel
          id="course-workspace"
          panelRef={coursePanel}
          defaultSize={`${layout.current.courseSize}%`}
          minSize="10%"
          maxSize="30%"
          collapsible
          collapsedSize="0%"
        >
          <CourseSidebar
            lessonTags={model.lessonTags}
            entries={model.entries}
            onOpenCourse={model.openCourse}
            onRefreshCourse={model.refreshCourse}
            isRefreshing={model.isRefreshingCourse}
            onSelectEntry={model.selectEntry}
            selectedEntry={model.selectedEntry}
            status={model.status}
            completedLessonPaths={model.completedLessons}
            bookmarkedLessonPaths={model.bookmarkedLessons}
            progressPercent={model.progressPercent}
            collapsed={courseCollapsed}
            onToggleCollapsed={() => {
              setCourseCollapsed((value) => !value);
              saveLayout({ courseCollapsed: !courseCollapsed });
            }}
            onSetLessonsDone={model.setLessonsDone}
          />
        </Panel>
        <Separator
          className="study-separator"
          aria-label="Resize course outline and workspace"
          title="Drag to resize the course outline"
          hidden={zen}
        />
        <Panel id="center-workspace" minSize="35%" className="study-stage">
          <LessonWorkspace
            notesTarget={notesPosition === "right" ? notesTarget : null}
            terminalTarget={terminalPosition === "right" ? terminalTarget : null}
            notesOnRight={notesPosition === "right"}
            terminalOnRight={terminalPosition === "right"}
            rightTool={zen ? null : tool}
            onMovePanel={(panel, position) => {
              if (panel === "notes") setNotesPosition(position);
              else setTerminalPosition(position);
              saveLayout(panel === "notes" ? { notesDock: position } : { terminalDock: position });
              if (position === "right") {
                setLocalTool(panel);
                onToolChange?.(panel);
              } else {
                if (tool === panel) {
                  setLocalTool(null);
                  onToolChange?.(null);
                }
                setDockRequest({ panel, sequence: ++dockSequence.current, open: true });
              }
            }}
            tags={model.lessonTags?.[model.selectedEntry?.relativePath ?? ""]}
            onSaveTags={
              model.setLessonTags && model.selectedEntry?.kind === "video"
                ? (tags) => model.setLessonTags?.(model.selectedEntry!.relativePath, tags)
                : undefined
            }
            dockRequest={dockRequest}
            onShowCourseOutline={
              courseCollapsed
                ? () => {
                    setCourseCollapsed(false);
                    saveLayout({ courseCollapsed: false });
                  }
                : undefined
            }
            currentCourseRoot={model.currentCourseRoot}
            selectedEntry={model.selectedEntry}
            selectedSubtitle={model.selectedSubtitle}
            lessonEntries={model.lessonEntries}
            resumeTime={model.resumeTime}
            shouldAutoPlaySelectedEntry={model.shouldAutoPlaySelectedEntry}
            noteBody={model.noteBody}
            noteSaveStatus={model.noteSaveStatus}
            noteSaveError={model.noteSaveError}
            recoveredUnsavedDraft={model.recoveredUnsavedDraft}
            onNoteChange={model.setNoteBody}
            onSaveNote={model.saveNote}
            onLoadTextFile={model.loadTextFile}
            onSaveTextFile={model.saveTextFile}
            onLookupSelection={onLookupSelection}
            onRefreshCourse={model.refreshCourse}
            isRefreshingCourse={model.isRefreshingCourse}
            onOpenLessonFolder={model.openLessonFolder}
            onVideoProgress={model.updateVideoProgress}
            onVideoEnded={(seconds) => {
              void model.advanceToNextLesson(seconds).then(model.flushCourseState);
            }}
            onPlaybackFlush={model.flushCourseState}
            onVideoStudyActivityChange={setVideoActive}
            isLessonDone={model.completedLessons.includes(model.selectedEntry?.relativePath ?? "")}
            isLessonBookmarked={model.bookmarkedLessons.includes(
              model.selectedEntry?.relativePath ?? "",
            )}
            onToggleLessonDone={model.toggleLessonDone}
            onToggleLessonBookmark={model.toggleLessonBookmark}
            isFocusMode={zen}
            onToggleFocus={() => setZen(!zen)}
            requestedNote={requestedNote}
            dockSplit={model.workspaceLayout.verticalSplit}
            onDockResize={(verticalSplit) => saveLayout({ verticalSplit })}
            onTerminalVisibilityChange={setTerminalActive}
            onNotesVisibilityChange={setNotesActive}
            terminal={
              <div
                className={
                  terminalMaximized ? "study-terminal study-terminal--maximized" : "study-terminal"
                }
              >
                <CourseTerminal
                  courseRoot={model.currentCourseRoot}
                  visible={visible && terminalActive && !zen}
                  maximized={terminalMaximized}
                  onToggleMaximized={() => setTerminalMaximized((value) => !value)}
                  onUserActivity={study.reportTerminalActivity}
                  onActivityStopped={study.stopTerminalActivity}
                />
              </div>
            }
          />
        </Panel>
        <Separator
          className="study-separator"
          aria-label="Resize study tools"
          title="Drag to resize study tools"
          hidden={!tool || zen}
        />
        <Panel
          id="right-workspace"
          panelRef={toolPanel}
          defaultSize={`${layout.current.rightSize}%`}
          minSize="15%"
          maxSize="50%"
          collapsible
          collapsedSize="0%"
          className="study-tools-panel"
        >
          <aside className="study-tools" aria-label="Study tools panel" hidden={!tool || zen}>
            <header>
              <h2>{tools.find((item) => item.id === tool)?.label ?? "Study tools"}</h2>
              <button
                type="button"
                className="quiet-icon"
                aria-label="Close study tools"
                onClick={() => chooseTool(null)}
              >
                <X aria-hidden="true" />
              </button>
            </header>
            <div className="study-tools-scroll">
              <section
                className="study-dock-target"
                hidden={tool !== "notes"}
                ref={setNotesTarget}
              />
              <section
                className="study-dock-target"
                hidden={tool !== "terminal"}
                ref={setTerminalTarget}
              />
              <section hidden={tool !== "timer"}>
                <FocusTimer
                  timerMode={model.timerMode}
                  timerPreset={model.timerPreset}
                  timerPresets={model.timerPresets}
                  onPickPreset={model.pickTimerPreset}
                  onToggleMode={model.toggleTimerMode}
                />
              </section>
              <section hidden={tool !== "stats"}>
                <StudyStats model={model} activeSource={study.activeSource} />
              </section>
              <section hidden={tool !== "resources"}>
                <AttachmentsPanel
                  entries={model.entries}
                  selectedEntry={model.selectedEntry}
                  resources={model.resources}
                  onAddMaterial={model.importLessonResources}
                  onRefresh={model.refreshCourse}
                  refreshing={model.isRefreshingCourse}
                  onOpenMaterial={model.openCourseMaterial}
                  onOpenResource={model.openResource}
                />
              </section>
              <section hidden={tool !== "bookmarks"}>
                <ul className="study-bookmarks">
                  {model.bookmarkedEntries.map((entry) => (
                    <li key={entry.id}>
                      <button type="button" onClick={() => model.selectEntry(entry)}>
                        {entry.name}
                      </button>
                    </li>
                  ))}
                  {!model.bookmarkedEntries.length ? <li>No bookmarks yet</li> : null}
                </ul>
              </section>
              <section hidden={tool !== "todos"}>
                <TodoPanel
                  items={model.todos}
                  onAddTodo={model.addTodo}
                  onToggleTodo={model.toggleTodo}
                />
              </section>
            </div>
          </aside>
        </Panel>
      </Group>
      <aside className="study-tool-launcher" aria-label="Study tools" hidden={zen}>
        {tools.map(({ id, label, icon: Icon }) => (
          <button
            type="button"
            className="quiet-icon"
            key={id}
            aria-label={label}
            title={label}
            aria-pressed={
              id === "notes" ? notesActive : id === "terminal" ? terminalActive : tool === id
            }
            onClick={() => chooseTool(tool === id ? null : id)}
          >
            <Icon aria-hidden="true" />
          </button>
        ))}
        {tool ? (
          <button
            type="button"
            className="quiet-icon"
            aria-label="Collapse study tools"
            onClick={() => chooseTool(null)}
          >
            <PanelRightClose aria-hidden="true" />
          </button>
        ) : null}
      </aside>
    </div>
  );
}

function StudyStats({
  model,
  activeSource,
}: {
  model: AppModel;
  activeSource: "video" | "terminal" | null;
}) {
  const stats = model.studyStats;
  return (
    <section className="panel-section study-stats">
      <div>
        <span>Today</span>
        <strong>{duration(stats.todaySeconds)}</strong>
      </div>
      <div>
        <span>Total</span>
        <strong>{duration(stats.totalSeconds)}</strong>
      </div>
      <div>
        <span>Streak</span>
        <strong>
          {stats.streakDays} {stats.streakDays === 1 ? "day" : "days"}
        </strong>
      </div>
      <div>
        <span>Video today</span>
        <strong>{duration(stats.todayBySource.videoSeconds)}</strong>
      </div>
      <div>
        <span>Terminal today</span>
        <strong>{duration(stats.todayBySource.terminalSeconds)}</strong>
      </div>
      <p>{activeSource ? `Studying · ${activeSource}` : "Idle"}</p>
      <p>Active study · Video + Terminal</p>
      <p>Focus Timer is user-controlled; Study Time is automatic.</p>
    </section>
  );
}
function duration(seconds: number) {
  if (seconds < 60) return `${Math.floor(seconds)}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? `${hours}h ${minutes % 60}m` : `${hours}h`;
}
