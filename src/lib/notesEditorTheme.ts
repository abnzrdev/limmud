import { EditorView } from "@codemirror/view";

export const notesEditorTheme = EditorView.theme({
  "&": {
    caretColor: "var(--editor-caret)",
    backgroundColor: "var(--app-panel-bg)",
    color: "var(--app-copy)",
  },
  ".cm-gutters": {
    backgroundColor: "var(--app-panel-bg)",
    color: "var(--app-muted)",
    borderRightColor: "var(--app-border)",
  },
  ".cm-content": { caretColor: "var(--editor-caret)", overflowWrap: "anywhere" },
  ".cm-line": { overflowWrap: "anywhere" },
  ".cm-cursor, .cm-dropCursor": {
    borderLeftColor: "var(--editor-caret)",
    borderLeftWidth: "2px",
  },
  "&.cm-focused": { outline: "2px solid var(--editor-focus-ring)", outlineOffset: "-2px" },
  "&.cm-focused .cm-cursor": { borderLeftColor: "var(--editor-caret)" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": {
    backgroundColor: "var(--editor-selection)",
  },
  ".cm-content ::selection": { backgroundColor: "var(--editor-selection)" },
});
