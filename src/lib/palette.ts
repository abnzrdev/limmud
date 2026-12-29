export type PaletteColors = readonly [string, string, string, string, string];
const forestLight: PaletteColors = ["#23282C", "#285C40", "#91B08D", "#F7F6F2", "#C9CBC7"];

// Five-color presets; Prism is an original study palette.
export const palettePresets: { name: string; colors: PaletteColors }[] = [
  { name: "Prism", colors: ["#6153CC", "#64D8CB", "#F5B971", "#EF709D", "#70A1FF"] },
  { name: "Slate & Teal", colors: ["#556270", "#4ECDC4", "#C7F464", "#FF6B6B", "#C44D58"] },
  { name: "Ocean & Citrus", colors: ["#69D2E7", "#A7DBD8", "#E0E4CC", "#F38630", "#FA6900"] },
  { name: "Rose & Sage", colors: ["#FE4365", "#FC9D9A", "#F9CDAD", "#C8C8A9", "#83AF9B"] },
  { name: "Amber", colors: ["#222A32", "#D9AD70", "#E4D3B8", "#AD8E6A", "#938172"] },
  { name: "Forest Light", colors: forestLight },
];

export function parsePalette(value: string): PaletteColors | null {
  const colors = value.trim().split(/[\s,;]+/);
  return colors.length === 5 && colors.every((color) => /^#[\da-f]{6}$/i.test(color))
    ? (colors.map((color) => color.toUpperCase()) as unknown as PaletteColors)
    : null;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (color: string, base: string, amount: number) => {
  const target = rgb(base);
  return (
    "#" +
    rgb(color)
      .map((channel, i) =>
        Math.round(channel * amount + target[i] * (1 - amount))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
      .toUpperCase()
  );
};

export function contrastRatio(a: string, b: string): number {
  const luminance = (color: string) =>
    rgb(color)
      .map((channel) => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      })
      .reduce((sum, channel, i) => sum + channel * [0.2126, 0.7152, 0.0722][i], 0);
  const first = luminance(a),
    second = luminance(b);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

export function paletteTokens(
  colors: PaletteColors,
  theme: "light" | "dark",
): Record<string, string> {
  const dark = theme === "dark";
  const forest = !dark && forestLight.every((color, index) => colors[index] === color);
  const bg = forest ? colors[3] : mix(colors[0], dark ? "#191919" : "#FFFFFF", 0.08);
  const panel = forest ? bg : mix(colors[0], dark ? "#202020" : "#F7F7F7", 0.12);
  const surface = forest ? "#E3E4E0" : mix(colors[0], dark ? "#2C2C2C" : "#EAEAEA", 0.1);
  const copy = forest ? "#171A1C" : dark ? "#E4EAF1" : "#202A36";
  let muted = forest ? "#535953" : dark ? "#AAB6C5" : "#536274";
  const mutedBase = muted;
  for (
    let step = 1;
    Math.min(contrastRatio(muted, panel), contrastRatio(muted, surface)) < 4.5 && step <= 100;
    step++
  )
    muted = mix(mutedBase, dark ? "#FFFFFF" : "#000000", 1 - step / 100);
  let accent = colors[1];
  for (let step = 1; contrastRatio(accent, surface) < 4.5 && step <= 100; step++)
    accent = mix(colors[1], dark ? "#FFFFFF" : "#000000", 1 - step / 100);
  const onAccent =
    contrastRatio(accent, "#FFFFFF") > contrastRatio(accent, "#101820") ? "#FFFFFF" : "#101820";
  const border = forest ? colors[4] : mix(colors[4], dark ? "#343434" : "#DCDCDC", 0.03);
  const selection = mix(colors[2], panel, dark ? 0.18 : 0.3);
  const tokens: Record<string, string> = {
    "--app-bg": bg,
    "--app-panel-bg": panel,
    "--app-surface-bg": panel,
    "--app-surface-strong": surface,
    "--app-border": border,
    "--app-copy": copy,
    "--app-muted": muted,
    "--app-accent": accent,
    "--app-accent-soft": mix(accent, panel, 0.15),
    "--app-control-bg": panel,
    "--app-control-bg-hover": surface,
    "--app-chrome-bg": forest ? colors[0] : panel,
    "--app-chrome-copy": forest ? "#F7F6F2" : muted,
    "--app-chrome-hover": forest ? mix("#FFFFFF", colors[0], 0.12) : surface,
    "--app-chrome-active": forest ? accent : surface,
    "--app-chrome-active-copy": forest ? onAccent : copy,
    "--app-chrome-focus": forest ? "#B5C8B0" : accent,
    "--app-heat-0": surface,
    "--app-heat-1": forest ? "#B5C8B0" : mix(accent, surface, 0.28),
    "--app-heat-2": forest ? colors[2] : mix(accent, surface, 0.48),
    "--app-heat-3": forest ? "#52835D" : mix(accent, surface, 0.72),
    "--app-heat-4": accent,
    "--palette-on-accent": onAccent,
    "--editor-caret": accent,
    "--editor-selection": selection,
    "--editor-focus-ring": accent,
    "--terminal-bg": bg,
    "--terminal-foreground": copy,
    "--terminal-cursor": accent,
    "--terminal-cursor-accent": bg,
    "--terminal-selection": selection,
    "--terminal-black": bg,
    "--terminal-red": dark ? "#F08080" : "#A12432",
    "--terminal-green": dark ? "#A9D38E" : "#316628",
    "--terminal-yellow": dark ? "#E5CC85" : "#785C12",
    "--terminal-blue": dark ? "#91BCEC" : "#285C9B",
    "--terminal-magenta": dark ? "#C8A3DD" : "#77419A",
    "--terminal-cyan": accent,
    "--terminal-white": copy,
    "--background": bg,
    "--foreground": copy,
    "--card": panel,
    "--popover": panel,
    "--primary": accent,
    "--primary-foreground": onAccent,
    "--surface": panel,
    "--surface-strong": surface,
    "--border": border,
    "--muted-foreground": muted,
    "--sidebar": forest ? colors[0] : panel,
    "--accent": accent,
    "--text": copy,
    "--selection": selection,
    "--color-app-background": bg,
    "--color-panel-background": panel,
    "--color-elevated-surface": surface,
    "--color-text-primary": copy,
    "--color-text-muted": muted,
    "--color-accent": accent,
    "--color-focus": accent,
    "--color-border": border,
  };
  colors.forEach((color, i) => {
    const badge = mix(color, panel, dark ? 0.55 : 0.3);
    tokens[`--tag-${i}-bg`] = badge;
    tokens[`--tag-${i}-copy`] =
      contrastRatio(badge, "#FFFFFF") > contrastRatio(badge, "#000000") ? "#FFFFFF" : "#000000";
  });
  for (const color of ["black", "red", "green", "yellow", "blue", "magenta", "cyan", "white"])
    tokens[`--terminal-bright-${color}`] = tokens[`--terminal-${color}`];
  return tokens;
}
