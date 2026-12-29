import assert from "node:assert/strict";
import test from "node:test";
import { descendantPids, isInstalledMelha } from "./control-melha.mjs";

test("finds surviving children after the recorded Windows launcher PID exits", () => {
  const processes = [
    { processId: 28168, parentProcessId: 20716 },
    { processId: 24832, parentProcessId: 28168 },
    { processId: 28592, parentProcessId: 23800 },
    { processId: 23800, parentProcessId: 2000 },
    { processId: 2000, parentProcessId: 18512 },
    { processId: 18512, parentProcessId: 24832 },
    { processId: 21708, parentProcessId: 22192 },
  ];

  assert.deepEqual(
    descendantPids(20716, processes).sort((a, b) => a - b),
    [2000, 18512, 23800, 24832, 28168, 28592],
  );
  assert.equal(descendantPids(20716, processes).includes(21708), false);
});

test("identifies the installed Melha binary and leaves the debug binary alone", () => {
  assert.equal(
    isInstalledMelha({
      executablePath: "C:\\Users\\abnzr\\AppData\\Local\\Melha\\limmud.exe",
    }),
    true,
  );
  assert.equal(
    isInstalledMelha({
      executablePath: "C:\\Users\\abnzr\\Documents\\Codex\\2026-12-05\\alri\\work\\limmud\\src-tauri\\target\\debug\\limmud.exe",
    }),
    false,
  );
});
