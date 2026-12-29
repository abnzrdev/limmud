#!/usr/bin/env node
/**
 * Development-only formal check for Melha study accounting.
 * Runs code-sync guards, TLC, and the existing Vitest files that cover the same paths.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = path.resolve(SCRIPT_DIR, "..");
const REPO_ROOT = path.resolve(SKILL_DIR, "../../..");
const ARTIFACTS = path.join(SKILL_DIR, "artifacts");
const JAR = path.join(SKILL_DIR, "tools", "tla2tools.jar");
const SPEC = path.join(SKILL_DIR, "specs", "StudyAccounting.tla");
const CFG = path.join(SKILL_DIR, "specs", "StudyAccounting.cfg");

function read(rel) {
  return fs.readFileSync(path.join(REPO_ROOT, rel), "utf8");
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function checkCodeSync() {
  const findings = [];
  const tracker = read("src/hooks/studyActivityTracker.ts");
  const model = read("src/hooks/useAppModel.ts");
  const persist = read("src/lib/persistence.ts");
  const rust = read("src-tauri/src/commands/course.rs");
  const shell = read("src/components/layout/AppShell.tsx");

  if (
    !tracker.includes(
      'const source: StudyActivitySource | null = terminal ? "terminal" : video ? "video" : null;',
    )
  ) {
    findings.push("studyActivityTracker.ts no longer gives terminal priority over video.");
  }
  if (
    !tracker.includes(
      "if (courseRoot !== nextCourseRoot) remainder.video = remainder.terminal = 0;",
    )
  ) {
    findings.push("studyActivityTracker.ts no longer clears remainders on course change.");
  }
  if (
    !model.includes(
      "if (sourceCourseRoot !== undefined && sourceCourseRoot !== currentCourseRootRef.current)",
    )
  ) {
    findings.push("useAppModel.ts no longer ignores a late study record from another course.");
  }
  if (!model.includes("createLatestWriteQueue")) {
    findings.push("useAppModel.ts no longer queues global config writes.");
  }
  if (!model.includes("recordSavedNote(studyLedgerRef.current")) {
    findings.push("useAppModel.ts no longer records note saves through the persisted ledger.");
  }
  if (!model.includes("creditStudySeconds(studyLedgerRef.current")) {
    findings.push(
      "useAppModel.ts no longer credits the application-wide study ledger from the existing tracker.",
    );
  }
  if (!persist.includes("const addedSeconds = Math.max(0, Math.floor(seconds));")) {
    findings.push("persistence.ts no longer floors recorded study seconds.");
  }
  if (!rust.includes("crate::fs_paths::course_progress_file(&root)")) {
    findings.push("write_course_state no longer writes progress under the given course root.");
  }
  if (shell.includes("onWatchedSeconds=")) {
    findings.push("AppShell.tsx now wires onWatchedSeconds; re-check duplicate study accounting.");
  }
  return findings;
}

function run(command, args, cwd = REPO_ROOT) {
  return spawnSync(command, args, { cwd, encoding: "utf8", shell: process.platform === "win32" });
}

fs.mkdirSync(ARTIFACTS, { recursive: true });

const syncFindings = checkCodeSync();
if (syncFindings.length) {
  fail(`Code sync failed:\n- ${syncFindings.join("\n- ")}`);
}

if (!fs.existsSync(JAR)) fail(`Missing TLC jar at ${JAR}`);

const tlc = run(
  "java",
  ["-XX:+UseParallelGC", "-cp", JAR, "tlc2.TLC", "-config", CFG, "-deadlock", SPEC],
  path.dirname(SPEC),
);
fs.writeFileSync(path.join(ARTIFACTS, "tlc.txt"), `${tlc.stdout}\n${tlc.stderr}\n`);
const tlcText = `${tlc.stdout}\n${tlc.stderr}`;
if (tlc.status !== 0) {
  console.error(tlc.stdout);
  console.error(tlc.stderr);
  if (tlcText.includes("Invariant NoStaleOverwrite is violated")) {
    console.error(
      "FINDING: persistPendingCourseState can start a second write_course_state before the first finishes. An older write can land last and restore stale study progress. Read this TLC result with /statechart.",
    );
    process.exit(2);
  }
  fail("TLC reported a violation or failed to run. Read every TLA+ result with /statechart.");
}

const vitest = run("npx", [
  "vitest",
  "run",
  "src/hooks/studyActivityTracker.test.ts",
  "src/hooks/useStudyActivityTracker.test.tsx",
  "src/hooks/useAppModel.test.tsx",
  "src/test/persistence.test.ts",
  "src/test/studyAccounting.test.ts",
  "src/test/latestWriteQueue.test.ts",
]);
fs.writeFileSync(path.join(ARTIFACTS, "vitest.txt"), `${vitest.stdout}\n${vitest.stderr}\n`);
if (vitest.status !== 0) {
  console.error(vitest.stdout);
  console.error(vitest.stderr);
  fail("Existing study/persistence Vitest files failed.");
}

console.log("Melha study accounting check passed.");
console.log(`TLC output: ${path.join(ARTIFACTS, "tlc.txt")}`);
console.log(`Vitest output: ${path.join(ARTIFACTS, "vitest.txt")}`);
