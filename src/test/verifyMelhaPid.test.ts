import { describe, expect, it } from "vitest";
// @ts-expect-error The helper is plain JavaScript shared with the Node verification harness.
import { descendantPids, isInstalledMelha } from "../lib/verifyProcess.mjs";

describe("Melha verification process tracking", () => {
  it("finds surviving children after the recorded Windows launcher PID exits", () => {
    const processes = [
      { processId: 28168, parentProcessId: 20716 },
      { processId: 24832, parentProcessId: 28168 },
      { processId: 28592, parentProcessId: 23800 },
      { processId: 23800, parentProcessId: 2000 },
      { processId: 2000, parentProcessId: 18512 },
      { processId: 18512, parentProcessId: 24832 },
      { processId: 21708, parentProcessId: 22192 },
    ];

    expect([...descendantPids(20716, processes)].sort((left, right) => left - right)).toEqual([
      2000, 18512, 23800, 24832, 28168, 28592,
    ]);
    expect(descendantPids(20716, processes)).not.toContain(21708);
  });

  it("identifies the installed Melha binary and leaves the debug binary alone", () => {
    expect(
      isInstalledMelha({
        executablePath: "C:\\Users\\abnzr\\AppData\\Local\\Melha\\limmud.exe",
      }),
    ).toBe(true);
    expect(
      isInstalledMelha({
        executablePath:
          "C:\\Users\\abnzr\\Documents\\Codex\\2026-12-05\\alri\\work\\limmud\\src-tauri\\target\\debug\\limmud.exe",
      }),
    ).toBe(false);
  });
});
