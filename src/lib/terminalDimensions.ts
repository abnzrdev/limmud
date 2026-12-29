const MAX_TERMINAL_DIMENSION = 65_535;

interface Fittable {
  fit(): void;
}

interface SizedTerminal {
  cols: number;
  rows: number;
}

export function safeTerminalDimensions(
  terminal: SizedTerminal | null,
  fitAddon: Fittable | null,
): { cols: number; rows: number; fallbackUsed: boolean; fitError: string | null } {
  let fitError: string | null = null;
  try {
    fitAddon?.fit();
  } catch (error) {
    fitError = error instanceof Error ? error.message : String(error);
  }
  const valid = (value: number, fallback: number) =>
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value > 0 &&
    value <= MAX_TERMINAL_DIMENSION
      ? value
      : fallback;
  const cols = fitError ? 80 : valid(terminal?.cols ?? 0, 80);
  const rows = fitError ? 24 : valid(terminal?.rows ?? 0, 24);
  return {
    cols,
    rows,
    fallbackUsed: Boolean(fitError) || cols !== terminal?.cols || rows !== terminal?.rows,
    fitError,
  };
}
