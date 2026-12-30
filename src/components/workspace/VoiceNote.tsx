import { Mic } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Phase = "idle" | "starting" | "recording" | "transcribing" | "draft" | "error";
type Session = {
  recorder?: MediaRecorder;
  worker?: Worker;
  timer?: number;
  audio?: Blob;
};

export function VoiceNote({ onAppend }: { onAppend: (text: string) => void }) {
  const session = useRef<Session | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");

  function dispose() {
    const current = session.current;
    session.current = null;
    if (!current) return;
    window.clearTimeout(current.timer);
    if (current.recorder?.state === "recording") current.recorder.stop();
    current.recorder?.stream.getTracks().forEach((track) => track.stop());
    current.worker?.terminate();
  }
  useEffect(() => dispose, []);

  function fail(current: Session, cause: unknown) {
    if (session.current !== current) return;
    setError(cause instanceof Error ? cause.message : String(cause));
    setPhase("error");
  }

  async function transcribe(current: Session) {
    if (!current.audio || session.current !== current) return;
    setPhase("transcribing");
    try {
      const context = new AudioContext();
      let decoded: AudioBuffer;
      try {
        decoded = await context.decodeAudioData(await current.audio.arrayBuffer());
      } finally {
        await context.close();
      }
      if (session.current !== current) return;
      const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
      const source = offline.createBufferSource();
      source.buffer = decoded;
      source.connect(offline.destination);
      source.start();
      const mono = await offline.startRendering();
      if (session.current !== current) return;
      const audio = new Float32Array(mono.getChannelData(0)).buffer;
      const worker = new Worker(new URL("../../lib/tinyAsr.worker.mjs", import.meta.url), {
        type: "module",
      });
      current.worker = worker;
      worker.onmessage = ({ data }) => {
        worker.terminate();
        if (session.current !== current || current.worker !== worker) return;
        current.worker = undefined;
        if (typeof data.text !== "string" || !data.text.trim()) {
          fail(current, data.error ?? "No speech detected. Try recording again.");
          return;
        }
        setDraft(data.text);
        setPhase("draft");
      };
      worker.onerror = () => {
        worker.terminate();
        if (current.worker === worker) {
          current.worker = undefined;
          fail(current, "Could not run the local TinyASR worker.");
        }
      };
      worker.postMessage(audio, [audio]);
    } catch (cause) {
      fail(current, cause);
    }
  }

  async function start() {
    dispose();
    const current: Session = {};
    session.current = current;
    setPhase("starting");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
      if (session.current !== current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const recorder = new MediaRecorder(stream);
      current.recorder = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = ({ data }) => {
        if (session.current === current && data.size) chunks.push(data);
      };
      recorder.onstop = () => {
        stream?.getTracks().forEach((track) => track.stop());
        if (session.current !== current) return;
        current.audio = new Blob(chunks, { type: recorder.mimeType });
        void transcribe(current);
      };
      recorder.onerror = () => {
        window.clearTimeout(current.timer);
        stream?.getTracks().forEach((track) => track.stop());
        recorder.onstop = null;
        fail(current, "Recording failed. Try again.");
      };
      recorder.start();
      current.timer = window.setTimeout(stop, 60_000);
      setPhase("recording");
    } catch (cause) {
      stream?.getTracks().forEach((track) => track.stop());
      fail(current, cause);
    }
  }

  function stop() {
    const current = session.current;
    if (current?.recorder?.state !== "recording") return;
    window.clearTimeout(current.timer);
    setPhase("transcribing");
    current.recorder.stop();
    current.recorder.stream.getTracks().forEach((track) => track.stop());
  }

  function cancel() {
    dispose();
    setDraft("");
    setPhase("idle");
  }

  return (
    <>
      {phase === "idle" ? (
        <button
          type="button"
          className="button-secondary"
          aria-label="ASR (TinyASR)"
          onClick={() => void start()}
        >
          <Mic aria-hidden="true" /> ASR (TinyASR)
        </button>
      ) : (
        <>
          {phase === "starting" && <span role="status">Waiting for microphone</span>}
          {phase === "recording" && (
            <button type="button" onClick={stop}>
              Stop recording
            </button>
          )}
          {phase === "transcribing" && <span role="status">Transcribing locally</span>}
          {phase === "error" && (
            <>
              <span role="alert">{error}</span>
              <button type="button" onClick={() => void start()}>
                Record again
              </button>
              {session.current?.audio?.size ? (
                <button
                  type="button"
                  onClick={() => {
                    if (session.current) void transcribe(session.current);
                  }}
                >
                  Retry transcription
                </button>
              ) : null}
            </>
          )}
          {phase === "draft" && (
            <>
              <textarea
                aria-label="Transcript draft"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
              />
              <button
                type="button"
                disabled={!draft.trim()}
                onClick={() => {
                  if (!session.current || !draft.trim()) return;
                  const text = draft.trim();
                  cancel();
                  onAppend(text);
                }}
              >
                Append to note
              </button>
            </>
          )}
          <button type="button" onClick={cancel}>
            Cancel voice note
          </button>
        </>
      )}
    </>
  );
}
