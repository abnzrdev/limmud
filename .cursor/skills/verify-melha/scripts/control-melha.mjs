#!/usr/bin/env node
/**
 * Development-only Melha verification harness.
 * Drives an isolated Tauri dev instance over WebView2 CDP.
 * Never attaches to the installed Melha app or the user's real config.
 */
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isIsolatedRunRoot, selectOwnedPids } from "../../../../src/lib/verifyProcess.mjs";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = path.resolve(SCRIPT_DIR, "..");
const REPO_ROOT = path.resolve(SKILL_DIR, "../../..");
const ARTIFACTS_DIR = path.join(SKILL_DIR, "artifacts");
const STATE_PATH = path.join(ARTIFACTS_DIR, "run-state.json");
const COURSE_NAME = "Melha Verify Course";
const LESSON_A = "Intro";
const LESSON_B = "Next Lesson";

function fail(message, code = 1) {
  console.error(message);
  process.exit(code);
}

function readState() {
  if (!fs.existsSync(STATE_PATH)) fail("No verification run is recorded. Launch first.");
  return JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
}

function writeState(state) {
  fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });
  fs.writeFileSync(STATE_PATH, `${JSON.stringify(state, null, 2)}\n`);
}

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) args[key] = true;
      else {
        args[key] = next;
        i += 1;
      }
    } else args._.push(token);
  }
  return args;
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
    server.on("error", reject);
  });
}

function portOpen(port) {
  const tryHost = (host) =>
    new Promise((resolve) => {
      const socket = net.connect({ host, port }, () => {
        socket.end();
        resolve(true);
      });
      socket.on("error", () => resolve(false));
    });
  return Promise.all([tryHost("127.0.0.1"), tryHost("::1")]).then((results) =>
    results.some(Boolean),
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function realHome() {
  return process.env.USERPROFILE || process.env.HOME || os.homedir();
}

function isolatedEnv(profileDir, cdpPort) {
  const home = realHome();
  return {
    ...process.env,
    HOME: profileDir,
    USERPROFILE: profileDir,
    APPDATA: path.join(profileDir, "AppData", "Roaming"),
    LOCALAPPDATA: path.join(profileDir, "AppData", "Local"),
    CARGO_HOME: process.env.CARGO_HOME || path.join(home, ".cargo"),
    RUSTUP_HOME: process.env.RUSTUP_HOME || path.join(home, ".rustup"),
    WEBVIEW2_USER_DATA_FOLDER: path.join(profileDir, "WebView2"),
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${cdpPort} --remote-allow-origins=*`,
  };
}

function seedCourse(courseRoot) {
  const week = path.join(courseRoot, "Week 1");
  fs.mkdirSync(week, { recursive: true });
  for (const [name, color] of [
    [`${LESSON_A}.mp4`, "black"],
    [`${LESSON_B}.mp4`, "navy"],
  ]) {
    const target = path.join(week, name);
    const result = spawnSync(
      "ffmpeg",
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        `color=c=${color}:s=320x240:d=4`,
        "-f",
        "lavfi",
        "-i",
        "anullsrc=r=44100:cl=mono",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-shortest",
        target,
      ],
      { encoding: "utf8" },
    );
    if (result.status !== 0) {
      fail(`ffmpeg could not write ${target}: ${result.stderr || result.stdout}`);
    }
  }
}

function seedConfig(profileDir, courseRoot) {
  const configDir = path.join(profileDir, ".config", "Limmud");
  fs.mkdirSync(configDir, { recursive: true });
  const now = new Date().toISOString();
  const config = {
    theme: "dark",
    timerPresets: "[25,50,90]",
    lastOpenedCourse: courseRoot,
    knownCourses: JSON.stringify([
      {
        root: courseRoot,
        name: COURSE_NAME,
        lastOpenedAt: now,
        coverPath: null,
      },
    ]),
  };
  fs.writeFileSync(path.join(configDir, "config.json"), `${JSON.stringify(config, null, 2)}\n`);
}

async function cdpList(port) {
  const response = await fetch(`http://127.0.0.1:${port}/json/list`);
  if (!response.ok) throw new Error(`CDP list failed: ${response.status}`);
  return response.json();
}

async function waitForCdp(port, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const targets = await cdpList(port);
      const pages = targets.filter(
        (target) => target.type === "page" && target.webSocketDebuggerUrl,
      );
      const page =
        pages.find((target) => String(target.url || "").includes("localhost:1420")) || pages[0];
      if (page) return page;
    } catch {
      // The debug port is not ready yet.
    }
    await sleep(500);
  }
  throw new Error(`WebView2 CDP did not appear on port ${port}`);
}

class Cdp {
  constructor(url) {
    this.url = url;
    this.nextId = 1;
    this.pending = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.url);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve);
      this.ws.addEventListener("error", reject);
    });
    this.ws.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data));
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      }
    });
    await this.send("Runtime.enable");
    await this.send("Page.enable");
  }

  send(method, params = {}) {
    const id = this.nextId;
    this.nextId += 1;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const result = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.text || "Runtime.evaluate failed");
    }
    return result.result?.value;
  }

  close() {
    this.ws?.close();
  }
}

export async function withPage(fn) {
  const state = readState();
  const page = await waitForCdp(state.cdpPort, 15000);
  const cdp = new Cdp(page.webSocketDebuggerUrl);
  await cdp.connect();
  try {
    return await fn(cdp, state);
  } finally {
    cdp.close();
  }
}

function pidAlive(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function listWindowsProcesses() {
  const result = spawnSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-Command",
      "Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,ExecutablePath,CommandLine,CreationDate | ConvertTo-Json -Compress",
    ],
    { encoding: "utf8" },
  );
  if (result.status !== 0 || !result.stdout.trim()) return [];
  const parsed = JSON.parse(result.stdout);
  const rows = Array.isArray(parsed) ? parsed : [parsed];
  return rows.map((row) => ({
    processId: Number(row.ProcessId),
    parentProcessId: Number(row.ParentProcessId),
    executablePath: row.ExecutablePath || "",
    commandLine: row.CommandLine || "",
    createdAtMs: parseWindowsDate(row.CreationDate),
  }));
}

function parseWindowsDate(value) {
  if (!value) return NaN;
  if (typeof value === "string" && value.startsWith("/Date(")) {
    return Number(value.slice(6, -2));
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : NaN;
}

function liveRunPids(state) {
  if (process.platform !== "win32") {
    return state.pid && pidAlive(state.pid) ? [Number(state.pid)] : [];
  }
  return selectOwnedPids(state, listWindowsProcesses()).filter((pid) => pidAlive(pid));
}

function runAlive(state) {
  return liveRunPids(state).length > 0;
}

function killTree(pid) {
  if (!pid) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/PID", String(pid), "/F"], { stdio: "ignore" });
    return;
  }
  try {
    process.kill(-pid, "SIGTERM");
  } catch {
    try {
      process.kill(pid, "SIGTERM");
    } catch {
      // Already gone.
    }
  }
}

async function removeRunRoot(runRoot, runId) {
  if (!isIsolatedRunRoot(runRoot, runId, os.tmpdir())) {
    throw new Error(
      `Refusing to delete a path that is not the isolated verification directory: ${runRoot}`,
    );
  }
  if (!fs.existsSync(runRoot)) return;
  let lastError;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      fs.rmSync(runRoot, { recursive: true, force: true });
      return;
    } catch (error) {
      lastError = error;
      await sleep(400);
    }
  }
  throw lastError;
}

async function launch({ restart = false } = {}) {
  const previous = restart ? readState() : null;
  if (previous) {
    if (!isIsolatedRunRoot(previous.runRoot, previous.runId, os.tmpdir())) {
      fail("Refusing to restart outside the isolated verification directory.");
    }
    for (const pid of liveRunPids(previous)) killTree(pid);
    const deadline = Date.now() + 10000;
    while ((await portOpen(1420)) && Date.now() < deadline) await sleep(250);
  }
  if (fs.existsSync(STATE_PATH)) {
    const existing = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    if (existing.pid && runAlive(existing)) {
      fail("A verification instance is already running. Run cleanup before launching again.");
    }
  }
  if (await portOpen(1420)) {
    fail("Port 1420 is already in use. Refusing to share a Vite/Tauri dev server.");
  }

  const runId =
    previous?.runId ??
    `${Date.now()}-${createHash("sha1").update(String(Math.random())).digest("hex").slice(0, 8)}`;
  const runRoot = path.join(os.tmpdir(), `melha-verify-${runId}`);
  const profileDir = path.join(runRoot, "profile");
  const courseRoot = path.join(profileDir, COURSE_NAME);
  fs.mkdirSync(path.join(profileDir, "AppData", "Roaming"), { recursive: true });
  fs.mkdirSync(path.join(profileDir, "AppData", "Local"), { recursive: true });
  if (!previous) {
    seedCourse(courseRoot);
    seedConfig(profileDir, courseRoot);
  }

  const cdpPort = await freePort();
  const logPath = path.join(runRoot, "tauri-dev.log");
  const logFd = fs.openSync(logPath, "w");
  const child = spawn("npm", ["run", "tauri", "--", "dev"], {
    cwd: REPO_ROOT,
    env: isolatedEnv(profileDir, cdpPort),
    stdio: ["ignore", logFd, logFd],
    shell: process.platform === "win32",
    detached: process.platform !== "win32",
  });
  if (!child.pid) fail("Failed to start npm run tauri -- dev");

  const state = {
    runId,
    pid: child.pid,
    pidStartedAtMs:
      process.platform === "win32"
        ? listWindowsProcesses().find((proc) => proc.processId === child.pid)?.createdAtMs
        : undefined,
    cdpPort,
    runRoot,
    profileDir,
    courseRoot,
    configPath: path.join(profileDir, ".config", "Limmud", "config.json"),
    logPath,
    startedAt: new Date().toISOString(),
    repoRoot: REPO_ROOT,
  };
  writeState(state);

  try {
    await waitForCdp(cdpPort, 10 * 60 * 1000);
    await withPage(async (cdp) => {
      const start = Date.now();
      let lastText = "";
      while (Date.now() - start < 120000) {
        lastText = String(
          (await cdp.evaluate(`document.body ? document.body.innerText.slice(0, 500) : ""`)) || "",
        );
        if (lastText.includes("Learning activity")) {
          const isolated = await cdp.evaluate(`(async () => {
            const config = await window.__TAURI_INTERNALS__.invoke("read_app_config");
            const courses = JSON.parse(config.knownCourses || "[]");
            return config.lastOpenedCourse === ${JSON.stringify(courseRoot)}
              && courses.length === 1 && courses[0].root === config.lastOpenedCourse;
          })()`);
          if (!isolated) throw new Error("Native config does not contain only the seeded course.");
          return;
        }
        await sleep(500);
      }
      throw new Error(
        `Melha window opened, but the Home dashboard never appeared. Last page text: ${lastText}`,
      );
    });
  } catch (error) {
    for (const pid of liveRunPids(state)) killTree(pid);
    fail(`Launch failed: ${error instanceof Error ? error.message : error}\nSee ${logPath}`);
  }

  console.log(JSON.stringify({ ok: true, ...state }, null, 2));
  child.unref();
}

async function doctor() {
  const state = readState();
  const report = {
    pidAlive: runAlive(state),
    recordedPidAlive: pidAlive(state.pid),
    livePids: liveRunPids(state),
    port1420: await portOpen(1420),
    cdp: false,
    isolatedConfig: fs.existsSync(state.configPath),
    isolatedCourse: fs.existsSync(state.courseRoot),
    isolatedWebView:
      process.platform !== "win32" || fs.existsSync(path.join(state.profileDir, "WebView2")),
    heading: null,
    userConfigUntouchedHint: state.configPath.includes("melha-verify-"),
  };
  try {
    const page = await waitForCdp(state.cdpPort, 5000);
    report.cdp = Boolean(page);
    await withPage(async (cdp) => {
      report.heading = await cdp.evaluate(
        `document.querySelector("h1") ? document.querySelector("h1").textContent : document.body.innerText.slice(0, 200)`,
      );
    });
  } catch (error) {
    report.cdpError = error instanceof Error ? error.message : String(error);
  }
  const ok =
    report.pidAlive &&
    report.cdp &&
    report.isolatedConfig &&
    report.isolatedWebView &&
    report.isolatedCourse &&
    report.userConfigUntouchedHint;
  console.log(JSON.stringify({ ok, ...report, state }, null, 2));
  if (!ok) process.exit(1);
}

function finderExpression({ role, name, selector }) {
  return `(() => {
    const wantedRole = ${JSON.stringify(role || "")};
    const wantedName = ${JSON.stringify(name || "")};
    const selector = ${JSON.stringify(selector || "")};
    const visible = (el) => {
      const style = window.getComputedStyle(el);
      return style.display !== "none" && style.visibility !== "hidden" && !el.hidden;
    };
    const accName = (el) =>
      (el.getAttribute("aria-label") || el.getAttribute("title") || el.innerText || el.textContent || "")
        .replace(/\\s+/g, " ")
        .trim();
    const roleOf = (el) => el.getAttribute("role") || ({
      BUTTON: "button",
      A: "link",
      INPUT: el.type === "checkbox" ? "checkbox" : "textbox",
      TEXTAREA: "textbox",
      H1: "heading",
      H2: "heading",
      NAV: "navigation",
    }[el.tagName] || el.tagName.toLowerCase());
    const nodes = selector
      ? [...document.querySelectorAll(selector)]
      : [...document.querySelectorAll("button, a, input, textarea, h1, h2, [role], [aria-label], .cm-content, video")];
    const match = nodes.find((el) => {
      if (!visible(el) && el.tagName !== "VIDEO") return false;
      if (wantedRole && roleOf(el) !== wantedRole && !(wantedRole === "textbox" && el.classList.contains("cm-content"))) return false;
      if (wantedName && accName(el) !== wantedName && !accName(el).includes(wantedName)) return false;
      return true;
    });
    if (!match) return { ok: false, reason: "not found" };
    match.scrollIntoView({ block: "center" });
    return { ok: true, tag: match.tagName, name: accName(match) };
  })()`;
}

async function click(args) {
  await withPage(async (cdp) => {
    const found = await cdp.evaluate(finderExpression(args));
    if (!found?.ok) fail(`Click target not found: ${JSON.stringify(args)}`);
    const clicked = await cdp.evaluate(`(() => {
      const wantedRole = ${JSON.stringify(args.role || "")};
      const wantedName = ${JSON.stringify(args.name || "")};
      const selector = ${JSON.stringify(args.selector || "")};
      const visible = (el) => {
        const style = window.getComputedStyle(el);
        return style.display !== "none" && style.visibility !== "hidden" && !el.hidden;
      };
      const accName = (el) =>
        (el.getAttribute("aria-label") || el.getAttribute("title") || el.innerText || el.textContent || "")
          .replace(/\\s+/g, " ")
          .trim();
      const roleOf = (el) => el.getAttribute("role") || ({
        BUTTON: "button",
        A: "link",
        INPUT: el.type === "checkbox" ? "checkbox" : "textbox",
        H1: "heading",
        H2: "heading",
      }[el.tagName] || el.tagName.toLowerCase());
      const nodes = selector
        ? [...document.querySelectorAll(selector)]
        : [...document.querySelectorAll("button, a, input, textarea, [role], [aria-label], .tree-entry")];
      const match = nodes.find((el) => {
        if (!visible(el)) return false;
        if (wantedRole && roleOf(el) !== wantedRole) return false;
        if (wantedName && accName(el) !== wantedName && !accName(el).includes(wantedName)) return false;
        return true;
      });
      if (!match) return false;
      match.click();
      return true;
    })()`);
    if (!clicked) fail(`Click failed after find: ${JSON.stringify(args)}`);
    console.log(JSON.stringify({ ok: true, clicked: found }, null, 2));
  });
}

async function fill(args) {
  if (!args.value && args.value !== "") fail("fill requires --value");
  await withPage(async (cdp) => {
    const focused = await cdp.evaluate(`(() => {
      const editor = document.querySelector(${JSON.stringify(args.selector || ".cm-content")});
      if (!editor) return { ok: false, reason: "editor not found" };
      editor.focus();
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(editor);
      selection.removeAllRanges();
      selection.addRange(range);
      return { ok: true };
    })()`);
    if (!focused?.ok) fail(`Fill failed: ${focused?.reason || "unknown"}`);
    await cdp.send("Input.insertText", { text: args.value });
    const result = await cdp.evaluate(`(() => {
      const editor = document.querySelector(${JSON.stringify(args.selector || ".cm-content")});
      return { ok: Boolean(editor), text: editor ? editor.innerText || editor.value || "" : "" };
    })()`);
    if (!result?.ok) fail(`Fill failed: ${result?.reason || "unknown"}`);
    console.log(JSON.stringify({ ok: true, ...result }, null, 2));
  });
}

async function waitFor(args) {
  const text = args.text;
  const timeout = Number(args.timeout || 15000);
  if (!text) fail("wait requires --text");
  await withPage(async (cdp) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const present = await cdp.evaluate(
        `document.body && document.body.innerText.includes(${JSON.stringify(text)})`,
      );
      if (present) {
        console.log(JSON.stringify({ ok: true, text }, null, 2));
        return;
      }
      await sleep(250);
    }
    fail(`Timed out waiting for text: ${text}`);
  });
}

async function snapshot(args) {
  const out = path.resolve(args.path || path.join(ARTIFACTS_DIR, "snapshot.aria.txt"));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await withPage(async (cdp) => {
    const tree = await cdp.evaluate(`(() => {
      const lines = [];
      const walk = (el, depth) => {
        if (!(el instanceof HTMLElement)) return;
        const style = window.getComputedStyle(el);
        if (style.display === "none" || el.hidden) return;
        const role = el.getAttribute("role") || el.tagName.toLowerCase();
        const name = (el.getAttribute("aria-label") || el.innerText || "").replace(/\\s+/g, " ").trim().slice(0, 120);
        if (el.getAttribute("aria-label") || ["BUTTON","H1","H2","NAV","VIDEO"].includes(el.tagName) || el.getAttribute("role")) {
          lines.push("  ".repeat(depth) + role + (name ? " " + name : ""));
        }
        for (const child of el.children) walk(child, depth + 1);
      };
      walk(document.body, 0);
      return lines.join("\\n");
    })()`);
    fs.writeFileSync(out, `${tree}\n`);
    console.log(JSON.stringify({ ok: true, path: out }, null, 2));
  });
}

async function screenshot(args) {
  const out = path.resolve(args.path || path.join(ARTIFACTS_DIR, "screenshot.png"));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await withPage(async (cdp) => {
    const result = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(out, Buffer.from(result.data, "base64"));
    console.log(JSON.stringify({ ok: true, path: out }, null, 2));
  });
}

async function evaluate(args) {
  if (!args.js) fail("eval requires --js");
  await withPage(async (cdp) => {
    const value = await cdp.evaluate(args.js);
    console.log(JSON.stringify({ ok: true, value }, null, 2));
  });
}

async function files(args) {
  const state = readState();
  const notePath = path.join(state.courseRoot, "Week 1", `${LESSON_A}.notes.md`);
  const nextNotePath = path.join(state.courseRoot, "Week 1", `${LESSON_B}.notes.md`);
  const progressPath = path.join(state.courseRoot, ".learningappoffline", "progress.json");
  const report = {
    courseRoot: state.courseRoot,
    notePath,
    noteExists: fs.existsSync(notePath),
    noteBody: fs.existsSync(notePath) ? fs.readFileSync(notePath, "utf8") : null,
    nextNotePath,
    nextNoteExists: fs.existsSync(nextNotePath),
    nextNoteBody: fs.existsSync(nextNotePath) ? fs.readFileSync(nextNotePath, "utf8") : null,
    progressPath,
    progress: fs.existsSync(progressPath)
      ? JSON.parse(fs.readFileSync(progressPath, "utf8"))
      : null,
    configPath: state.configPath,
    userConfig: path.join(realHome(), ".config", "Limmud", "config.json"),
  };
  if (args.path) {
    const out = path.resolve(args.path);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`);
  }
  console.log(JSON.stringify({ ok: true, ...report }, null, 2));
}

async function cleanup() {
  if (!fs.existsSync(STATE_PATH)) {
    console.log(JSON.stringify({ ok: true, cleaned: false, reason: "no run state" }, null, 2));
    return;
  }
  const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
  const livePids = liveRunPids(state);
  for (const pid of livePids) killTree(pid);
  await sleep(1000);
  if (state.runRoot) await removeRunRoot(state.runRoot, state.runId);
  fs.rmSync(STATE_PATH, { force: true });
  console.log(JSON.stringify({ ok: true, cleaned: true, artifacts: ARTIFACTS_DIR }, null, 2));
}

const commands = {
  launch,
  restart: () => launch({ restart: true }),
  doctor,
  click,
  fill,
  wait: waitFor,
  snapshot,
  screenshot,
  eval: evaluate,
  files,
  cleanup,
};

const isDirectRun =
  Boolean(process.argv[1]) &&
  path.resolve(fileURLToPath(import.meta.url)).toLowerCase() ===
    path.resolve(process.argv[1]).toLowerCase();

if (isDirectRun) {
  const args = parseArgs(process.argv.slice(2));
  const command = args._[0];
  if (!command || !commands[command]) {
    fail(
      "Usage: node .cursor/skills/verify-melha/scripts/control-melha.mjs <launch|restart|doctor|click|fill|wait|snapshot|screenshot|eval|files|cleanup> [options]",
    );
  }
  await commands[command](args);
}
