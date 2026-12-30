// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { VoiceNote } from "./VoiceNote";

const stopTrack = vi.fn();
let workers: FakeWorker[] = [];

class FakeRecorder {
  state = "inactive";
  mimeType = "audio/webm";
  ondataavailable?: (event: { data: Blob }) => void;
  onstop?: () => void;

  constructor(public stream: MediaStream) {}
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
  onmessage?: (event: { data: { text: string } }) => void;
  postMessage = vi.fn();
  terminate = vi.fn();
  constructor() {
    workers.push(this);
  }
  finish(text: string) {
    this.onmessage?.({ data: { text } });
  }
}

beforeEach(() => {
  workers = [];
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

async function record() {
  fireEvent.click(screen.getByRole("button", { name: "ASR (TinyASR)" }));
  fireEvent.click(await screen.findByRole("button", { name: "Stop recording" }));
  await waitFor(() => expect(workers.at(-1)?.postMessage).toHaveBeenCalledOnce());
  return workers.at(-1)!;
}

it("appends the edited draft only after acceptance and only once", async () => {
  const append = vi.fn();
  render(<VoiceNote onAppend={append} />);
  const worker = await record();
  worker.finish("Raw speech");
  const draft = await screen.findByRole("textbox", { name: "Transcript draft" });
  expect(append).not.toHaveBeenCalled();
  fireEvent.change(draft, { target: { value: "Edited speech" } });
  const accept = screen.getByRole("button", { name: "Append to note" });
  fireEvent.click(accept);
  fireEvent.click(accept);
  expect(append).toHaveBeenCalledExactlyOnceWith("Edited speech");
});

it("discards late results after cancel and after changing the note key", async () => {
  const append = vi.fn();
  const view = render(<VoiceNote key="a" onAppend={append} />);
  const cancelled = await record();
  fireEvent.click(screen.getByRole("button", { name: "Cancel voice note" }));
  const stale = await record();
  view.rerender(<VoiceNote key="b" onAppend={append} />);
  const current = await record();
  cancelled.finish("Cancelled");
  stale.finish("Other note");
  current.finish("Current note");
  const draft = await screen.findByRole("textbox", { name: "Transcript draft" });
  expect((draft as HTMLTextAreaElement).value).toBe("Current note");
  expect(cancelled.terminate).toHaveBeenCalled();
  expect(stale.terminate).toHaveBeenCalled();
  expect(stopTrack).toHaveBeenCalled();
  expect(append).not.toHaveBeenCalled();
});
