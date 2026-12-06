export const studyCommands = [
  {
    id: "commands",
    label: "Commands and keyboard shortcuts",
    keys: "Ctrl+Shift+P",
    code: "KeyP",
    ctrl: true,
    shift: true,
    editing: true,
  },
  {
    id: "search",
    label: "Search the library",
    keys: "Ctrl+K",
    code: "KeyK",
    ctrl: true,
    editing: true,
  },
  {
    id: "terminal",
    label: "Toggle terminal",
    keys: "Ctrl+`",
    code: "Backquote",
    ctrl: true,
    editing: true,
    course: true,
  },
  {
    id: "notes",
    label: "Toggle lesson notes",
    keys: "Alt+N",
    code: "KeyN",
    alt: true,
    editing: true,
    course: true,
  },
  {
    id: "outline",
    label: "Toggle course outline",
    keys: "Alt+O",
    code: "KeyO",
    alt: true,
    editing: true,
    course: true,
  },
  {
    id: "zen",
    label: "Toggle Zen mode",
    keys: "Alt+F",
    code: "KeyF",
    alt: true,
    editing: true,
    course: true,
  },
  {
    id: "timer",
    label: "Open focus timer",
    keys: "Alt+T",
    code: "KeyT",
    alt: true,
    editing: true,
    course: true,
  },
  {
    id: "materials",
    label: "Open course materials",
    keys: "Alt+M",
    code: "KeyM",
    alt: true,
    editing: true,
    course: true,
  },
  {
    id: "bookmarks",
    label: "Open lesson bookmarks",
    keys: "Alt+B",
    code: "KeyB",
    alt: true,
    editing: true,
    course: true,
  },
  {
    id: "tasks",
    label: "Open lesson tasks",
    keys: "Alt+L",
    code: "KeyL",
    alt: true,
    editing: true,
    course: true,
  },
  {
    id: "previous",
    label: "Previous lesson",
    keys: "Alt+Left",
    code: "ArrowLeft",
    alt: true,
    course: true,
  },
  {
    id: "next",
    label: "Next lesson",
    keys: "Alt+Right",
    code: "ArrowRight",
    alt: true,
    course: true,
  },
  {
    id: "done",
    label: "Toggle lesson completion",
    keys: "Alt+D",
    code: "KeyD",
    alt: true,
    course: true,
  },
  { id: "home", label: "Go Home", keys: "Alt+H", code: "KeyH", alt: true },
  { id: "courses", label: "Browse courses", keys: "Alt+C", code: "KeyC", alt: true },
  {
    id: "dictionary",
    label: "Open dictionary",
    keys: "Ctrl+Shift+D",
    code: "KeyD",
    ctrl: true,
    shift: true,
    editing: true,
  },
] as const;
export type StudyCommand = (typeof studyCommands)[number]["id"];

export function commandForKey(
  event: Pick<
    KeyboardEvent,
    "key" | "code" | "ctrlKey" | "shiftKey" | "altKey" | "metaKey" | "repeat" | "isComposing"
  >,
  editing: boolean,
): StudyCommand | null {
  if (event.repeat || event.isComposing || event.metaKey) return null;
  const command = studyCommands.find((command) => {
    const keyMatches = event.code
      ? event.code === command.code
      : event.key.toLowerCase() === command.code.replace(/^Key/, "").toLowerCase();
    return (
      keyMatches &&
      event.ctrlKey === "ctrl" in command &&
      event.shiftKey === "shift" in command &&
      event.altKey === "alt" in command
    );
  });
  return command && (!editing || "editing" in command) ? command.id : null;
}
