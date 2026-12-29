import { spawnSync } from "node:child_process";
import { desktopDirectories, walk } from "./check-no-magic-css.mjs";
const mode = process.argv[2];
const source = [
  ...desktopDirectories.flatMap(walk),
  ...walk("src/styles"),
  ...walk("src").filter((file) => file === "src/styles-legacy.scss"),
  ...walk("scripts").filter((file) => file.endsWith(".mjs")),
  ...[
    "src/lib/palette",
    "src/lib/notePath",
    "src/lib/courseTree",
    "src/lib/desktopSearch",
    "src/lib/assistant",
    "src/lib/studyCommands",
    "src/hooks/useAppModel",
  ].flatMap((prefix) =>
    walk(prefix.slice(0, prefix.lastIndexOf("/"))).filter((file) => file.startsWith(`${prefix}.`)),
  ),
];
const files = [...new Set(source)].filter((file) => /\.(?:tsx?|scss|mjs)$/.test(file));
const command =
  mode === "lint"
    ? [
        "eslint/bin/eslint.js",
        "eslint.config.js",
        "commitlint.config.js",
        ...files.filter((file) => /\.(?:tsx?|mjs)$/.test(file)),
      ]
    : [
        "prettier/bin/prettier.cjs",
        mode === "write" ? "--write" : "--check",
        ...files,
        "package.json",
        "commitlint.config.js",
        "eslint.config.js",
        ".github/workflows/ci.yml",
        "docs/desktop-quality.md",
      ];
const result = spawnSync(process.execPath, [`node_modules/${command[0]}`, ...command.slice(1)], {
  stdio: "inherit",
});
process.exit(result.status ?? 1);
