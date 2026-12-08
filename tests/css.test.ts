/**
 * Stylesheet architecture guards (Phase 5).
 *
 * These lock in the structural work done in Phase 5 so that future edits cannot
 * silently lose rules, keyframes or breakpoints, introduce self-referencing
 * tokens, or drop a token other rules depend on.
 *
 * Static analysis only — this says nothing about rendered appearance.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT } from "./helpers.ts";

const CSS_PATH = join(REPO_ROOT, "src", "app", "globals.css");
const CSS = readFileSync(CSS_PATH, "utf8");

/** All `:root { --name: value }` declarations, in document order. */
const ROOT_BLOCKS = [...CSS.matchAll(/:root\s*\{([^}]*)\}/g)].map((m) =>
  m[1].replace(/\/\*[\s\S]*?\*\//g, ""),
);
const ALL_TOKENS = new Map<string, string>();
for (const body of ROOT_BLOCKS) {
  for (const decl of body.split(";")) {
    const d = decl.match(/^\s*(--[a-z0-9-]+)\s*:\s*(.+?)\s*$/);
    if (d) ALL_TOKENS.set(d[1], d[2]);
  }
}
/** The first :root block only (the base token layer). */
const BASE_TOKENS = new Map<string, string>();
{
  const body = ROOT_BLOCKS[0] ?? "";
  for (const decl of body.split(";")) {
    const d = decl.match(/^\s*(--[a-z0-9-]+)\s*:\s*(.+?)\s*$/);
    if (d) BASE_TOKENS.set(d[1], d[2]);
  }
}

/** Resolve var() references through the token table. */
function resolve(value: string, tokens: Map<string, string>, depth = 0): string {
  if (depth > 10) return value;
  return value.replace(/var\((--[a-z0-9-]+)\)/g, (whole, name: string) =>
    tokens.has(name) ? resolve(tokens.get(name)!, tokens, depth + 1) : whole,
  );
}

test("stylesheet declares the documented design tokens", () => {
  for (const name of [
    "--bg", "--brand", "--light", "--gray-100", "--gray-200",
    "--body", "--foot", "--label", "--edge",
  ]) {
    assert.ok(ALL_TOKENS.has(name), `original token ${name} is missing`);
  }
  for (const name of [
    "--text-strong", "--text-muted", "--surface",
    "--leading-tight", "--tracking-tight", "--ease-out-expo", "--motion-off",
  ]) {
    assert.ok(ALL_TOKENS.has(name), `Phase 5 token ${name} is missing`);
  }
});

test("original token values are unchanged (base :root only)", () => {
  // --edge is deliberately redefined inside a later media query; this asserts
  // the base declaration, which is the one that applies by default.
  const expected = {
    "--bg": "#111",
    "--brand": "#ff3131",
    "--light": "#fcf8ef",
    "--gray-100": "#e4dfd9",
    "--gray-200": "#b2aeab",
    "--body": "clamp(13px, 0.926vw, 18px)",
    "--foot": "clamp(14px, 1.042vw, 20px)",
    "--label": "#ffffffbf",
    "--edge": "40px",
  };
  for (const [name, value] of Object.entries(expected)) {
    assert.equal(BASE_TOKENS.get(name), value, `base ${name} changed`);
  }
});

test("Phase 5 tokens resolve to their exact original literals", () => {
  const expected = {
    "--text-strong": "#fff",
    "--text-muted": "#ffffffbf",
    "--surface": "#111",
    "--leading-tight": "1.2",
    "--tracking-tight": "-0.02em",
    "--ease-out-expo": "cubic-bezier(0.16, 1, 0.3, 1)",
    "--motion-off": "0.01ms",
  };
  for (const [name, value] of Object.entries(expected)) {
    assert.equal(
      resolve(`var(${name})`, ALL_TOKENS),
      value,
      `${name} resolves to the wrong value`,
    );
  }
});

test("no custom property is self-referential", () => {
  for (const [name, value] of ALL_TOKENS) {
    // Guard against the exact bug this phase hit once: a token whose value was
    // rewritten to reference itself, which silently kills the declaration.
    assert.ok(
      !value.includes(`var(${name})`),
      `${name} references itself: ${value}`,
    );
    assert.equal(
      resolve(value, ALL_TOKENS).includes(`var(${name})`),
      false,
      `${name} participates in a reference cycle`,
    );
  }
});

test("every declared token is used, except the four documented ones", () => {
  // --brand, --gray-200, --body and --label were already unused before Phase 5.
  // They are preserved verbatim rather than removed, because they are part of
  // the original token layer and removing them is a separate decision.
  const documentedUnused = new Set(["--brand", "--gray-200", "--body", "--label"]);
  for (const name of ALL_TOKENS.keys()) {
    if (documentedUnused.has(name)) continue;
    const uses = (CSS.match(new RegExp(`var\\(${name}\\)`, "g")) ?? []).length;
    assert.ok(uses > 0, `${name} is declared but never used`);
  }
});

test("keyframe count and names are preserved", () => {
  const names = [...CSS.matchAll(/@keyframes\s+([a-zA-Z0-9_-]+)/g)].map((m) => m[1]);
  assert.equal(names.length, 23, `expected 23 keyframes, found ${names.length}`);
  for (const name of [
    "channel-hover-logo", "channel-hover", "grain-shift", "media-tracking",
    "media-blink", "pj-zoom-in", "nf-static-flare", "nf-bars-in", "nf-jolt",
    "nf-tear", "nw-ticker", "crt-roll", "crt-flicker", "swap-out", "swap-in",
    "cert-in", "cert-out", "sleeve-in", "channel-snow", "channel-blue",
    "channel-out", "channel-in", "foot-out",
  ]) {
    assert.ok(names.includes(name), `keyframe ${name} was lost`);
  }
});

test("every keyframe is referenced by an animation", () => {
  const names = [...CSS.matchAll(/@keyframes\s+([a-zA-Z0-9_-]+)/g)].map((m) => m[1]);
  for (const name of names) {
    const uses = (CSS.match(new RegExp(`\\b${name}\\b`, "g")) ?? []).length;
    assert.ok(uses > 1, `keyframe ${name} is defined but never used`);
  }
});

test("responsive breakpoints are unchanged", () => {
  const queries = [...CSS.matchAll(/@media([^{]+)\{/g)].map((m) => m[1].trim());
  const distinct = new Set(queries);
  assert.equal(distinct.size, 9, `expected 9 distinct media queries, got ${distinct.size}`);
  for (const q of [
    "(max-width: 1024px)", "(max-width: 900px)", "(max-width: 700px)",
    "(min-width: 701px)", "(min-width: 1025px)",
    "(hover: hover)", "(prefers-reduced-motion: reduce)",
  ]) {
    assert.ok(distinct.has(q), `breakpoint ${q} was lost`);
  }
});

test("reduced-motion handling is preserved", () => {
  const blocks = CSS.match(/@media \(prefers-reduced-motion: reduce\)/g) ?? [];
  assert.ok(blocks.length >= 5, `expected >=5 reduced-motion blocks, got ${blocks.length}`);
  assert.ok(
    CSS.includes("var(--motion-off)"),
    "reduced-motion should reset durations through --motion-off",
  );
});

test("section banners are present and in ascending order", () => {
  // Look only inside banner comments, so CSS values cannot be mistaken for
  // section numbers. A banner is a line of 74 '=' followed by the title line.
  const banners = [...CSS.matchAll(/\/\* ={74}\n([^\n]*)\n/g)].map((m) => m[1].trim());
  const nums = banners
    .map((line) => line.match(/^(\d{1,2})\s+\S/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => Number(m[1]));
  assert.equal(nums.length, 17, `expected 17 section banners (0-16), got ${nums.length}`);
  for (let i = 1; i < nums.length; i++) {
    assert.ok(nums[i] >= nums[i - 1], `section ${nums[i]} appears before ${nums[i - 1]}`);
  }
});

test("the font variable classes are still declared", () => {
  // These define --font-*, which src/lib/wear.ts and NewsWatchScene3D read at
  // runtime. Removing them silently drops the site to fallback fonts.
  for (const cls of ["neuemontreal", "mono", "display", "bit"]) {
    const pattern = "\\." + cls + "_[A-Za-z0-9]+-module__[A-Za-z0-9_-]+__variable\\s*\\{";
    assert.match(CSS, new RegExp(pattern), `variable class for ${cls} is missing`);
  }
  // Match real at-rules only: a comment in this file mentions "@font-face".
  const fontFaces = [...CSS.matchAll(/@font-face\s*\{/g)].length;
  assert.equal(fontFaces, 8, "expected 8 @font-face blocks");
});

test("stylesheet size stays within the documented range", () => {
  const lines = CSS.split("\n").length;
  // Phase 5 grew the file with comments and tokens; a wild jump means something
  // structural happened that should be reviewed deliberately.
  assert.ok(lines > 2700 && lines < 3300, `unexpected stylesheet size: ${lines} lines`);
});
