import { useEffect, useRef, useState } from "react";
import { sendLocalChat, type ChatMessage } from "../../lib/assistant";
import { StudyDialog } from "./StudyDialog";

export function AssistantDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [server, setServer] = useState(
    () => localStorage.getItem("study-chat-server") || "http://127.0.0.1:11434",
  );
  const [model, setModel] = useState(() => localStorage.getItem("study-chat-model") || "");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!open) request.current?.abort();
    return () => request.current?.abort();
  }, [open]);
  const send = async () => {
    if (pending || !draft.trim()) return;
    const text = draft.trim();
    const conversation: ChatMessage[] = [...messages, { role: "user", content: text }];
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError("");
    setDraft("");
    try {
      const reply = await sendLocalChat({
        server,
        model,
        messages: conversation,
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        setMessages([...conversation, { role: "assistant", content: reply }]);
        localStorage.setItem("study-chat-server", server);
        localStorage.setItem("study-chat-model", model);
      }
    } catch (cause) {
      setDraft(text);
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setPending(false);
      request.current = null;
    }
  };
  return (
    <StudyDialog
      open={open}
      onOpenChange={onOpenChange}
      title="AI chat"
      description="Connect an installed Ollama model. Only messages you type here are sent to your local server."
    >
      <div className="assistant-settings">
        <label>
          Local server
          <input
            value={server}
            onChange={(event) => setServer(event.target.value)}
            disabled={pending}
          />
        </label>
        <label>
          Model name
          <input
            value={model}
            onChange={(event) => setModel(event.target.value)}
            placeholder="Your installed Ollama model"
            disabled={pending}
          />
        </label>
      </div>
      <div className="assistant-messages" role="log" aria-live="polite">
        {messages.length ? (
          messages.map((message, index) => (
            <div className="assistant-message" key={index}>
              <strong>{message.role === "user" ? "You" : "Assistant"}</strong>
              <div>{message.content}</div>
            </div>
          ))
        ) : (
          <p>Start Ollama on this PC, enter an installed model name, then ask a question.</p>
        )}
        {pending && <p role="status">Waiting for your local model…</p>}
      </div>
      {error && (
        <p className="assistant-error" role="alert">
          {error}
        </p>
      )}
      <form
        className="assistant-composer"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <textarea
          aria-label="Message"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          disabled={pending}
          maxLength={16000}
        />
        <button type="submit" disabled={pending || !draft.trim() || !model.trim()}>
          Send
        </button>
        {pending && (
          <button type="button" onClick={() => request.current?.abort()}>
            Stop waiting
          </button>
        )}
        <button
          type="button"
          disabled={pending || !messages.length}
          onClick={() => {
            setMessages([]);
            setError("");
          }}
        >
          Clear
        </button>
      </form>
    </StudyDialog>
  );
}
