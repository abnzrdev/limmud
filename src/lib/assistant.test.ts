import { afterEach, expect, it, vi } from "vitest";
import { sendLocalChat, validateLocalServer } from "./assistant";

const native = vi.hoisted(() => ({ value: false, invoke: vi.fn() }));
vi.mock("./tauri", () => ({ isTauriRuntime: () => native.value }));
vi.mock("@tauri-apps/api/core", () => ({ invoke: native.invoke }));
afterEach(() => {
  vi.unstubAllGlobals();
  native.value = false;
  vi.clearAllMocks();
});

it("accepts loopback servers and rejects remote URLs, credentials, paths and redirects", () => {
  expect(validateLocalServer("http://localhost:11434")).toBe("http://127.0.0.1:11434");
  for (const url of [
    "https://example.com",
    "http://127.0.0.1/secret",
    "http://user@localhost:11434",
    "http://localhost:11434?url=other",
  ])
    expect(() => validateLocalServer(url)).toThrow();
});

it("sends only explicit chat messages and reads a real server response", async () => {
  const fetcher = vi.fn(
    async (_url: RequestInfo | URL, _options?: RequestInit) =>
      new Response(
        JSON.stringify({ message: { role: "assistant", content: "A real test response" } }),
      ),
  );
  vi.stubGlobal("fetch", fetcher);
  expect(
    await sendLocalChat({
      server: "http://127.0.0.1:11434",
      model: "local-model",
      messages: [{ role: "user", content: "Explain variables" }],
    }),
  ).toBe("A real test response");
  expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({
    model: "local-model",
    messages: [{ role: "user", content: "Explain variables" }],
    stream: false,
  });
});

it("reports server failures and ignores a late native response after stopping", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({ error: "model not found" }), { status: 404 })),
  );
  await expect(
    sendLocalChat({
      server: "http://localhost:11434",
      model: "missing",
      messages: [{ role: "user", content: "Hi" }],
    }),
  ).rejects.toThrow("model not found");
  native.value = true;
  let finish!: (value: string) => void;
  native.invoke.mockImplementation(
    () =>
      new Promise<string>((resolve) => {
        finish = resolve;
      }),
  );
  const controller = new AbortController();
  const reply = sendLocalChat({
    server: "http://localhost:11434",
    model: "local",
    messages: [{ role: "user", content: "Hi" }],
    signal: controller.signal,
  });
  controller.abort();
  await expect(reply).rejects.toThrow();
  finish("Late reply");
});
