import test from "node:test";
import assert from "node:assert/strict";
import { HOME_JEWEL_CASES, resolveHomeJewelCases } from "../src/data/home-jewel-cases.ts";
import type { HomeProject } from "../src/data/content.ts";
import {
  generatePlasticScratchPattern,
  plasticScratchSvgDataUrl,
} from "../src/components/jewel-case/scratch-pattern.ts";
import { loadSiteData, fileExists } from "./helpers.ts";

const siteData = loadSiteData();
const projects = siteData.home.projects as HomeProject[];
const expectedSeeds = [
  2_210_138_699,
  203_435_361,
  300_197_044,
  2_326_458_059,
  2_510_131_479,
  27_182_818,
  1_163_209_186,
];

test("HOME jewel-case config resolves canonical site metadata and original art", () => {
  const cases = resolveHomeJewelCases(projects);
  assert.deepEqual(cases.map((project) => project.slug), [
    "remyshoots",
    "depthfirst",
    "makereign-academy",
    "refresh",
    "scza",
    "rumor",
    "pollen",
  ]);
  assert.equal(HOME_JEWEL_CASES.length, 7);
  assert.deepEqual(HOME_JEWEL_CASES.map((item) => item.scratchSeed), expectedSeeds);

  for (const item of cases) {
    const canonical = projects.find((project) => project.slug === item.slug);
    assert.ok(canonical, `${item.slug} must exist in canonical site data`);
    assert.equal(item.title, canonical.title);
    assert.equal(item.description, canonical.description);
    assert.ok(item.sleeve, `${item.slug} should resolve the original sleeve asset`);
    assert.ok(fileExists(item.sleeve.src), `${item.slug} sleeve image must exist`);
    assert.equal(item.jewelCase.caseArtwork, item.sleeve.src);
    assert.equal(item.jewelCase.cdArtwork, item.sleeve.src);
  }
});

test("project scratch identities are stable, unique, and renderer-independent", () => {
  const cases = resolveHomeJewelCases(projects);
  const first = cases.map(({ slug, jewelCase }) =>
    generatePlasticScratchPattern(slug, jewelCase.scratchSeed),
  );
  const refreshed = cases.map(({ slug, jewelCase }) =>
    generatePlasticScratchPattern(slug, jewelCase.scratchSeed),
  );
  assert.deepEqual(refreshed, first);
  assert.equal(new Set(cases.map((item) => item.jewelCase.scratchSeed)).size, cases.length);
  for (let left = 0; left < first.length; left += 1) {
    for (let right = left + 1; right < first.length; right += 1) {
      assert.notDeepEqual(
        first[left],
        first[right],
        `${cases[left].slug} and ${cases[right].slug} need distinct patterns`,
      );
    }
  }

  const remy = cases[0].jewelCase;
  assert.equal(
    plasticScratchSvgDataUrl("remyshoots", remy.scratchSeed, remy.scratchVariation),
    plasticScratchSvgDataUrl("remyshoots", remy.scratchSeed, remy.scratchVariation),
  );
});

test("optional scratch tuning changes the pattern without changing the seed identity", () => {
  const base = generatePlasticScratchPattern("depthfirst", 203_435_361);
  const adjusted = generatePlasticScratchPattern("depthfirst", 203_435_361, 1024, {
    densityScale: 0.8,
    directionBias: 0.1,
    opacityScale: 1.1,
  });
  assert.notDeepEqual(adjusted, base);
  assert.deepEqual(
    generatePlasticScratchPattern("depthfirst", 203_435_361),
    base,
    "no tuning keeps the approved stable pattern",
  );
});
