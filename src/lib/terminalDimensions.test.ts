import { expect, it } from "vitest";
import { safeTerminalDimensions } from "./terminalDimensions";

it("uses fitted dimensions when they are positive integers", () => {
  const dimensions = safeTerminalDimensions({ cols: 100, rows: 40 }, { fit() {} });
  expect(dimensions).toEqual({
    cols: 100,
    rows: 40,
    fallbackUsed: false,
    fitError: null,
  });
});

it("falls back when fit throws", () => {
  const dimensions = safeTerminalDimensions(
    { cols: 0, rows: 0 },
    {
      fit() {
        throw new Error("pane has no size");
      },
    },
  );
  expect(dimensions).toEqual({
    cols: 80,
    rows: 24,
    fallbackUsed: true,
    fitError: "pane has no size",
  });
});

it.each([
  [Number.NaN, Number.NaN],
  [-1, 24],
  [65_536, 24],
])("uses safe defaults for invalid fitted dimensions %s x %s", (cols, rows) => {
  const dimensions = safeTerminalDimensions({ cols, rows }, { fit() {} });
  expect(dimensions.cols).toBe(80);
  expect(dimensions.rows).toBe(24);
  expect(dimensions.fallbackUsed).toBe(true);
});
