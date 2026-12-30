import { Mic, Square, X } from "lucide-react";
import type { EditorView } from "@codemirror/view";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { inlineVoice, setInlineVoice, spaceVoiceText } from "./inlineVoice";

type Language = "en" | "ru" | "am" | "auto";
const languageNames = { en: "English", ru: "Russian", am: "Amharic" };
type SpokenLanguage = keyof typeof languageNames;
type Phase = "idle" | "starting" | "recording" | "finalizing" | "error";
type Session = {
  editor: EditorView;
  language: Language;
  version: number;
  chunks: Blob[];
  recorder?: MediaRecorder;
  worker?: Worker;
  stopTimer?: number;
  meterTimer?: number;
  meterContext?: AudioContext;
  finishJob?: () => void;
  busy?: boolean;
  stopping?: boolean;
  finalPending?: boolean;
};

const quietWave = Array<number>(28).fill(1);

function releaseMic(current: Session) {
  window.clearTimeout(current.stopTimer);
  window.clearInterval(current.meterTimer);
  if (current.recorder?.state === "recording") current.recorder.stop();
  current.recorder?.stream.getTracks().forEach((track) => track.stop());
  if (current.meterContext) void current.meterContext.close().catch(() => {});
  current.meterContext = undefined;
}

export function VoiceNote({ editorRef }: { editorRef: RefObject<EditorView | null> }) {
  const session = useRef<Session | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [language, setLanguage] = useState<Language>("en");
  const [detected, setDetected] = useState<SpokenLanguage>();
  const [wave, setWave] = useState(quietWave);
  const [error, setError] = useState("");

  const dispose = useCallback(() => {
    const current = session.current;
    session.current = null;
    if (!current) return;
    releaseMic(current);
    current.worker?.terminate();
    current.finishJob?.();
    if (current.editor.state.field(inlineVoice, false))
      current.editor.dispatch({ effects: setInlineVoice.of(null) });
  }, []);
  useEffect(() => dispose, [dispose]);

  function fail(current: Session, cause: unknown) {
    if (session.current !== current) return;
    setError(cause instanceof Error ? cause.message : String(cause));
    setPhase("error");
  }

  async function transcribe(current: Session, final: boolean) {
    if (session.current !== current) return;
    if (final) setPhase("finalizing");
    if (current.busy) {
      current.finalPending ||= final;
      return;
    }
    current.busy = true;
    const version = current.version;
    const isCurrent = () =>
      session.current === current &&
      editorRef.current === current.editor &&
      current.version === version;
    try {
      // shortcut: re-decode bounded recordings, switch to streaming PCM for longer sessions.
      const blob = new Blob(current.chunks, { type: current.recorder?.mimeType });
      if (!blob.size) throw new Error("No audio recorded. Try recording again.");
      const context = new AudioContext();
      let decoded: AudioBuffer;
      try {
        decoded = await context.decodeAudioData(await blob.arrayBuffer());
      } finally {
        await context.close();
      }
      if (!isCurrent()) return;
      const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
      const source = offline.createBufferSource();
      source.buffer = decoded;
      source.connect(offline.destination);
      source.start();
      const audio = new Float32Array((await offline.startRendering()).getChannelData(0)).buffer;
      if (!isCurrent()) return;
      const worker = (current.worker ??= new Worker(
        new URL("../../lib/tinyAsr.worker.mjs", import.meta.url),
        { type: "module" },
      ));
      const result = await new Promise<{
        text?: string;
        error?: string;
        language?: SpokenLanguage;
      }>((resolve, reject) => {
        current.finishJob = () => resolve({});
        worker.onmessage = ({ data }) => resolve(data);
        worker.onerror = () => reject(new Error("Could not run the local TinyASR worker."));
        worker.postMessage({ audio, language: current.language }, [audio]);
      });
      if (!isCurrent()) return;
      if (result.error) throw new Error(result.error);
      if (current.language === "auto" && result.language) setDetected(result.language);
      const draft = current.editor.state.field(inlineVoice);
      if (!draft) return;
      const transcript = result.text?.trim() || draft.text.trim();
      const text = transcript
        ? spaceVoiceText(current.editor.state.doc.toString(), draft.at, transcript)
        : "";
      if (!final) {
        current.editor.dispatch({ effects: setInlineVoice.of({ ...draft, text }) });
        return;
      }
      if (!text) {
        throw new Error(
          current.language === "auto" && !result.language
            ? "Could not detect the language. Choose a language or record a longer phrase."
            : "No speech detected. Try recording again.",
        );
      }
      current.editor.dispatch({
        changes: { from: draft.at, insert: text },
        effects: setInlineVoice.of(null),
        selection: { anchor: draft.at + text.length },
        userEvent: "input.voice",
      });
      dispose();
      setPhase("idle");
      current.editor.focus();
    } catch (cause) {
      if (isCurrent()) {
        current.worker?.terminate();
        current.worker = undefined;
        if (final) fail(current, cause);
      }
    } finally {
      current.finishJob = undefined;
      current.busy = false;
      if (current.finalPending) {
        current.finalPending = false;
        void transcribe(current, true);
      } else if (current.version !== version && !current.stopping) {
        void transcribe(current, false);
      }
    }
  }

  function stop() {
    const current = session.current;
    if (current?.recorder?.state !== "recording") return;
    current.stopping = true;
    setPhase("finalizing");
    releaseMic(current);
  }

  async function start() {
    dispose();
    const editor = editorRef.current;
    if (!editor) return;
    editor.dispatch({
      effects: setInlineVoice.of({ at: editor.state.selection.main.head, text: "" }),
    });
    const current: Session = { editor, language, version: 0, chunks: [] };
    session.current = current;
    setDetected(undefined);
    setWave(quietWave);
    setPhase("starting");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
      if (session.current !== current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const recorder = (current.recorder = new MediaRecorder(stream));
      recorder.ondataavailable = ({ data }) => {
        if (session.current !== current || !data.size) return;
        current.chunks.push(data);
        if (!current.busy && !current.stopping && recorder.state === "recording")
          void transcribe(current, false);
      };
      recorder.onstop = () => {
        releaseMic(current);
        void transcribe(current, true);
      };
      recorder.onerror = () => {
        recorder.onstop = null;
        releaseMic(current);
        fail(current, "Recording failed. Try again.");
      };
      recorder.start(2000);
      current.stopTimer = window.setTimeout(stop, 60_000);
      setPhase("recording");
      try {
        const context = (current.meterContext = new AudioContext());
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        context.createMediaStreamSource(stream).connect(analyser);
        const samples = new Float32Array(analyser.fftSize);
        const history = [...quietWave];
        current.meterTimer = window.setInterval(() => {
          analyser.getFloatTimeDomainData(samples);
          const rms = Math.sqrt(
            samples.reduce((sum, value) => sum + value * value, 0) / samples.length,
          );
          history.shift();
          history.push(Math.max(1, Math.min(24, rms * 160)));
          setWave([...history]);
        }, 60);
      } catch {
        // The microphone can still record without the optional waveform.
      }
    } catch (cause) {
      stream?.getTracks().forEach((track) => track.stop());
      fail(current, cause);
    }
  }

  function changeLanguage(value: Language) {
    setLanguage(value);
    setDetected(undefined);
    const current = session.current;
    if (!current) return;
    current.language = value;
    current.version++;
    current.worker?.terminate();
    current.worker = undefined;
    current.finishJob?.();
    const draft = current.editor.state.field(inlineVoice);
    if (draft) current.editor.dispatch({ effects: setInlineVoice.of({ ...draft, text: "" }) });
    if (!current.busy && current.chunks.length && phase === "recording")
      void transcribe(current, false);
  }

  return (
    <div className="notes-voice-toolbar" role="group" aria-label="Voice notes">
      {phase === "idle" ? (
        <button type="button" className="button-secondary" onClick={() => void start()}>
          <Mic aria-hidden="true" /> ASR (TinyASR)
        </button>
      ) : (
        <button
          type="button"
          className="icon-button"
          aria-label="Cancel voice note"
          title="Cancel voice note"
          onClick={() => {
            dispose();
            setDetected(undefined);
            setPhase("idle");
            editorRef.current?.focus();
          }}
        >
          <X aria-hidden="true" />
        </button>
      )}
      {phase === "recording" && (
        <svg className="notes-voice-wave" viewBox="0 0 112 28" aria-hidden="true">
          {wave.map((height, index) => (
            <line
              key={index}
              x1={2 + 4 * index}
              x2={2 + 4 * index}
              y1={14 - height / 2}
              y2={14 + height / 2}
            />
          ))}
        </svg>
      )}
      {phase === "starting" && <span role="status">Waiting for microphone</span>}
      {phase === "recording" && (
        <span className="sr-only" role="status">
          Recording locally
        </span>
      )}
      {phase === "finalizing" && <span role="status">Finalizing locally</span>}
      {phase === "error" && <span role="alert">{error}</span>}
      <select
        aria-label="Dictation language"
        value={language}
        disabled={phase === "finalizing"}
        onChange={(event) => changeLanguage(event.target.value as Language)}
      >
        <option value="en">English</option>
        <option value="ru">Russian</option>
        <option value="am">Amharic</option>
        <option value="auto">Auto</option>
      </select>
      {language === "auto" && (detected || phase === "recording" || phase === "finalizing") && (
        <span role="status">
          {detected ? `Detected: ${languageNames[detected]}` : "Detecting language"}
        </span>
      )}
      {phase === "recording" && (
        <button
          type="button"
          className="icon-button"
          aria-label="Stop recording"
          title="Stop recording"
          onClick={stop}
        >
          <Square aria-hidden="true" />
        </button>
      )}
      {phase === "error" && (
        <button
          type="button"
          className="button-secondary"
          onClick={() => {
            if (session.current?.chunks.length) void transcribe(session.current, true);
            else void start();
          }}
        >
          {session.current?.chunks.length ? "Retry transcription" : "Record again"}
        </button>
      )}
    </div>
  );
}
