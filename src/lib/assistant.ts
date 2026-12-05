import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "./tauri";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export function validateLocalServer(server: string): string {
  const url = new URL(server);
  if (
    url.protocol !== "http:" ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/"
  )
    throw new Error("Use a local HTTP server, such as http://127.0.0.1:11434.");
  if (url.hostname === "localhost") url.hostname = "127.0.0.1";
  return url.origin;
}

export async function sendLocalChat({
  server,
  model,
  messages,
  signal,
}: {
  server: string;
  model: string;
  messages: ChatMessage[];
  signal?: AbortSignal;
}): Promise<string> {
  const origin = validateLocalServer(server);
  if (!model.trim() || model.length > 128) throw new Error("Enter an installed model name.");
  if (
    !messages.length ||
    messages.length > 40 ||
    messages.some(
      (message) =>
        !["user", "assistant"].includes(message.role) ||
        !message.content.trim() ||
        message.content.length > 16000,
    )
  )
    throw new Error(
      "Keep the conversation under 40 messages and each message under 16,000 characters.",
    );
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });
  if (signal?.aborted) abort();
  const timeout = setTimeout(abort, 60000);
  try {
    const request = isTauriRuntime()
      ? invoke<string>("assistant_chat", { server: origin, model: model.trim(), messages })
      : (async () => {
          const response = await fetch(`${origin}/api/chat`, {
            method: "POST",
            redirect: "error",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ model: model.trim(), messages, stream: false }),
            signal: controller.signal,
          });
          const data = await response.json();
          if (!response.ok)
            throw new Error(data.error || `Local server returned ${response.status}.`);
          if (typeof data.message?.content !== "string" || !data.message.content.trim())
            throw new Error("The local server returned an empty reply.");
          return data.message.content as string;
        })();
    return await new Promise<string>((resolve, reject) => {
      const stop = () => reject(new Error("Stopped waiting for the local model."));
      controller.signal.addEventListener("abort", stop, { once: true });
      if (controller.signal.aborted) stop();
      request
        .then(resolve, reject)
        .finally(() => controller.signal.removeEventListener("abort", stop));
    });
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}
