import { VoiceNote } from "./VoiceNote";
import { inlineVoice } from "./inlineVoice";
import type { ViewUpdate } from "@codemirror/view";
import { markdown } from "@codemirror/lang-markdown";
import { EditorView } from "@codemirror/view";
import CodeMirror from "@uiw/react-codemirror";
import {
  AlertTriangle,
  BookOpen,
  Copy,
  FolderOpen,
  RefreshCw,
  RotateCcw,
  Save,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { notesEditorTheme } from "../../lib/notesEditorTheme";
import { trimLookupText } from "../../lib/trimLookupText";
import { resolvePrimaryNotePath } from "../../lib/notePath";
import type { SaveNoteError } from "../../lib/tauri";
import type { CourseEntry } from "../../types/course";

interface NotesTabsProps {
  courseRoot?: string | null;
  lessonPath?: string | null;
  lessonEntries: CourseEntry[];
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
  requestedPath?: string;
}

export function NotesTabs(props: NotesTabsProps) {
  return <CourseNotesTabs key={props.courseRoot ?? ""} {...props} />;
}

function CourseNotesTabs({
  lessonPath = null,
  lessonEntries,
  noteBody,
  noteSaveStatus,
  noteSaveError = null,
  recoveredUnsavedDraft = false,
  onNoteChange,
  onSaveNote,
  onLoadTextFile = async () => "",
  onSaveTextFile = async () => {},
  onLookupSelection,
  onRefreshCourse,
  isRefreshingCourse = false,
  onOpenLessonFolder,
  requestedPath,
}: NotesTabsProps) {
  const tabs = useMemo(() => {
    const editable = lessonEntries.filter((entry) => isEditableText(entry.name));
    const primaryPath = lessonPath
      ? resolvePrimaryNotePath(
          lessonPath,
          editable.map((entry) => entry.relativePath),
        )
      : (editable[0]?.relativePath ?? "notes.md");
    const primary = editable.find((entry) => entry.relativePath === primaryPath) ?? {
      id: primaryPath,
      name: fileName(primaryPath),
      relativePath: primaryPath,
      absolutePath: "",
      kind: "note" as const,
    };
    return [primary, ...editable.filter((entry) => entry.relativePath !== primaryPath)];
  }, [lessonEntries, lessonPath]);
  const primaryPath = tabs[0].relativePath;
  const [selectedPath, setSelectedPath] = useState(primaryPath);
  const [drafts, setDrafts] = useState<
    Record<string, { body: string; status: NotesTabsProps["noteSaveStatus"] }>
  >({
    [primaryPath]: { body: noteBody, status: noteSaveStatus },
  });
  const previousLessonRef = useRef(lessonPath);
  const pendingSaveRef = useRef<number | null>(null);
  const pendingFlushRef = useRef<{ path: string; save: () => void } | null>(null);
  const voiceSaveOnly = useRef(new Set<string>());
  const editorRef = useRef<EditorView | null>(null);
  const tabListRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (previousLessonRef.current !== lessonPath) {
      previousLessonRef.current = lessonPath;
      setSelectedPath(primaryPath);
      setDrafts((current) =>
        voiceSaveOnly.current.has(primaryPath)
          ? current
          : { ...current, [primaryPath]: { body: noteBody, status: noteSaveStatus } },
      );
    }
  }, [lessonPath, noteBody, noteSaveStatus, primaryPath]);
  useEffect(() => {
    setDrafts((current) =>
      current[primaryPath]?.status === "unsaved"
        ? current
        : { ...current, [primaryPath]: { body: noteBody, status: noteSaveStatus } },
    );
  }, [noteBody, noteSaveStatus, primaryPath]);
  useEffect(
    () => () => {
      if (pendingSaveRef.current !== null) window.clearTimeout(pendingSaveRef.current);
      // Finish the captured course's write before discarding its editor cache.
      pendingFlushRef.current?.save();
    },
    [],
  );
  const lookupSelection = () => {
    const view = editorRef.current;
    if (!view) return;
    const selection = view.state.selection.main;
    const value = trimLookupText(view.state.sliceDoc(selection.from, selection.to));
    if (value.length >= 1 && value.length <= 80) onLookupSelection?.(value);
  };
  useEffect(() => {
    if (!onLookupSelection) return;
    const keydown = (event: KeyboardEvent) => {
      if (
        event.ctrlKey &&
        event.shiftKey &&
        event.key.toLowerCase() === "l" &&
        editorRef.current?.hasFocus
      ) {
        event.preventDefault();
        lookupSelection();
      }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });

  const activeDraft = drafts[selectedPath] ?? {
    body: selectedPath === primaryPath ? noteBody : "",
    status: "saved" as const,
  };
  const selectedWasRemoved =
    selectedPath !== primaryPath && !tabs.some((tab) => tab.relativePath === selectedPath);

  const selectTab = async (path: string) => {
    setSelectedPath(path);
    if (!drafts[path] && path !== primaryPath) {
      try {
        const body = await onLoadTextFile(path);
        setDrafts((current) => ({ ...current, [path]: { body, status: "saved" } }));
      } catch (error) {
        setDrafts((current) => ({
          ...current,
          [path]: { body: `Unable to open ${path}: ${readableError(error)}`, status: "failed" },
        }));
      }
    }
    window.requestAnimationFrame(() => editorRef.current?.focus());
  };
  const selectTabRef = useRef(selectTab);
  selectTabRef.current = selectTab;
  useEffect(() => {
    if (requestedPath && tabs.some((tab) => tab.relativePath === requestedPath))
      void selectTabRef.current(requestedPath);
  }, [requestedPath, tabs]);
  useEffect(() => {
    const active = tabListRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (typeof active?.scrollIntoView === "function") {
      active.scrollIntoView({ inline: "nearest", block: "nearest" });
    }
  }, [selectedPath, tabs]);

  const handleNoteChange = (value: string, update: ViewUpdate) => {
    if (update.transactions.some((transaction) => transaction.isUserEvent("input.voice"))) {
      if (pendingSaveRef.current !== null) window.clearTimeout(pendingSaveRef.current);
      pendingSaveRef.current = null;
      if (pendingFlushRef.current?.path !== selectedPath) pendingFlushRef.current?.save();
      pendingFlushRef.current = null;
      voiceSaveOnly.current.add(selectedPath);
    }
    setDrafts((current) => ({ ...current, [selectedPath]: { body: value, status: "unsaved" } }));
    if (selectedPath === primaryPath) onNoteChange(value);
    if (voiceSaveOnly.current.has(selectedPath)) return;
    if (pendingSaveRef.current !== null) window.clearTimeout(pendingSaveRef.current);
    pendingFlushRef.current = {
      path: selectedPath,
      save: () => void saveDraft(selectedPath, value),
    };
    pendingSaveRef.current = window.setTimeout(() => {
      pendingFlushRef.current?.save();
      pendingFlushRef.current = null;
      pendingSaveRef.current = null;
    }, 1000);
  };

  const saveDraft = async (path = selectedPath, body = activeDraft.body) => {
    voiceSaveOnly.current.delete(path);
    setDrafts((current) => ({ ...current, [path]: { body, status: "saving" } }));
    if (path === primaryPath) {
      onSaveNote(body);
      return;
    }
    try {
      await onSaveTextFile(path, body);
      setDrafts((current) => ({ ...current, [path]: { body, status: "saved" } }));
    } catch {
      setDrafts((current) => ({ ...current, [path]: { body, status: "failed" } }));
    }
  };

  const navigateTabs = (key: string) => {
    const current = tabs.findIndex((tab) => tab.relativePath === selectedPath);
    const next =
      key === "Home"
        ? 0
        : key === "End"
          ? tabs.length - 1
          : key === "ArrowRight"
            ? (current + 1) % tabs.length
            : key === "ArrowLeft"
              ? (current - 1 + tabs.length) % tabs.length
              : -1;
    if (next >= 0) void selectTab(tabs[next].relativePath);
  };

  return (
    <section className="workspace-notes" aria-label="Lesson notes">
      <div className="notes-panel">
        <div className="notes-header">
          <div
            ref={tabListRef}
            className="note-tabs"
            role="tablist"
            aria-label="Lesson note files"
            onKeyDown={(event) => navigateTabs(event.key)}
          >
            {tabs.map((entry) => {
              const status = drafts[entry.relativePath]?.status;
              const unsaved = status === "unsaved" || status === "failed";
              return (
                <button
                  className={`note-tab${entry.relativePath === selectedPath ? " note-tab-active" : ""}`}
                  key={entry.relativePath}
                  type="button"
                  role="tab"
                  aria-selected={entry.relativePath === selectedPath}
                  aria-controls="notes-editor-panel"
                  title={entry.name}
                  onClick={() => void selectTab(entry.relativePath)}
                >
                  <span className="note-tab-label">{entry.name}</span>
                  {unsaved ? <span aria-label="Unsaved"> &bull; Unsaved</span> : null}
                </button>
              );
            })}
          </div>
          <div className="notes-actions">
            {onLookupSelection ? (
              <button
                type="button"
                className="button-secondary notes-lookup"
                aria-label="Look up in Dictionary"
                title="Look up selection (Ctrl+Shift+L)"
                onClick={lookupSelection}
              >
                <BookOpen aria-hidden="true" />
                <span>Look up selection</span>
              </button>
            ) : null}
            <span className={`notes-save-status notes-save-status-${activeDraft.status}`}>
              {saveStatusLabel(activeDraft.status)}
            </span>
            <button
              className="notes-save-button button-primary"
              type="button"
              aria-label="Save Notes"
              onClick={() => void saveDraft()}
            >
              <Save aria-hidden="true" /> Save
            </button>
          </div>
        </div>
        {recoveredUnsavedDraft ? (
          <p className="notes-recovery-status">Recovered unsaved draft</p>
        ) : null}
        {selectedWasRemoved ? (
          <p className="notes-recovery-status" role="alert">
            This note was removed during refresh: {selectedPath}. Its draft remains in the editor.
          </p>
        ) : null}
        {noteSaveError ? (
          <div className="notes-save-error" role="alert">
            <AlertTriangle aria-hidden="true" />
            <div>
              <strong>{errorHeading(noteSaveError)}</strong>
              <p>{errorExplanation(noteSaveError)}</p>
              <p>
                <span>Folder:</span> <code>{noteSaveError.parentPath}</code>
              </p>
              <p>Your note is still available in the editor.</p>
              <div className="notes-error-actions">
                <button type="button" className="button-secondary" onClick={() => void saveDraft()}>
                  <RotateCcw aria-hidden="true" /> Retry
                </button>
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => void copyText(activeDraft.body)}
                >
                  <Copy aria-hidden="true" /> Copy Notes
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Copy lesson folder path"
                  title="Copy folder path"
                  onClick={() => void copyText(noteSaveError.parentPath)}
                >
                  <Copy aria-hidden="true" />
                </button>
                {onOpenLessonFolder ? (
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Open lesson folder"
                    title="Open lesson folder"
                    onClick={onOpenLessonFolder}
                  >
                    <FolderOpen aria-hidden="true" />
                  </button>
                ) : null}
                {onRefreshCourse ? (
                  <button
                    type="button"
                    className="button-secondary"
                    disabled={isRefreshingCourse}
                    onClick={onRefreshCourse}
                  >
                    <RefreshCw
                      aria-hidden="true"
                      className={isRefreshingCourse ? "is-spinning" : undefined}
                    />{" "}
                    Refresh Course
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
        <CodeMirror
          key={JSON.stringify(["editor", lessonPath, selectedPath])}
          theme="none"
          id="notes-editor-panel"
          className="notes-editor"
          value={activeDraft.body}
          placeholder="Write notes for this lesson..."
          extensions={[markdown(), EditorView.lineWrapping, notesEditorTheme, inlineVoice]}
          basicSetup={{ foldGutter: false, highlightActiveLine: false }}
          onChange={handleNoteChange}
          onCreateEditor={(view) => {
            editorRef.current = view;
          }}
        />
        {!selectedWasRemoved &&
          (selectedPath === primaryPath ||
            (drafts[selectedPath] && drafts[selectedPath].status !== "failed")) &&
          /\.md$|\.markdown$/i.test(selectedPath) && (
            <VoiceNote
              key={JSON.stringify(["voice", lessonPath, selectedPath])}
              editorRef={editorRef}
            />
          )}
      </div>
    </section>
  );
}

function isEditableText(name: string): boolean {
  const lower = name.toLowerCase();
  return /\.(?:md|markdown|txt|py)$/.test(lower);
}

function fileName(path: string): string {
  const parts = path.replace(/\\/g, "/").split("/");
  return parts[parts.length - 1] ?? path;
}

function readableError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function errorHeading(error: SaveNoteError): string {
  return error.kind === "permissionDenied" || error.kind === "readOnlyFilesystem"
    ? "Cannot save beside this lesson"
    : error.kind === "lessonMissing" ||
        error.kind === "parentMissing" ||
        error.kind === "invalidPath"
      ? "This lesson path is no longer available"
      : "Cannot save this note";
}

function errorExplanation(error: SaveNoteError): string {
  return error.kind === "permissionDenied" || error.kind === "readOnlyFilesystem"
    ? "The lesson folder is read-only, so the notes file cannot be created."
    : error.message;
}

async function copyText(value: string): Promise<void> {
  await navigator.clipboard?.writeText(value);
}

function saveStatusLabel(status: NotesTabsProps["noteSaveStatus"]): string {
  return status === "unsaved"
    ? "Unsaved changes"
    : status === "saving"
      ? "Saving..."
      : status === "failed"
        ? "Save failed"
        : "Saved";
}
