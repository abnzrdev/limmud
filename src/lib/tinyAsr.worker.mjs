// English file recognition adapted from the tested kbtu TinyASR bridge.
let x;
const language = "en";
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

function recognize(bytes, model) {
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
self.onmessage = async ({ data }) => {
  try {
    const [wasm, weights, vad] = await Promise.all([
      asset("tinyasr.wasm"),
      asset("en-ru-uk.tzf.gz", true),
      asset("silero_vad.onnx.gz", true),
    ]);
    const result = await WebAssembly.instantiate(wasm, {
      env: { now: () => performance.now() / 1000 },
    });
    x = result.instance.exports;
    const model = withBytes(weights, (a, al) =>
      withBytes(vad, (v, vl) => withError((e, el) => x.tinyasr_load(a, al, v, vl, e, el))),
    );
    try {
      self.postMessage({
        text: recognize(new Uint8Array(data), model)
          .map((word, index) => (index && !word.join ? " " : "") + word.text)
          .join("")
          .trim(),
      });
    } finally {
      x.tinyasr_free(model);
    }
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
