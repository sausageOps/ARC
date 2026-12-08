/**
 * Content validation for src/data/site-data.json.
 *
 * These are STRUCTURAL tests: they assert the shape, types and cross-references
 * of the content model. They are the guardrail that stops a future content edit
 * from silently breaking a page.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { repoPath, loadSiteData, isExternalUrl } from "./helpers.ts";

const data = loadSiteData();

// ---------------------------------------------------------------------------
// 1. Valid JSON + top-level shape
// ---------------------------------------------------------------------------

test("site-data.json is syntactically valid JSON", () => {
  const raw = readFileSync(repoPath("src", "data", "site-data.json"), "utf8");
  assert.doesNotThrow(() => JSON.parse(raw), "must parse as JSON");
  assert.ok(raw.length > 0, "file must not be empty");
});

test("top-level keys are exactly the four expected sections", () => {
  assert.deepEqual(
    Object.keys(data).sort(),
    ["home", "newsWatch", "profile", "work"],
    "top-level shape changed — update the content tests deliberately",
  );
});

// ---------------------------------------------------------------------------
// 2. home.projects
// ---------------------------------------------------------------------------

test("home.projects is a non-empty array with required fields", () => {
  const projects = data.home?.projects;
  assert.ok(Array.isArray(projects), "home.projects must be an array");
  assert.ok(projects.length > 0, "must contain at least one project");

  for (const [i, p] of projects.entries()) {
    const where = `home.projects[${i}]`;
    assert.equal(typeof p.slug, "string", `${where}.slug must be a string`);
    assert.ok(p.slug.length > 0, `${where}.slug must not be empty`);
    assert.equal(typeof p.title, "string", `${where}.title must be a string`);
    assert.equal(typeof p.discipline, "string", `${where}.discipline must be a string`);
    assert.equal(typeof p.description, "string", `${where}.description must be a string`);
    assert.equal(typeof p.year, "number", `${where}.year must be a number`);
    assert.ok(Number.isInteger(p.year), `${where}.year must be an integer`);

    // cover + sleeve are media descriptors
    for (const key of ["cover", "sleeve"] as const) {
      const m = p[key];
      assert.ok(m && typeof m === "object", `${where}.${key} must be an object`);
      assert.ok(["image", "video"].includes(m.kind), `${where}.${key}.kind must be image|video`);
      assert.equal(typeof m.src, "string", `${where}.${key}.src must be a string`);
      assert.ok(m.src.startsWith("/"), `${where}.${key}.src must be a site-absolute path`);
      assert.equal(typeof m.width, "number", `${where}.${key}.width must be a number`);
      assert.equal(typeof m.height, "number", `${where}.${key}.height must be a number`);
      assert.ok(m.width > 0 && m.height > 0, `${where}.${key} dimensions must be positive`);
    }
  }
});

test("every home project slug has a matching work detail entry", () => {
  for (const p of data.home.projects) {
    assert.ok(
      Object.hasOwn(data.work, p.slug),
      `home project "${p.slug}" has no corresponding work.${p.slug} entry`,
    );
  }
});

test("every work entry appears in home.projects (navigation completeness)", () => {
  const homeSlugs = new Set(data.home.projects.map((p: any) => p.slug));
  for (const slug of Object.keys(data.work)) {
    assert.ok(homeSlugs.has(slug), `work.${slug} is not listed in home.projects`);
  }
});

test("home project slugs are unique", () => {
  const slugs = data.home.projects.map((p: any) => p.slug);
  assert.equal(new Set(slugs).size, slugs.length, "duplicate project slug(s) found");
});

// ---------------------------------------------------------------------------
// 3. work detail entries
// ---------------------------------------------------------------------------

const WORK_REQUIRED = [
  "title", "client", "year", "services", "results",
  "description", "summary", "url", "slides", "sections", "next", "seoDescription",
];

test("each work entry has all required fields with correct types", () => {
  for (const [slug, w] of Object.entries<any>(data.work)) {
    const where = `work.${slug}`;
    for (const field of WORK_REQUIRED) {
      assert.ok(Object.hasOwn(w, field), `${where} is missing required field "${field}"`);
    }
    assert.equal(typeof w.title, "string", `${where}.title must be a string`);
    assert.equal(typeof w.client, "string", `${where}.client must be a string`);
    assert.equal(typeof w.year, "number", `${where}.year must be a number`);
    assert.ok(Array.isArray(w.services), `${where}.services must be an array`);
    assert.ok(Array.isArray(w.results), `${where}.results must be an array`);
    assert.equal(typeof w.description, "string", `${where}.description must be a string`);
    assert.equal(typeof w.summary, "string", `${where}.summary must be a string`);
    assert.equal(typeof w.seoDescription, "string", `${where}.seoDescription must be a string`);
    assert.ok(Array.isArray(w.slides), `${where}.slides must be an array`);
    assert.ok(w.slides.length > 0, `${where}.slides must not be empty`);
    assert.ok(Array.isArray(w.sections), `${where}.sections must be an array`);
  }
});

test("work.next references a real project and is not self-referential", () => {
  for (const [slug, w] of Object.entries<any>(data.work)) {
    const next = w.next;
    assert.ok(next && typeof next === "object", `work.${slug}.next must be an object`);
    assert.equal(typeof next.slug, "string", `work.${slug}.next.slug must be a string`);
    assert.ok(
      Object.hasOwn(data.work, next.slug),
      `work.${slug}.next -> "${next.slug}" does not exist`,
    );
    assert.notEqual(next.slug, slug, `work.${slug}.next must not point at itself`);
  }
});

test("work.next forms a closed cycle covering every project (next-chain integrity)", () => {
  // Follow the next pointers from any start; must return to start and visit all.
  const start = Object.keys(data.work)[0];
  const seen: string[] = [];
  let cur = start;
  for (let i = 0; i < Object.keys(data.work).length + 1; i++) {
    if (seen.includes(cur)) break;
    seen.push(cur);
    cur = data.work[cur].next.slug;
  }
  assert.equal(cur, start, "the next-chain must cycle back to its start");
  assert.equal(
    seen.length,
    Object.keys(data.work).length,
    "the next-chain must visit every project exactly once before repeating",
  );
});

test("work slides have valid media descriptors", () => {
  for (const [slug, w] of Object.entries<any>(data.work)) {
    for (const [i, s] of w.slides.entries()) {
      const where = `work.${slug}.slides[${i}]`;
      assert.ok(["image", "video"].includes(s.kind), `${where}.kind must be image|video`);
      assert.equal(typeof s.src, "string", `${where}.src must be a string`);
      assert.ok(s.src.startsWith("/"), `${where}.src must be site-absolute`);
      if (s.kind === "image") {
        assert.equal(typeof s.width, "number", `${where}.width must be a number`);
        assert.equal(typeof s.height, "number", `${where}.height must be a number`);
        assert.ok(s.width > 0 && s.height > 0, `${where} dimensions must be positive`);
      }
    }
  }
});

test("work sections have a unique key and a numeric anchor within the slide range", () => {
  for (const [slug, w] of Object.entries<any>(data.work)) {
    const keys = new Set<string>();
    for (const [i, sec] of w.sections.entries()) {
      const where = `work.${slug}.sections[${i}]`;
      assert.equal(typeof sec.key, "string", `${where}.key must be a string`);
      assert.ok(!keys.has(sec.key), `${where}.key "${sec.key}" is duplicated`);
      keys.add(sec.key);
      assert.equal(typeof sec.at, "number", `${where}.at must be a number`);
      assert.ok(Number.isInteger(sec.at), `${where}.at must be an integer`);
      // `at` is an anchor, not a strict index: ProjectClient also renders
      // sections whose `at >= slides.length` AFTER the slide run (line ~610),
      // so the valid range is inclusive of slides.length (trailing sections).
      assert.ok(
        Number.isInteger(sec.at) && sec.at >= 0 && sec.at <= w.slides.length,
        `${where}.at (${sec.at}) must be within 0..${w.slides.length} ` +
          `(slides.length is allowed for a trailing section)`,
      );
      assert.ok(Array.isArray(sec.body), `${where}.body must be an array`);
    }
  }
});

// ---------------------------------------------------------------------------
// 4. profile
// ---------------------------------------------------------------------------

test("profile.about has the required fields with correct types", () => {
  const a = data.profile?.about;
  assert.ok(a && typeof a === "object", "profile.about must be an object");
  for (const field of [
    "intro", "engagements", "achievements", "socials",
    "history", "currently", "date", "availability", "portrait",
  ]) {
    assert.ok(Object.hasOwn(a, field), `profile.about is missing "${field}"`);
  }
  assert.equal(typeof a.intro, "string", "intro must be a string");
  assert.ok(a.intro.length > 0, "intro must not be empty");
  assert.equal(typeof a.availability, "string", "availability must be a string");
  assert.equal(typeof a.date, "string", "date must be a string");
  for (const k of ["engagements", "achievements", "socials", "history", "currently"]) {
    assert.ok(Array.isArray(a[k]), `${k} must be an array`);
  }
});

test("profile social links are well-formed and external ones are https", () => {
  for (const [i, s] of data.profile.about.socials.entries()) {
    assert.equal(typeof s.label, "string", `socials[${i}].label must be a string`);
    assert.ok(s.label.length > 0, `socials[${i}].label must not be empty`);
    assert.equal(typeof s.href, "string", `socials[${i}].href must be a string`);
    // Allowed schemes, matching what the profile page actually renders:
    //   https://  external profile
    //   mailto:   contact link
    //   tel:      phone link
    //   /         site-relative
    const isMailto = /^mailto:[^\s@]+@[^\s@]+$/i.test(s.href);
    const isTel = /^tel:[+\d\s()-]+$/i.test(s.href);
    if (isExternalUrl(s.href)) {
      assert.ok(
        s.href.startsWith("https://"),
        `socials[${i}].href must use https, got ${s.href}`,
      );
    } else if (isMailto || isTel) {
      assert.ok(true, "valid contact scheme");
    } else {
      assert.ok(
        s.href.startsWith("/"),
        `socials[${i}].href must be https, mailto:, tel: or site-relative; got ${s.href}`,
      );
    }
  }
});

test("profile portrait is a valid image descriptor", () => {
  const p = data.profile.about.portrait;
  assert.ok(p && typeof p === "object", "portrait must be an object");
  assert.equal(typeof p.src, "string", "portrait.src must be a string");
  assert.ok(p.src.startsWith("/"), "portrait.src must be site-absolute");
  assert.equal(typeof p.alt, "string", "portrait.alt must be a string");
  assert.ok(p.alt.length > 0, "portrait.alt must not be empty (accessibility)");
});

// ---------------------------------------------------------------------------
// 5. newsWatch
// ---------------------------------------------------------------------------

test("newsWatch has pictures, headlines and a valid duration", () => {
  const nw = data.newsWatch;
  assert.ok(nw && typeof nw === "object", "newsWatch must be an object");
  assert.ok(Array.isArray(nw.pictures), "newsWatch.pictures must be an array");
  assert.ok(nw.pictures.length > 0, "pictures must not be empty");
  assert.ok(Array.isArray(nw.headlines), "newsWatch.headlines must be an array");
  assert.ok(nw.headlines.length > 0, "headlines must not be empty");
  assert.equal(typeof nw.animationDuration, "string", "animationDuration must be a string");
  assert.match(
    nw.animationDuration,
    /^\d+(\.\d+)?s$/,
    "animationDuration must look like '118.6s'",
  );
});

test("newsWatch pictures are valid, sized and captioned", () => {
  for (const [i, p] of data.newsWatch.pictures.entries()) {
    const where = `newsWatch.pictures[${i}]`;
    assert.equal(typeof p.src, "string", `${where}.src must be a string`);
    assert.ok(p.src.startsWith("/"), `${where}.src must be site-absolute`);
    assert.equal(typeof p.width, "number", `${where}.width must be a number`);
    assert.equal(typeof p.height, "number", `${where}.height must be a number`);
    assert.ok(p.width > 0 && p.height > 0, `${where} dimensions must be positive`);
    assert.equal(typeof p.title, "string", `${where}.title must be a string`);
    assert.ok(p.title.length > 0, `${where}.title must not be empty`);
  }
});

test("newsWatch headline entries are non-empty strings", () => {
  for (const [i, h] of data.newsWatch.headlines.entries()) {
    assert.equal(typeof h, "string", `headlines[${i}] must be a string`);
    assert.ok(h.trim().length > 0, `headlines[${i}] must not be blank`);
  }
});

// ---------------------------------------------------------------------------
// 6. No broken content references / no duplicate declarations
// ---------------------------------------------------------------------------

test("no blank strings outside the fields documented as optional", () => {
  // `alt` is typed `alt?: string` in content.ts and rendered as alt={m.alt || ""},
  // so a blank alt is equivalent to "no alt" (decorative image) — legitimate.
  // `newsWatch.pictures[].slug` is not read by any renderer and is blank for
  // images that belong to no project. Both are recorded in the Phase 3 report
  // as deliberate tolerances rather than silently skipped.
  const ALLOWED_BLANK = /\.(alt|slug)$/;
  const problems: string[] = [];
  const walk = (node: any, path: string) => {
    if (typeof node === "string") {
      if (node.trim() === "" && !ALLOWED_BLANK.test(path)) {
        problems.push(`blank string at ${path}`);
      }
    } else if (Array.isArray(node)) {
      node.forEach((v, i) => walk(v, `${path}[${i}]`));
    } else if (node && typeof node === "object") {
      for (const [k, v] of Object.entries(node)) walk(v, `${path}.${k}`);
    }
  };
  walk(data, "site-data");
  assert.deepEqual(problems, [], "unexpected blank content values");

  // The optional fields must be blank ONLY where genuinely optional:
  // a picture with a blank slug must still have a title (i.e. it is captioned).
  for (const [i, p] of data.newsWatch.pictures.entries()) {
    if (typeof p.slug === "string" && p.slug === "") {
      assert.ok(
        typeof p.title === "string" && p.title.length > 0,
        `newsWatch.pictures[${i}] has no slug and no title`,
      );
    }
  }
});

test("project titles are unique across home.projects", () => {
  const titles = data.home.projects.map((p: any) => p.title);
  assert.equal(new Set(titles).size, titles.length, "duplicate project title(s)");
});

test("no duplicated headline entries", () => {
  const h = data.newsWatch.headlines;
  assert.equal(new Set(h).size, h.length, "duplicate headline(s) found");
});

test("work services is non-empty; results may be empty but must be well-typed", () => {
  // services always render. results are conditionally rendered
  // (`{results.length > 0 && <MetaGroup .../>}` in ProjectClient), so an empty
  // results array is a legitimate content state, not a defect.
  for (const [slug, w] of Object.entries<any>(data.work)) {
    assert.ok(w.services.length > 0, `work.${slug}.services must not be empty`);
    for (const field of ["services", "results"] as const) {
      assert.ok(Array.isArray(w[field]), `work.${slug}.${field} must be an array`);
      for (const v of w[field]) {
        assert.equal(typeof v, "string", `work.${slug}.${field} entries must be strings`);
        assert.ok(v.length > 0, `work.${slug}.${field} must not contain blank entries`);
      }
    }
  }
});

test("every declared image dimension is a positive integer", () => {
  // Walk the tree looking for {width,height} pairs and validate them.
  const problems: string[] = [];
  const walk = (node: any, path: string) => {
    if (Array.isArray(node)) {
      node.forEach((v, i) => walk(v, `${path}[${i}]`));
    } else if (node && typeof node === "object") {
      if (Object.hasOwn(node, "width") || Object.hasOwn(node, "height")) {
        if (!Number.isInteger(node.width) || node.width <= 0) {
          problems.push(`${path}.width is not a positive integer (${node.width})`);
        }
        if (!Number.isInteger(node.height) || node.height <= 0) {
          problems.push(`${path}.height is not a positive integer (${node.height})`);
        }
      }
      for (const [k, v] of Object.entries(node)) walk(v, `${path}.${k}`);
    }
  };
  walk(data, "site-data");
  assert.deepEqual(problems, [], "invalid dimension metadata found");
});
