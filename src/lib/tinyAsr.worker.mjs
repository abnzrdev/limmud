import { languageRuns, languageWindows } from "./tinyAsrLanguage.mjs";

// File recognition adapted from the tested kbtu TinyASR bridge.
let x;

async function asset(name, compressed = false) {
  const url = new URL(import.meta.env.BASE_URL + "tinyasr/" + name, self.location.href);
  const response = await fetch(url).catch(() => {
    throw new Error(`Could not load local TinyASR asset ${name}.`);
  });
  if (!response.ok) throw new Error("Run python scripts/prepare_tinyasr.py before recording.");
  const bytes = new Uint8Array(await response.arrayBuffer());
  // The development server may deliver .gz files with Content-Encoding: gzip.
  if (!compressed || bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  return new Uint8Array(
    await new Response(
      new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
    ).arrayBuffer(),
  );
}
function withBytes(bytes, use) {
  const ptr = x.tinyasr_alloc(bytes.length);
  try {
    new Uint8Array(x.memory.buffer).set(bytes, ptr);
    return use(ptr, bytes.length);
  } finally {
    x.tinyasr_dealloc(ptr, bytes.length);
  }
}
function withString(value, use) {
  return withBytes(new TextEncoder().encode(value + "\0"), use);
}
function str(ptr) {
  if (!ptr) return "";
  const data = new Uint8Array(x.memory.buffer);
  const end = data.indexOf(0, ptr);
  if (end < 0) throw new Error("Invalid TinyASR UTF-8 string.");
  return new TextDecoder().decode(data.subarray(ptr, end));
}
function withError(use) {
  return withBytes(new Uint8Array(512), (err, len) => {
    const result = use(err, len);
    if (!result) throw new Error(str(err) || "TinyASR native call failed.");
    return result;
  });
}

function recognize(bytes, model, language) {
  const file = withString(language, (lang) =>
    withError((err, len) => x.tinyasr_file_new(model, lang, 4, err, len)),
  );
  try {
    const words = [];
    function drain() {
      for (let ptr; (ptr = x.tinyasr_file_next(file));) {
        words.push(...JSON.parse(str(ptr)));
      }
    }
    const chunkSize = 16000 * 4 * 5;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      withBytes(bytes.subarray(offset, offset + chunkSize), (p, len) =>
        x.tinyasr_file_push(file, p, len / 4),
      );
      drain();
    }
    x.tinyasr_file_finish(file);
    drain();
    return words;
  } finally {
    x.tinyasr_file_free(file);
  }
}
async function loadRuntime() {
  const [wasm, vad] = await Promise.all([asset("tinyasr.wasm"), asset("silero_vad.onnx.gz", true)]);
  const result = await WebAssembly.instantiate(wasm, {
    env: { now: () => performance.now() / 1000 },
  });
  x = result.instance.exports;
  return vad;
}

async function detect(bytes, vad) {
  if (!lid) {
    const weights = await asset("tinylid.bin.gz", true);
    lid = withBytes(weights, (p, n) => x.tinylid_load(p, n));
    if (!lid || withBytes(vad, (p, n) => x.tinylid_set_vad(lid, p, n)) !== 0) {
      throw new Error("Could not initialize local language detection.");
    }
  }
  return withBytes(bytes, (p, n) =>
    withString("en,ru,am", (candidates) =>
      withBytes(new Uint8Array(32), (lang, capacity) =>
        withBytes(new Uint8Array(4), (probability) => {
          const status = x.tinylid_detect(lid, p, n / 4, candidates, lang, capacity, probability);
          if (status < 0) throw new Error("Local language detection failed.");
          return status
            ? {
                language: str(lang),
                confidence: new DataView(x.memory.buffer).getFloat32(probability, true),
              }
            : null;
        }),
      ),
    ),
  );
}

let runtime;
let model;
let pack;
let lid;
const verdicts = new Map();
let previousRuns = new Map();

async function recognizeRun(audio, vad, language) {
  const nextPack = { en: "en-ru-uk", ru: "en-ru-uk", am: "am" }[language];
  if (!nextPack) throw new Error("Unsupported dictation language.");
  if (pack !== nextPack) {
    if (model) x.tinyasr_free(model);
    model = undefined;
    pack = undefined;
    const weights = await asset(nextPack + ".tzf.gz", true);
    model = withBytes(weights, (a, al) =>
      withBytes(vad, (v, vl) => withError((e, el) => x.tinyasr_load(a, al, v, vl, e, el))),
    );
    pack = nextPack;
  }
  return recognize(
    new Uint8Array(audio.buffer, audio.byteOffset, audio.byteLength),
    model,
    language,
  )
    .map((word, index) => (index && !word.join ? " " : "") + word.text)
    .join("")
    .trim();
}

self.onmessage = async ({ data }) => {
  try {
    runtime ??= loadRuntime();
    const vad = await runtime;
    const audio = new Float32Array(data.audio);
    let runs = [{ start: 0, end: audio.length, language: data.language }];
    if (data.language === "auto") {
      const windows = languageWindows(audio);
      for (const window of windows) {
        const { start, end, closed } = window;
        const key = `${start}:${end}`;
        if (!verdicts.has(key)) {
          window.verdict = await detect(
            new Uint8Array(data.audio, start * 4, (end - start) * 4),
            vad,
          );
          if (closed) verdicts.set(key, window.verdict);
        } else {
          window.verdict = verdicts.get(key);
        }
      }
      runs = languageRuns(windows);
      if (!runs.length && windows.length > 1) {
        // Short windows can miss a language that becomes clear with more speech.
        const recordingVerdict = await detect(new Uint8Array(data.audio), vad);
        runs = languageRuns(windows, recordingVerdict);
      }
    }
    const recognized = new Map();
    const text = [];
    for (const { start, end, language } of runs) {
      const key = `${start}:${end}:${language}`;
      const part =
        previousRuns.get(key) ?? (await recognizeRun(audio.subarray(start, end), vad, language));
      if (end < audio.length) recognized.set(key, part);
      if (part) text.push(part);
    }
    previousRuns = recognized;
    self.postMessage({
      text: text.join(" "),
      language: runs.at(-1)?.language,
      ...(import.meta.env.DEV
        ? { languages: runs.map(({ language }) => language), wasmBytes: x.memory.buffer.byteLength }
        : {}),
    });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
