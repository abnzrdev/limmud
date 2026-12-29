import { useCallback, useEffect, useRef, useState } from "react";
import { useAppModel } from "../../hooks/useAppModel";
import { collectVideoEntries, relatedLessonMaterials } from "../../lib/courseTree";
import { commandForKey, type StudyCommand } from "../../lib/studyCommands";
import type { StudySearchItem } from "../../lib/desktopSearch";
import type { CourseEntry } from "../../types/course";
import type { RecentActivityEvent } from "../../lib/studyAccounting";
import { DictionaryDrawer } from "../dictionary/DictionaryDrawer";
import { HomeDashboard } from "../dashboard/HomeDashboard";
import { Library, type LibrarySection } from "../dashboard/Library";
import { AppShell, type StudyTool } from "./AppShell";
import { AssistantDialog } from "./AssistantDialog";
import { DesktopChrome, type DesktopDestination } from "./DesktopChrome";
import { DesktopSearch } from "./DesktopSearch";
import { StudyDialog } from "./StudyDialog";
import { WindowControls } from "./WindowControls";
import { CommandDialog } from "./CommandDialog";
import "../../styles-legacy.scss";

export function DesktopAppShell() {
  const model = useAppModel();
  const [destination, setDestination] = useState<DesktopDestination>("dashboard");
  const [librarySection, setLibrarySection] = useState<LibrarySection>("dashboard");
  const [searchOpen, setSearchOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [commandsOpen, setCommandsOpen] = useState(false);
  const [workspaceRequest, setWorkspaceRequest] = useState<{
    action: "outline" | "notes" | "terminal";
    sequence: number;
    open?: boolean;
  }>();
  const commandSequence = useRef(0);
  const [dictionaryOpen, setDictionaryOpen] = useState(false);
  const [dictionaryQuery, setDictionaryQuery] = useState("");
  const [zen, setZen] = useState(false);
  const [tool, setTool] = useState<StudyTool | null>(null);
  const [isOpeningCourse, setIsOpeningCourse] = useState(false);
  const [requestedNote, setRequestedNote] = useState<{
    entry: CourseEntry;
    lessonId: string | null;
  } | null>(null);
  const pendingSearch = useRef<StudySearchItem | null>(null);
  const pendingActivity = useRef<RecentActivityEvent | null>(null);
  const workspaceVisible = destination === "workspace";
  const [workspaceMounted, setWorkspaceMounted] = useState(false);
  useEffect(() => {
    if (workspaceVisible) setWorkspaceMounted(true);
  }, [workspaceVisible]);

  const openKnownCourse = async (root: string) => {
    setIsOpeningCourse(true);
    try {
      if (await model.openKnownCourse(root)) setDestination("workspace");
    } finally {
      setIsOpeningCourse(false);
    }
  };
  const openFolder = async () => {
    setIsOpeningCourse(true);
    try {
      if (await model.openCourse()) setDestination("workspace");
    } finally {
      setIsOpeningCourse(false);
    }
  };
  const openActivity = async (event: RecentActivityEvent) => {
    setIsOpeningCourse(true);
    try {
      if (!(await model.openKnownCourse(event.courseRoot))) return;
      pendingActivity.current = event;
      setDestination("workspace");
    } finally {
      setIsOpeningCourse(false);
    }
  };
  const navigate = useCallback((next: DesktopDestination) => {
    setZen(false);
    setDestination(next);
    if (next !== "workspace") setLibrarySection(next);
  }, []);
  const openDictionary = useCallback((query = "") => {
    setDictionaryQuery(query);
    setDictionaryOpen(true);
  }, []);
  const chooseCurrentItem = useCallback(
    (item: StudySearchItem) => {
      const entries = flatten(model.entries);
      const entry =
        item.entry ??
        entries.find(
          (entry) => entry.name === item.label || entry.name.replace(/\.[^.]+$/, "") === item.label,
        );
      if (entry?.kind === "video") {
        model.selectEntry(entry);
        setRequestedNote(null);
      } else if (entry && /\.(?:md|markdown|txt|py)$/i.test(entry.name)) {
        setZen(false);
        const video = entries.find(
          (candidate) =>
            candidate.kind === "video" &&
            relatedLessonMaterials(candidate.relativePath, [entry]).length,
        );
        if (video) model.selectEntry(video);
        setRequestedNote({ entry, lessonId: video?.id ?? model.selectedEntry?.id ?? null });
      } else if (entry) model.openCourseMaterial(entry);
      setDestination("workspace");
    },
    [model],
  );
  const chooseSearchItem = (item: StudySearchItem) => {
    if (item.root === model.currentCourseRoot) chooseCurrentItem(item);
    else {
      pendingSearch.current = item;
      void openKnownCourse(item.root);
    }
  };
  useEffect(() => {
    const item = pendingSearch.current;
    if (!item || item.root !== model.currentCourseRoot) return;
    pendingSearch.current = null;
    chooseCurrentItem(item);
  }, [model.currentCourseRoot, model.entries, chooseCurrentItem]);
  useEffect(() => {
    const event = pendingActivity.current;
    if (!event || event.courseRoot !== model.currentCourseRoot) return;
    pendingActivity.current = null;
    const entry = flatten(model.entries).find((item) => item.relativePath === event.target);
    if (entry) model.selectEntry(entry);
  }, [model]);
  const executeCommand = useCallback(
    (command: StudyCommand) => {
      if (command === "commands") {
        setCommandsOpen(true);
        return;
      }
      if (command === "search") {
        setSearchOpen(true);
        return;
      }
      if (command === "dictionary") {
        openDictionary();
        return;
      }
      if (command === "home" || command === "courses") {
        navigate(command === "home" ? "dashboard" : "courses");
        return;
      }
      if (!model.currentCourseRoot) return;
      setDestination("workspace");
      if (command === "terminal" || command === "notes" || command === "outline") {
        if (command !== "notes" || model.workspaceLayout.notesDock !== "bottom") setZen(false);
        setWorkspaceRequest({
          action: command,
          sequence: ++commandSequence.current,
          open: zen && (command !== "notes" || model.workspaceLayout.notesDock !== "bottom"),
        });
      } else if (command === "zen") setZen((value) => !value);
      else if (command === "done") model.toggleLessonDone();
      else if (command === "next" || command === "previous") {
        const videos = collectVideoEntries(model.entries);
        const index = videos.findIndex(
          (entry) => entry.relativePath === model.selectedEntry?.relativePath,
        );
        const next = videos[index + (command === "next" ? 1 : -1)];
        if (index >= 0 && next) model.selectEntry(next);
      } else {
        setZen(false);
        setTool(command === "materials" ? "resources" : command === "tasks" ? "todos" : command);
      }
    },
    [model, navigate, openDictionary, zen],
  );
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLElement &&
        (target.matches("input, textarea") ||
          target.isContentEditable ||
          Boolean(target.closest(".cm-editor, .terminal-instance")));
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.getModifierState("AltGraph") ||
        searchOpen ||
        dictionaryOpen ||
        assistantOpen ||
        commandsOpen
      )
        return;
      const command =
        commandForKey(event, typing) ??
        (event.key === "/" && !typing && !event.ctrlKey && !event.altKey && !event.metaKey
          ? "search"
          : null);
      if (!command) return;
      event.preventDefault();
      event.stopPropagation();
      executeCommand(command);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [searchOpen, dictionaryOpen, assistantOpen, commandsOpen, executeCommand]);

  return (
    <div className={`desktop-shell${zen ? " desktop-shell--zen" : ""}`}>
      <DesktopChrome
        model={model}
        destination={destination}
        onNavigate={navigate}
        onSearch={() => setSearchOpen(true)}
        onDictionary={() => openDictionary()}
        onAssistant={() => setAssistantOpen(true)}
        onCommands={() => setCommandsOpen(true)}
        onZen={() => {
          setDestination("workspace");
          setZen((value) => !value);
        }}
        zen={zen}
      />
      <div className="desktop-windowbar" data-tauri-drag-region>
        <WindowControls />
      </div>
      <div className="desktop-main">
        <div className="desktop-view" hidden={workspaceVisible}>
          {librarySection === "dashboard" ? (
            <HomeDashboard
              model={model}
              isOpeningCourse={isOpeningCourse}
              onOpenCourse={(root) => void openKnownCourse(root)}
              onOpenFolder={() => void openFolder()}
              onOpenActivity={(event) => void openActivity(event)}
            />
          ) : (
            <Library
              model={model}
              section={librarySection}
              onSectionChange={navigate}
              isOpeningCourse={isOpeningCourse}
              onOpenCourse={(root) => void openKnownCourse(root)}
              onOpenFolder={() => void openFolder()}
            />
          )}
        </div>
        <div className="desktop-view" hidden={!workspaceVisible}>
          {(workspaceVisible || workspaceMounted) && (
            <AppShell
              workspaceRequest={workspaceRequest}
              model={model}
              zenMode={zen}
              onZenModeChange={setZen}
              activeTool={tool}
              onToolChange={setTool}
              onLookupSelection={openDictionary}
              requestedNote={
                requestedNote?.lessonId === (model.selectedEntry?.id ?? null)
                  ? requestedNote.entry
                  : null
              }
              visible={workspaceVisible}
            />
          )}
        </div>
      </div>
      <DesktopSearch
        open={searchOpen}
        onOpenChange={setSearchOpen}
        model={model}
        onChoose={chooseSearchItem}
      />
      <AssistantDialog open={assistantOpen} onOpenChange={setAssistantOpen} />
      <CommandDialog
        open={commandsOpen}
        onOpenChange={setCommandsOpen}
        hasCourse={Boolean(model.currentCourseRoot)}
        onExecute={executeCommand}
      />
      <StudyDialog
        open={dictionaryOpen}
        onOpenChange={setDictionaryOpen}
        title="Dictionary"
        description="Look up words in your local dictionary."
        className="dictionary-popup"
      >
        <DictionaryDrawer
          open={dictionaryOpen}
          onClose={() => setDictionaryOpen(false)}
          courseRoot={model.currentCourseRoot}
          initialQuery={dictionaryQuery}
        />
      </StudyDialog>
    </div>
  );
}

function flatten(entries: CourseEntry[]): CourseEntry[] {
  return entries.flatMap((entry) => [entry, ...flatten(entry.children ?? [])]);
}
