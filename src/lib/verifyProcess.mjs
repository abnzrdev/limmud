function normalize(value) {
  return String(value || "")
    .replace(/\//g, "\\")
    .toLowerCase();
}

function processText(proc) {
  return `${proc?.commandLine || ""} ${proc?.executablePath || ""}`;
}

function createdAfterStart(proc, state) {
  const started = Date.parse(state?.startedAt);
  const created = Number(proc?.createdAtMs);
  if (!Number.isFinite(started) || !Number.isFinite(created)) return true;
  return created + 2000 >= started;
}

export function descendantPids(rootPid, processes) {
  const children = new Map();
  for (const proc of processes) {
    const parent = Number(proc.parentProcessId);
    const pid = Number(proc.processId);
    if (!parent || !pid) continue;
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(pid);
  }
  const found = [];
  const stack = [...(children.get(Number(rootPid)) || [])];
  const seen = new Set();
  while (stack.length) {
    const pid = stack.pop();
    if (seen.has(pid)) continue;
    seen.add(pid);
    found.push(pid);
    stack.push(...(children.get(pid) || []));
  }
  return found;
}

export function isInstalledMelha(proc) {
  return normalize(processText(proc)).includes("\\appdata\\local\\melha\\limmud.exe");
}

function normalizePath(value) {
  return String(value || "")
    .replace(/\//g, "\\")
    .replace(/\\+$/g, "")
    .toLowerCase();
}

export function isIsolatedRunRoot(runRoot, runId, tmpDir) {
  if (!runRoot || !runId || !tmpDir) return false;
  const resolved = normalizePath(runRoot);
  const tmp = normalizePath(tmpDir);
  if (!resolved || !tmp || resolved.includes("\\..\\") || resolved.endsWith("\\..")) return false;
  if (!resolved.startsWith(`${tmp}\\`)) return false;
  return resolved.split("\\").pop() === `melha-verify-${String(runId).toLowerCase()}`;
}

export function processBelongsToRun(proc, state) {
  if (!proc || isInstalledMelha(proc) || !createdAfterStart(proc, state)) return false;
  const text = normalize(processText(proc));
  const runRoot = normalize(state?.runRoot);
  const repoRoot = normalize(state?.repoRoot);
  if (runRoot && text.includes(runRoot)) return true;
  if (state?.cdpPort && text.includes(`remote-debugging-port=${state.cdpPort}`)) return true;
  if (repoRoot && text.includes(`${repoRoot}\\src-tauri\\target\\debug\\limmud.exe`)) return true;
  if (repoRoot && text.includes(`${repoRoot}\\node_modules\\`)) return true;
  return false;
}

function treeTouchesRun(pid, processes, state) {
  const proc = processes.find((entry) => Number(entry.processId) === Number(pid));
  if (processBelongsToRun(proc, state)) return true;
  return descendantPids(pid, processes).some((childPid) => {
    const child = processes.find((entry) => Number(entry.processId) === childPid);
    return processBelongsToRun(child, state);
  });
}

function launcherStillOurs(state, processes) {
  const launcher = processes.find((proc) => Number(proc.processId) === Number(state?.pid));
  if (!launcher || !state?.pidStartedAtMs) return false;
  return Math.abs(Number(launcher.createdAtMs) - Number(state.pidStartedAtMs)) < 2000;
}

export function selectOwnedPids(state, processes) {
  const owned = new Set();
  const byId = new Map(processes.map((proc) => [Number(proc.processId), proc]));

  for (const proc of processes) {
    if (processBelongsToRun(proc, state)) owned.add(Number(proc.processId));
  }

  if (launcherStillOurs(state, processes) && !isInstalledMelha(byId.get(Number(state.pid)))) {
    owned.add(Number(state.pid));
  }

  const recordedPidLive = processes.some((proc) => Number(proc.processId) === Number(state?.pid));
  if (!recordedPidLive && state?.pid) {
    for (const proc of processes) {
      if (Number(proc.parentProcessId) !== Number(state.pid)) continue;
      if (isInstalledMelha(proc) || !createdAfterStart(proc, state)) continue;
      if (treeTouchesRun(proc.processId, processes, state)) {
        owned.add(Number(proc.processId));
      }
    }
  }

  let grew = true;
  while (grew) {
    grew = false;
    for (const proc of processes) {
      const pid = Number(proc.processId);
      if (owned.has(pid) || isInstalledMelha(proc) || !createdAfterStart(proc, state)) continue;
      if (!owned.has(Number(proc.parentProcessId))) continue;
      owned.add(pid);
      grew = true;
    }
  }

  for (const pid of [...owned]) {
    let current = byId.get(pid);
    while (current) {
      const parent = byId.get(Number(current.parentProcessId));
      if (!parent || owned.has(Number(parent.processId))) break;
      if (isInstalledMelha(parent) || !createdAfterStart(parent, state)) break;
      owned.add(Number(parent.processId));
      current = parent;
    }
  }

  return [...owned];
}
