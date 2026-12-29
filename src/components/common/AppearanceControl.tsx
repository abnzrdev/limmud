import { Moon, Palette, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { palettePresets, paletteTokens, parsePalette, type PaletteColors } from "../../lib/palette";
import "./appearance.scss";

const storageKey = "limmud.palette.v1";
function readPalette(): PaletteColors {
  try {
    return parsePalette(localStorage.getItem(storageKey) ?? "") ?? palettePresets[0].colors;
  } catch {
    return palettePresets[0].colors;
  }
}

export function AppearanceControl({
  theme,
  onToggleTheme,
}: {
  theme: "light" | "dark";
  onToggleTheme: () => void;
}) {
  const [colors, setColors] = useState(readPalette);
  const [custom, setCustom] = useState(colors.join(" "));
  const [error, setError] = useState("");
  const [storageError, setStorageError] = useState(false);
  const details = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    for (const [name, value] of Object.entries(paletteTokens(colors, theme)))
      root.style.setProperty(name, value);
    root.dataset.palette = colors.join(" ");
    try {
      localStorage.setItem(storageKey, colors.join(" "));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [colors, theme]);
  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (details.current && !details.current.contains(event.target as Node))
        details.current.open = false;
    };
    window.addEventListener("pointerdown", closeOutside);
    return () => window.removeEventListener("pointerdown", closeOutside);
  }, []);

  return (
    <details
      className="appearance-control"
      ref={details}
      onKeyDown={(event) => {
        if (event.key === "Escape" && details.current) {
          details.current.open = false;
          details.current.querySelector("summary")?.focus();
        }
      }}
    >
      <summary title="Appearance" aria-label="Appearance">
        <Palette aria-hidden="true" />
        <span>Appearance</span>
      </summary>
      <div className="appearance-panel">
        <div className="appearance-heading">
          <strong>Appearance</strong>
          <button
            type="button"
            aria-label={`Use ${theme === "dark" ? "light" : "dark"} theme`}
            onClick={onToggleTheme}
          >
            {theme === "dark" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
            {theme === "dark" ? "Light" : "Dark"}
          </button>
        </div>
        <div className="palette-presets" role="radiogroup" aria-label="Color palette">
          {palettePresets.map((preset) => (
            <label className="palette-choice" key={preset.name}>
              <input
                type="radio"
                name="limmud-palette"
                aria-label={preset.name}
                checked={preset.colors.join() === colors.join()}
                onChange={() => {
                  setColors(preset.colors);
                  setCustom(preset.colors.join(" "));
                  if (preset.name === "Forest Light" && theme === "dark") onToggleTheme();
                  setError("");
                }}
              />
              <span className="palette-swatches" aria-hidden="true">
                {preset.colors.map((color, i) => (
                  <i key={i} style={{ backgroundColor: color }} />
                ))}
              </span>
              <span>{preset.name}</span>
            </label>
          ))}
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const parsed = parsePalette(custom);
            if (!parsed) {
              setError("Enter five colors as #RRGGBB, separated by spaces or commas.");
              return;
            }
            setColors(parsed);
            setError("");
          }}
        >
          <label htmlFor="custom-palette">Five hex colors</label>
          <textarea
            id="custom-palette"
            rows={2}
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
            spellCheck={false}
            aria-describedby="palette-help"
            aria-invalid={!!error}
          />
          <p id="palette-help">
            Copy a palette from{" "}
            <a href="https://colors.robi.work/" target="_blank" rel="noreferrer">
              Colors
            </a>
            . Text contrast is adjusted for readability.
          </p>
          {error ? <p role="alert">{error}</p> : null}
          <button type="submit">Apply custom palette</button>
        </form>
        {storageError ? (
          <p role="status">Colors applied for this session. Local settings could not be saved.</p>
        ) : null}
      </div>
    </details>
  );
}
