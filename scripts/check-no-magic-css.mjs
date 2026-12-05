import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const desktopDirectories = [
  "common",
  "layout",
  "dashboard",
  "sidebar",
  "workspace",
  "right",
  "dictionary",
].map((name) => `src/components/${name}`);
export function walk(directory) {
  return fs.existsSync(directory)
    ? fs
        .readdirSync(directory, { withFileTypes: true })
        .flatMap((entry) =>
          entry.isDirectory() ? walk(`${directory}/${entry.name}`) : [`${directory}/${entry.name}`],
        )
    : [];
}
const namedColors = new RegExp(
  `(?<![\\w-])(?:aliceblue|antiquewhite|aqua|aquamarine|azure|beige|bisque|black|blanchedalmond|blue|blueviolet|brown|burlywood|cadetblue|chartreuse|chocolate|coral|cornflowerblue|cornsilk|crimson|cyan|darkblue|darkcyan|darkgoldenrod|darkgray|darkgreen|darkgrey|darkkhaki|darkmagenta|darkolivegreen|darkorange|darkorchid|darkred|darksalmon|darkseagreen|darkslateblue|darkslategray|darkslategrey|darkturquoise|darkviolet|deeppink|deepskyblue|dimgray|dimgrey|dodgerblue|firebrick|floralwhite|forestgreen|fuchsia|gainsboro|ghostwhite|gold|goldenrod|gray|green|greenyellow|grey|honeydew|hotpink|indianred|indigo|ivory|khaki|lavender|lavenderblush|lawngreen|lemonchiffon|lightblue|lightcoral|lightcyan|lightgoldenrodyellow|lightgray|lightgreen|lightgrey|lightpink|lightsalmon|lightseagreen|lightskyblue|lightslategray|lightslategrey|lightsteelblue|lightyellow|lime|limegreen|linen|magenta|maroon|mediumaquamarine|mediumblue|mediumorchid|mediumpurple|mediumseagreen|mediumslateblue|mediumspringgreen|mediumturquoise|mediumvioletred|midnightblue|mintcream|mistyrose|moccasin|navajowhite|navy|oldlace|olive|olivedrab|orange|orangered|orchid|palegoldenrod|palegreen|paleturquoise|palevioletred|papayawhip|peachpuff|peru|pink|plum|powderblue|purple|rebeccapurple|red|rosybrown|royalblue|saddlebrown|salmon|sandybrown|seagreen|seashell|sienna|silver|skyblue|slateblue|slategray|slategrey|snow|springgreen|steelblue|tan|teal|thistle|tomato|turquoise|violet|wheat|white|whitesmoke|yellow|yellowgreen)(?![\\w-])`,
  "i",
);
export function violations(source) {
  const clean = source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "")
    .replace(/(["']).*?\1/g, "")
    .replace(/(?:[\w-]+\.)?\$[\w-]+/g, "TOKEN")
    .replace(/var\(\s*--[\w-]+\s*\)/g, "TOKEN");
  const errors = [];
  for (const [index, line] of clean.split("\n").entries()) {
    if (
      /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color)\s*\(/i.test(line) ||
      namedColors.test(line)
    )
      errors.push(`${index + 1}: literal color`);
    if (/font-weight\s*:\s*(?:normal|bold|bolder|lighter)\b/i.test(line))
      errors.push(`${index + 1}: literal font weight`);
    const value = line
      .replace(/:nth-(?:child|of-type)\([^)]*\)/g, "SELECTOR")
      .replace(/\b\d+(?:\.\d+)?\s*\/\s*\d+(?:\.\d+)?\b/g, "RATIO")
      .replace(/-?\d*\.?\d+%/g, "PERCENT");
    if (
      /(?<![\w-])-?(?:\d*\.)?\d+(?:[a-z]+)\b/i.test(value) ||
      /(?<![\w-])(?:\d*\.)?\d+(?![\w-])/g.test(
        value.replace(/(?<![\w-])(?:0|1)(?![\w.-])/g, "STRUCTURAL"),
      )
    )
      errors.push(`${index + 1}: literal dimension, weight, or number`);
  }
  return errors;
}
export function checkTokens() {
  const tokens = "src/styles/abstracts/_tokens.scss";
  if (!fs.existsSync(tokens)) throw new Error(`Missing required token file: ${tokens}`);
  const files = [...desktopDirectories, "src/styles"]
    .flatMap(walk)
    .concat(fs.existsSync("src/styles-legacy.scss") ? ["src/styles-legacy.scss"] : [])
    .filter((file) => file.endsWith(".scss") && file !== tokens);
  if (!files.length)
    throw new Error("No desktop SCSS found; token checks must cover desktop styles.");
  const errors = files.flatMap((file) =>
    violations(fs.readFileSync(file, "utf8")).map((error) => `${file}:${error}`),
  );
  if (errors.length) throw new Error(errors.join("\n"));
  console.log(`Token check passed (${files.length} desktop SCSS files).`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    checkTokens();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
