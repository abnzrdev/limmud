// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EditorView } from "@codemirror/view";
import { inlineVoice, spaceVoiceText } from "./inlineVoice";
import { VoiceNote } from "./VoiceNote";

const stopTrack = vi.fn();
let workers: FakeWorker[] = [];
let recorders: FakeRecorder[];

class FakeRecorder {
  state = "inactive";
  mimeType = "audio/webm";
  ondataavailable?: (event: { data: Blob }) => void;
  onstop?: () => void;

  constructor(public stream: MediaStream) {
    recorders.push(this);
  }
  chunk() {
    this.ondataavailable?.({ data: new Blob(["audio"]) });
  }
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["audio"]) });
    this.onstop?.();
  }
}

class FakeWorker {
  onmessage?: (event: { data: { text: string; language?: string } }) => void;
  postMessage = vi.fn();
  terminate = vi.fn();
  constructor() {
    workers.push(this);
  }
  finish(text: string, language?: string) {
    this.onmessage?.({ data: { text, language } });
  }
}

beforeEach(() => {
  workers = [];
  recorders = [];
  stopTrack.mockClear();
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: async () => ({ getTracks: () => [{ stop: stopTrack }] }) },
  });
  vi.stubGlobal(
    "Blob",
    class extends Blob {
      async arrayBuffer() {
        return new ArrayBuffer(4);
      }
    },
  );
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal(
    "AudioContext",
    class {
      async decodeAudioData() {
        return { duration: 1 };
      }
      async close() {}
    },
  );
  vi.stubGlobal(
    "OfflineAudioContext",
    class {
      createBufferSource() {
        return { connect() {}, start() {} };
      }
      async startRendering() {
        return { getChannelData: () => new Float32Array(16000) };
      }
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "mediaDevices");
});

function mount() {
  const editor = new EditorView({
    doc: "Before|After",
    selection: { anchor: 7 },
    extensions: [inlineVoice],
  });
  const editorRef = { current: editor };
  const view = render(<VoiceNote key="a" editorRef={editorRef} />);
  return { editor, editorRef, view };
}

async function start() {
  fireEvent.click(screen.getByRole("button", { name: "ASR (TinyASR)" }));
  return screen.findByRole("button", { name: "Stop recording" });
}

it("previews at the cursor and finalizes once while keeping unrelated edits", async () => {
  const { editor, view } = mount();
  const stop = await start();
  recorders.at(-1)!.chunk();
  await waitFor(() => expect(workers[0]?.postMessage).toHaveBeenCalledTimes(1));
  workers[0].finish("preview");
  await waitFor(() =>
    expect(editor.dom.querySelector(".notes-voice-preview")?.textContent).toBe("preview "),
  );
  expect(editor.state.doc.toString()).toBe("Before|After");
  editor.dispatch({ changes: { from: 0, insert: "New " } });
  fireEvent.click(stop);
  await waitFor(() => expect(workers[0].postMessage).toHaveBeenCalledTimes(2));
  workers[0].finish("final ");
  await screen.findByRole("button", { name: "ASR (TinyASR)" });
  expect(editor.state.doc.toString()).toBe("New Before|final After");
  expect(editor.dom.querySelector(".notes-voice-preview")).toBeNull();
  view.unmount();
  editor.destroy();
});

it("clears only the inline preview on cancel and rejects results after language or note changes", async () => {
  const { editor, editorRef, view } = mount();
  await start();
  recorders.at(-1)!.chunk();
  await waitFor(() => expect(workers[0]?.postMessage).toHaveBeenCalledTimes(1));
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "ru" } });
  workers[0].finish("stale language");
  await waitFor(() =>
    expect(workers[1]?.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ language: "ru" }),
      expect.any(Array),
    ),
  );
  workers[1].finish("новый текст");
  await waitFor(() => expect(editor.state.field(inlineVoice)?.text).toBe("новый текст "));
  editor.dispatch({ changes: { from: 0, insert: "Manual " } });
  fireEvent.click(screen.getByRole("button", { name: "Cancel voice note" }));
  expect(editor.state.doc.toString()).toBe("Manual Before|After");
  expect(editor.state.field(inlineVoice)).toBeNull();
  await start();
  recorders.at(-1)!.chunk();
  await waitFor(() => expect(workers[2]?.postMessage).toHaveBeenCalledTimes(1));
  view.rerender(<VoiceNote key="b" editorRef={editorRef} />);
  workers[2].finish("wrong lesson");
  expect(editor.state.field(inlineVoice)).toBeNull();
  expect(editor.state.doc.toString()).toBe("Manual Before|After");
  expect(stopTrack).toHaveBeenCalled();
  view.unmount();
  editor.destroy();
});

it("announces the detected language without changing Auto", async () => {
  const { editor, view } = mount();
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "auto" } });
  await start();
  expect(screen.getByText("Detecting language")).toBeTruthy();
  recorders.at(-1)!.chunk();
  await waitFor(() => expect(workers[0]?.postMessage).toHaveBeenCalledTimes(1));
  workers[0].finish("Hello", "en");
  await screen.findByText("Detected: English");
  recorders.at(-1)!.chunk();
  await waitFor(() => expect(workers[0]?.postMessage).toHaveBeenCalledTimes(2));
  workers[0].finish("Hello. Russian speech.", "ru");
  await screen.findByText("Detected: Russian");
  expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("auto");
  expect(editor.state.doc.toString()).toBe("Before|After");
  view.unmount();
  editor.destroy();
});

it("separates dictated words from surrounding text without adding spaces at line breaks", () => {
  expect(spaceVoiceText("First.Second", 6, "Dictation.")).toBe(" Dictation. ");
  expect(spaceVoiceText("First.\n", 7, "Dictation.")).toBe("Dictation.");
  expect(spaceVoiceText("Words.", 5, "here")).toBe(" here");
});

it("retries captured audio in English after Auto abstains without opening the microphone again", async () => {
  const { editor, view } = mount();
  const language = screen.getByRole("combobox");
  fireEvent.change(language, { target: { value: "auto" } });
  fireEvent.click(await start());
  await waitFor(() => expect(workers[0]?.postMessage).toHaveBeenCalledOnce());
  workers[0].finish("");
  await screen.findByText(/Could not detect the language/);
  expect(editor.state.doc.toString()).toBe("Before|After");
  fireEvent.change(language, { target: { value: "en" } });
  fireEvent.click(screen.getByRole("button", { name: "Retry transcription" }));
  await waitFor(() =>
    expect(workers[1]?.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ language: "en", audio: expect.any(ArrayBuffer) }),
      expect.any(Array),
    ),
  );
  workers[1].finish("Recovered speech.", "en");
  await screen.findByRole("button", { name: "ASR (TinyASR)" });
  expect(recorders).toHaveLength(1);
  expect(editor.state.doc.toString()).toBe("Before|Recovered speech. After");
  view.unmount();
  editor.destroy();
});
