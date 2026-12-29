import assert from "node:assert/strict";
import { violations } from "./check-no-magic-css.mjs";
for (const source of [
  ".x { color: #fff; }",
  ".x { color: rebeccapurple; }",
  ".x { animation-duration: 200ms; }",
  ".x { padding: 12px; }",
  ".x { font-weight: 600; }",
  ".x { font-weight: bold; }",
  ".x { z-index: 9; }",
  ".x { color: rgb(0 0 0); }",
  ".x { width: var(--width, 12px); }",
])
  assert.ok(violations(source).length, source);
for (const source of [
  ".x { color: t.$text; padding: t.$space; }",
  ".x { width: 50%; flex: 1; margin: 0; aspect-ratio: 16 / 9; }",
  ".x { color: currentColor; width: var(--width); }",
  ".x { white-space: nowrap; } .x:nth-child(2) { flex: 1; }",
  "@use '../../styles/abstracts/tokens' as t;",
])
  assert.equal(violations(source).length, 0, source);
console.log("Token checker self-tests passed.");
