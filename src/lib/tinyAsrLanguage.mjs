const rate = 16000;
const frame = rate / 50;
const minimum = 2 * rate;
const maximum = 5 * rate;
const pauseFrames = 22;

// Pause boundaries are estimated from PCM amplitude. TinyLID still filters each
// window with Silero. Keep boundaries contiguous so switching never drops audio.
export function languageWindows(audio) {
  const windows = [];
  let start = 0;
  let quiet = 0;
  let sawVoice = false;
  for (let end = frame; end <= audio.length; end += frame) {
    let power = 0;
    for (let i = end - frame; i < end; i++) power += audio[i] ** 2;
    if (power / frame < 0.000064) quiet++;
    else {
      quiet = 0;
      sawVoice = true;
    }
    const atPause = sawVoice && quiet >= pauseFrames && end - start >= minimum;
    if (atPause || end - start >= maximum) {
      windows.push({ start, end, closed: true });
      start = end;
      quiet = 0;
      sawVoice = false;
    }
  }
  if (start < audio.length) windows.push({ start, end: audio.length, closed: false });
  return windows;
}

export function languageRuns(windows, recordingVerdict) {
  let language =
    windows.find(({ verdict }) => verdict?.confidence >= 0.6)?.verdict.language ??
    (recordingVerdict?.confidence >= 0.6 ? recordingVerdict.language : undefined);
  if (!language) return [];
  const runs = [];
  for (let i = 0; i < windows.length;) {
    const first = windows[i];
    const candidate = first.verdict?.language;
    let endIndex = i + 1;
    let strong = first.verdict?.confidence ?? 0;
    let support = strong >= 0.4 ? 1 : 0;
    while (
      candidate &&
      endIndex < windows.length &&
      windows[endIndex].verdict?.language === candidate
    ) {
      const { confidence } = windows[endIndex].verdict;
      strong = Math.max(strong, confidence);
      if (confidence >= 0.4) support++;
      endIndex++;
    }
    // Backdate a confirmed switch to the start of its contiguous evidence.
    if (candidate && (strong >= 0.8 || (strong >= 0.65 && support >= 2))) language = candidate;
    const end = windows[endIndex - 1].end;
    const previous = runs.at(-1);
    if (previous?.language === language) previous.end = end;
    else runs.push({ start: first.start, end, language });
    i = endIndex;
  }
  return runs;
}
