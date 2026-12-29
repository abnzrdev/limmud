import { describe, expect, it } from "vitest";
// @ts-expect-error The helper is plain JavaScript shared with the Node verification harness.
import { isInstalledMelha, isIsolatedRunRoot, selectOwnedPids } from "../lib/verifyProcess.mjs";

const state = {
  pid: 20716,
  pidStartedAtMs: 1_000,
  startedAt: new Date(1_000).toISOString(),
  runId: "1798531484446-b0e8c63c",
  runRoot: "C:\\Users\\abnzr\\AppData\\Local\\Temp\\melha-verify-1798531484446-b0e8c63c",
  repoRoot: "C:\\Users\\abnzr\\Documents\\Codex\\2026-12-05\\alri\\work\\limmud",
  cdpPort: 65214,
};

describe("Melha verification process ownership", () => {
  it("keeps the debug tree when the recorded launcher PID has exited", () => {
    const processes = [
      {
        processId: 28168,
        parentProcessId: 20716,
        createdAtMs: 1_100,
        commandLine:
          "node C:\\Users\\abnzr\\Documents\\Codex\\2026-12-05\\alri\\work\\limmud\\node_modules\\@tauri-apps\\cli\\tauri.js dev",
        executablePath: "C:\\Program Files\\nodejs\\node.exe",
      },
      {
        processId: 28592,
        parentProcessId: 28168,
        createdAtMs: 1_200,
        commandLine: "target\\debug\\limmud.exe",
        executablePath:
          "C:\\Users\\abnzr\\Documents\\Codex\\2026-12-05\\alri\\work\\limmud\\src-tauri\\target\\debug\\limmud.exe",
      },
      {
        processId: 21708,
        parentProcessId: 22192,
        createdAtMs: 500,
        commandLine: '"C:\\Users\\abnzr\\AppData\\Local\\Melha\\limmud.exe"',
        executablePath: "C:\\Users\\abnzr\\AppData\\Local\\Melha\\limmud.exe",
      },
    ];

    expect(
      [...selectOwnedPids(state, processes)].sort((left: number, right: number) => left - right),
    ).toEqual([28168, 28592]);
  });

  it("ignores a reused launcher PID and its unrelated children", () => {
    const processes = [
      {
        processId: 20716,
        parentProcessId: 1,
        createdAtMs: 9_000,
        commandLine: "notepad.exe",
        executablePath: "C:\\Windows\\System32\\notepad.exe",
      },
      {
        processId: 30001,
        parentProcessId: 20716,
        createdAtMs: 9_100,
        commandLine: "notepad.exe document.txt",
        executablePath: "C:\\Windows\\System32\\notepad.exe",
      },
      {
        processId: 28592,
        parentProcessId: 23800,
        createdAtMs: 1_200,
        commandLine:
          "C:\\Users\\abnzr\\AppData\\Local\\Temp\\melha-verify-1798531484446-b0e8c63c\\profile",
        executablePath:
          "C:\\Users\\abnzr\\Documents\\Codex\\2026-12-05\\alri\\work\\limmud\\src-tauri\\target\\debug\\limmud.exe",
      },
    ];

    expect(selectOwnedPids(state, processes)).toEqual([28592]);
  });

  it("never selects the installed Melha process", () => {
    expect(
      isInstalledMelha({
        executablePath: "C:\\Users\\abnzr\\AppData\\Local\\Melha\\limmud.exe",
      }),
    ).toBe(true);
    expect(
      selectOwnedPids(state, [
        {
          processId: 21708,
          parentProcessId: 20716,
          createdAtMs: 1_500,
          commandLine: '"C:\\Users\\abnzr\\AppData\\Local\\Melha\\limmud.exe"',
          executablePath: "C:\\Users\\abnzr\\AppData\\Local\\Melha\\limmud.exe",
        },
      ]),
    ).toEqual([]);
  });

  it("accepts only the isolated verification directory for deletion", () => {
    const tmp = "C:\\Users\\abnzr\\AppData\\Local\\Temp";
    expect(isIsolatedRunRoot(state.runRoot, state.runId, tmp)).toBe(true);
    expect(isIsolatedRunRoot("C:\\Users\\abnzr\\.config\\Limmud", state.runId, tmp)).toBe(false);
    expect(
      isIsolatedRunRoot(
        "C:\\Users\\abnzr\\AppData\\Local\\Temp\\melha-verify-other",
        state.runId,
        tmp,
      ),
    ).toBe(false);
    expect(
      isIsolatedRunRoot(
        "D:\\Torrents\\Udemy - 100 Days of Code - The Complete Python Pro Bootcamp (8.2025)",
        state.runId,
        tmp,
      ),
    ).toBe(false);
    expect(isIsolatedRunRoot(`/tmp/melha-verify-${state.runId}`, state.runId, "/tmp")).toBe(true);
    expect(isIsolatedRunRoot("/tmp/melha-verify-other", state.runId, "/tmp")).toBe(false);
    expect(isIsolatedRunRoot(`/tmp/../home/melha-verify-${state.runId}`, state.runId, "/tmp")).toBe(
      false,
    );
  });
});
