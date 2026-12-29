import { describe, expect, it } from "vitest";
import { contrastRatio, palettePresets, paletteTokens, parsePalette } from "./palette";

it("accepts five hex colors and rejects incomplete or executable input", () => {
  expect(parsePalette("#556270, #4ecdc4 #c7f464 #ff6b6b #c44d58")).toEqual([
    "#556270",
    "#4ECDC4",
    "#C7F464",
    "#FF6B6B",
    "#C44D58",
  ]);
  for (const value of [
    "#ffffff",
    "red blue green black white",
    "#123456 #123456 #123456 #123456 url(x)",
  ])
    expect(parsePalette(value)).toBeNull();
});

it("measures known black/white contrast correctly", () => {
  expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21);
  expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBe(1);
});

it("restores Forest Light from its saved swatches with readable chrome and ordered heat levels", () => {
  const preset = palettePresets.find(({ name }) => name === "Forest Light");
  expect(preset).toBeDefined();
  const tokens = paletteTokens(parsePalette(preset!.colors.join(" "))!, "light");
  expect(tokens["--app-bg"]).toBe("#F7F6F2");
  expect(contrastRatio(tokens["--app-chrome-copy"], tokens["--app-chrome-bg"])).toBeGreaterThan(
    4.5,
  );
  const levels = Array.from({ length: 5 }, (_, index) =>
    contrastRatio(tokens["--app-heat-" + index], tokens["--app-bg"]),
  );
  expect(levels).toEqual([...levels].sort((a, b) => a - b));
  expect(new Set(levels).size).toBe(5);
});

describe.each(["dark", "light"] as const)("%s palette", (theme) => {
  it("keeps text and actions readable for presets and extreme custom colors", () => {
    const palettes = [
      ...palettePresets.map((p) => p.colors),
      parsePalette("#FFFFFF #FFFFFF #FFFFFF #FFFFFF #FFFFFF")!,
      parsePalette("#000000 #000000 #000000 #000000 #000000")!,
    ];
    for (const colors of palettes) {
      const t = paletteTokens(colors, theme);
      for (let i = 0; i < 5; i++) {
        expect(contrastRatio(t[`--tag-${i}-copy`], t[`--tag-${i}-bg`])).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrastRatio(t["--app-copy"], t["--app-panel-bg"])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t["--app-muted"], t["--app-panel-bg"])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t["--app-accent"], t["--app-panel-bg"])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t["--palette-on-accent"], t["--app-accent"])).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  });
});
