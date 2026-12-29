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
  const executable = String(proc?.executablePath || proc?.commandLine || "")
    .replace(/\//g, "\\")
    .toLowerCase();
  return executable.includes("\\appdata\\local\\melha\\limmud.exe");
}
