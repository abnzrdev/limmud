import { expect, it } from "vitest";
import { languageRuns, languageWindows } from "./tinyAsrLanguage.mjs";

const rate = 16000;

it("partitions PCM without gaps or overlap and preserves closed windows as audio grows", () => {
  const audio = new Float32Array(14 * rate);
  audio.fill(0.2, 0, 3 * rate);
  audio.fill(0.2, 4 * rate, 9 * rate);
  audio.fill(0.2, 10 * rate);
  const windows = languageWindows(audio);
  expect(windows[0].end).toBeGreaterThan(3 * rate);
  expect(windows[0].end).toBeLessThan(4 * rate);
  expect(windows.at(-1).end).toBe(audio.length);
  for (let index = 1; index < windows.length; index++) {
    expect(windows[index].start).toBe(windows[index - 1].end);
  }
  expect(languageWindows(audio.subarray(0, 4 * rate))[0]).toEqual(windows[0]);
});

it("recovers an undecided recording from stronger full-recording evidence", () => {
  const windows = [
    { start: 0, end: 1, verdict: { language: "en", confidence: 0.55 } },
    { start: 1, end: 2, verdict: { language: "en", confidence: 0.58 } },
  ];
  expect(languageRuns(windows)).toEqual([]);
  expect(languageRuns(windows, { language: "en", confidence: 0.75 })).toEqual([
    { start: 0, end: 2, language: "en" },
  ]);
  expect(languageRuns(windows, { language: "en", confidence: 0.59 })).toEqual([]);
});

it("keeps the current language on isolated weak evidence and switches on corroboration", () => {
  const windows = [
    ["en", 0.9],
    ["ru", 0.65],
    ["en", 0.8],
    ["ru", 0.65],
    ["ru", 0.7],
    ["am", 0.91],
  ].map(([language, confidence], start) => ({
    start,
    end: start + 1,
    verdict: { language, confidence },
  }));
  expect(languageRuns(windows)).toEqual([
    { start: 0, end: 3, language: "en" },
    { start: 3, end: 5, language: "ru" },
    { start: 5, end: 6, language: "am" },
  ]);
  expect(languageRuns([{ start: 0, end: 1, verdict: null }])).toEqual([]);
  expect(
    languageRuns([{ start: 0, end: 1, verdict: { language: "am", confidence: 0.35 } }]),
  ).toEqual([]);
});
