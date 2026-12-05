import { Search } from "lucide-react";
import { useState } from "react";
import { studyCommands, type StudyCommand } from "../../lib/studyCommands";
import { StudyDialog } from "./StudyDialog";

export function CommandDialog({
  open,
  onOpenChange,
  hasCourse,
  onExecute,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasCourse: boolean;
  onExecute: (command: StudyCommand) => void;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const commands = studyCommands.filter(
    (command) =>
      command.id !== "commands" &&
      `${command.label} ${command.keys}`.toLowerCase().includes(query.toLowerCase()),
  );
  const execute = (command: (typeof commands)[number]) => {
    if ("course" in command && !hasCourse) return;
    onOpenChange(false);
    onExecute(command.id);
  };
  return (
    <StudyDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Commands"
      description="Keyboard controls for your study workspace. Open this guide with Ctrl+Shift+P."
    >
      <label className="desktop-search-input">
        <Search aria-hidden="true" />
        <input
          autoFocus
          aria-label="Find a command"
          role="combobox"
          aria-expanded="true"
          aria-controls="study-command-list"
          aria-activedescendant={
            commands[selected] ? `command-${commands[selected].id}` : undefined
          }
          value={query}
          placeholder="Find an action or shortcut"
          onChange={(event) => {
            setQuery(event.target.value);
            setSelected(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setSelected((index) =>
                commands.length
                  ? (index + (event.key === "ArrowDown" ? 1 : commands.length - 1)) %
                    commands.length
                  : 0,
              );
            } else if (event.key === "Enter" && commands[selected]) {
              event.preventDefault();
              execute(commands[selected]);
            }
          }}
        />
      </label>
      <div
        className="command-list"
        role="listbox"
        aria-label="Study commands"
        id="study-command-list"
      >
        {commands.map((command, index) => (
          <button
            type="button"
            role="option"
            aria-selected={index === selected}
            id={`command-${command.id}`}
            key={command.id}
            disabled={"course" in command && !hasCourse}
            onClick={() => execute(command)}
          >
            <span>{command.label}</span>
            <kbd>{command.keys}</kbd>
          </button>
        ))}
        {!commands.length && <p>No commands match your search.</p>}
      </div>
      <p className="study-dialog-description">
        Esc closes a popup or exits Zen. Course actions become available after opening a course.
      </p>
    </StudyDialog>
  );
}
