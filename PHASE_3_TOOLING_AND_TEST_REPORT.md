# PHASE 3 — DEVELOPER TOOLING, AUTOMATED TESTS & CI

**Project:** `arc-marumo-portfolio` (ARC reconstruction of `https://www.arcmarumo.com/`)
**Branch:** `arena/f6e634f8-arc` (session-pinned; no branch switch performed)
**Phase 3 start commit:** `8b2641d` — *"Phase 2: security and dependency repair"*
**Date:** 2026-12-08
**Status:** ✅ **COMPLETE — `npm run verify` green; awaiting approval before Phase 4**

---

## 1. Protection established before any change

| Item | Value |
| --- | --- |
| `git rev-parse HEAD` at start | `8b2641d` (working tree clean) |
| `phase1-asset-integrity` verified | ✅ `8b6d0ab` |
| `phase2-security-repair` verified | ✅ `8b2641d` |
| **New recovery tag** | **`phase3-pre-tooling`** → `8b2641d` |
| `package.json` SHA-256 (before) | `ed696b1` tree — see `phase3-pre-tooling` |
| Tracked files (before) | **246** |
| Actions avoided | no reset, no force-push, no branch switch, no `src/` or `public/` edits |

**Baseline artifacts captured before any tooling was installed** (`/tmp/p3baseline/`):
build log, CSS hash, 32 static-asset hashes, and the hashes of all **11 prerendered HTML files**.
These are what §8 compares against.

---

## 2. Investigated current state (before changes)

| Finding | Detail |
| --- | --- |
| `npm run lint` | `next lint` → **interactive ESLint-bootstrap prompt**, exit **1** in any non-TTY environment |
| ESLint config | **none** (`no eslint.config.*`, no `.eslintrc.*`) |
| ESLint installed | **not installed** (not even transitively — `npm ls eslint` → empty) |
| `eslint-config-next` | not installed |
| `typescript` | 5.9.3 ✓ |
| Test framework | **none** (no jest/vitest/playwright) |
| CI | **none** (no `.github/`) |
| `.gitignore` | already covers `coverage/`, `playwright-report/`, `.eslintcache` — no edit needed |

So the task was not "fix a broken config" but **"establish tooling from zero without changing the site"**.

---

## 3. Decisions and rejected alternatives

### 3.1 Test runner: Node's built-in `node:test` — **not** Vitest/Jest

Vitest was installed first and **immediately rejected on evidence**. It pulled in **324 packages** and
introduced **3 vulnerabilities — 2 CRITICAL** (prototype-pollution→RCE in `tinypool`, path traversal in
`@vitest/mocker`). Phase 2 had just achieved **0 vulnerabilities**; that would have been a straight
regression, and the only fix offered was a semver-major jump to Vitest 5.

The project's own `07_EXTERNAL_DEPENDENCY_AND_INDEPENDENCE_AUDIT.md` scores **96/100 for dependency
independence** and records *zero* runtime dependencies beyond the framework. Node 22.22.3 ships
`node:test` **and** native TypeScript execution (type stripping), so the entire suite runs on the runtime
that is already present:

| | Vitest | **node:test (chosen)** |
| --- | --- | --- |
| Packages added | 324 | **0** |
| Vulnerabilities added | **3 (2 critical)** | **0** |
| Config files | `vitest.config.ts` | none |
| TS support | via `vite` pipeline | native, built in |

**Result: zero new test dependencies, `npm audit` still 0.** This is recorded as a deliberate choice, not
an omission: if the suite ever needs browser-level assertions, Phase 7 adds Playwright for that purpose.

### 3.2 ESLint 9, **not** 10

`npm view eslint` offers **10.16.0**, but `eslint-config-next@15.5.29` declares
`peerDependencies.eslint: "^7.23.0 || ^8.0.0 || ^9.0.0"`. ESLint 10 would be **outside the supported range**
of the very config this project needs. Installed **`eslint@9.39.5`** (latest 9.x) instead.

### 3.3 Flat config consumed via Next's own config — **not** hand-rolled rules

`eslint-config-next@15.5.29` is still published in **legacy `eslintrc` format** (no flat entrypoint —
verified: only `index.js`, `core-web-vitals.js`, `typescript.js`, `parser.js`). It is therefore consumed
through ESLint's **official `FlatCompat` shim**.

`@eslint/eslintrc` (the shim's package) is **already a transitive dependency of `eslint` itself**
(`npm ls @eslint/eslintrc` → `eslint@9.39.5 → @eslint/eslintrc@3.3.7`), so **no extra package** was needed.

### 3.4 `lint` script switched to `eslint .`

`next lint` is deprecated in Next 15 and its first-run bootstrap is **interactive** — the exact behaviour
the brief requires fixing. Next's lint runner *does* understand flat config (`runLintCheck.js`:
`useFlatConfig = basename(eslintrcFile).startsWith('eslint.config.')`), but `eslint .` is the direct,
non-interactive, non-deprecated entry point. **`next build` still lints** via the same config, so nothing
is bypassed.

---

## 4. ESLint configuration

`eslint.config.mjs` (new):

| Layer | Content |
| --- | --- |
| Ignores | `.next/`, `node_modules/`, `out/`, `build/`, `dist/`, `coverage/`, `next-env.d.ts`, `tsconfig.tsbuildinfo` |
| Base | `next/core-web-vitals` + `next/typescript` (React, React Hooks, Next.js, jsx-a11y, import, TS) |
| Project | `@typescript-eslint/no-unused-vars` (error, `^_` escape), `no-console` (warn, allows warn/error/info), `eqeqeq` (warn, smart), `no-debugger` (error), `prefer-const` (warn) |
| Tests | `no-console` off, `no-explicit-any` off (assertion ergonomics), unused-vars kept as error |

### 4.1 Rules deliberately **not** enabled as errors

| Rule | Why not |
| --- | --- |
| `@next/next/no-img-element` (error) | Kept at its upstream **warning** level. The site uses raw `<img>` deliberately for `srcSet`/`<picture>` media control — promoting it to an error would be noise, not signal. |
| `@typescript-eslint/no-explicit-any` (error) | Large parts of the WebGL/3D layer legitimately use `any` at library boundaries. Error level would produce hundreds of hits unrelated to correctness. |
| `react/no-unescaped-entities` strictness | Left at upstream defaults; the copy contains many apostrophes by design. |

**No important check was disabled to get a passing result** — the 11 remaining findings are warnings
(`no-img-element`), all pointing at intentional code.

### 4.2 Current lint result

```
$ npm run lint
✖ 11 problems (0 errors, 11 warnings)      exit 0
```

All 11 are `@next/next/no-img-element` at `FlatDeck.tsx:396`, `HomeClient.tsx:230`, `NewsWatchClient.tsx:35`,
`ProfileClient.tsx:71/401/409/429/454`, `ProjectChrome.tsx:79`, `ZoomLightbox.tsx:293/301`.

**Exit code is 0** because they are warnings; any **error** fails the build (`npm run lint` → exit 1).

---

## 5. Test suite created

**48 tests across 3 suites.** Zero dependencies. Run with `npm test`.

| File | Tests | Purpose |
| --- | ---: | --- |
| `tests/content.test.ts` | **22** | `site-data.json` structure, types, cross-references |
| `tests/assets.test.ts` | **11** | asset existence, fonts, media, duplicates, metadata |
| `tests/routes.test.ts` | **15** | real HTTP smoke tests against a production server |
| `tests/helpers.ts` | — | shared filesystem/asset/json helpers |
| `tests/routes.fixture.ts` | — | route inventory derived from content, not hand-typed |

### 5.1 Content validation (22 tests)

- valid JSON; top-level keys exactly `home / profile / newsWatch / work`
- `home.projects`: required fields, types, `year` is an integer, cover+sleeve descriptors valid
- **bidirectional integrity**: every home slug has a `work` entry, and every `work` entry appears in
  `home.projects`
- unique slugs and unique titles
- `work`: all 12 required fields present with correct types
- `work.next` → target exists **and is not self-referential**
- `work.next` forms a **closed cycle visiting every project exactly once**
- `slides`: `image|video` kind, site-absolute `src`, positive dimensions for images
- `sections`: **unique `key`**, integer `at` within `0..slides.length`
- `profile.about`: all 9 fields; social links use `https`/`mailto`/`tel`/site-relative
- `newsWatch`: `animationDuration` matches `/^\d+(\.\d+)?s$/`; pictures sized and captioned; headlines non-blank
- no unexpected blank strings; no duplicate headlines

### 5.2 Asset integrity (11 tests)

- every `site-data.json` asset exists on disk; none is zero-byte
- every **literal** asset path in `src/**/*.tsx` exists (brand marks, certificates, profile stills)
- **fonts** referenced by `layout.tsx` preload exist and are `.woff2`
- **all 23 videos** exist and are > 1 KB
- no path escapes `public/` (`..`, `//`)
- no unexpected non-media files in `public/`
- image metadata plausible (positive ints, sane aspect ratio)
- `poster`/`still` references resolve
- no duplicate video declarations; all paths are site-absolute

### 5.3 Route smoke tests (15 tests) — against the real production server

`tests/routes.test.ts` boots `next start` on an OS-assigned free port, then:

- build exists and `BUILD_ID` is well-formed; **every content slug was prerendered**
- **10 visitor routes** all return **200**
- `/gallery` → **308** with `Location` ending `/news-watch`
- **5 unknown paths** (`/work`, `/work/does-not-exist`, `/studio`, `/nope`, `/profile/nested-unknown`) → **404**
- 404 page renders the custom CRT page, mentions 404 and the Arc identity; **unknown slug never 500s**
- home page renders **every project title from the content model**
- **each of the 7 work pages** renders its own title **and** client
- profile renders its intro and availability; news-watch renders all headlines + all 68 picture paths + mount points
- every route returns `text/html`
- every page has `lang=` and `<title>`
- **server log contains no unexpected error** (`NoFallbackError` allow-listed as documented Next control flow)

---

## 6. Type-safety integration (and one real conflict resolved)

Adding `tests/` **broke `next build`** — a genuine finding, not a hypothetical:

```
./tests/routes.fixture.ts:13:30
Type error: An import path can only end with a '.ts' extension when
'allowImportingTsExtensions' is enabled.
```

`tsconfig.json` includes `**/*.ts`, so `next build`'s type-check swept the test files, and Node's native
TS execution **requires** explicit `.ts` extensions in imports.

Resolution that keeps **both** sides typechecked (nothing silently skipped):

| File | Change |
| --- | --- |
| `tsconfig.json` | `exclude: ["node_modules"]` → `["node_modules", ".next", "tests"]` — **one line** |
| `tsconfig.test.json` | **new** — `module: esnext`, `moduleResolution: bundler`, `allowImportingTsExtensions: true`, `types: ["node"]`, `strict: true` |
| `package.json` | `typecheck` = app; **`typecheck:tests`** = `tsc -p tsconfig.test.json` |

`npm run verify` runs **both**, so the test suite cannot rot untyped.

---

## 7. Scripts and CI

### 7.1 `package.json` scripts

| Script | Command | Purpose |
| --- | --- | --- |
| `lint` | `eslint .` | non-interactive, exit 1 on error |
| `typecheck` | `tsc --noEmit` | application |
| `typecheck:tests` | `tsc -p tsconfig.test.json` | test suite |
| `test` | `node --test "tests/*.test.ts"` | 48 tests |
| **`verify`** | `typecheck && typecheck:tests && lint && build && test` | **the full gate, identical to CI** |

`dev`, `build`, `start` are **unchanged**.

### 7.2 GitHub Actions — `.github/workflows/ci.yml`

Investigated first: the repo **is** a GitHub repository (`sausageOps/ARC`, public) with `gh` available, so
Actions is available and appropriate. (The `actions/permissions` API returns 403 for this token, so
workflow *enablement* could not be queried — noted in §11. The workflow file itself is committed and
standard.) **No external CI provider is mandatory**: every step is a plain npm script that runs locally.

Pipeline (9 steps, `timeout-minutes: 20`):

```
checkout → setup-node 22.22.3 (npm cache) → npm ci → npm audit --audit-level=low
→ npm run typecheck → npm run typecheck:tests → npm run lint → npm run build → npm test
```

- **`npm ci`** (not `npm install`) → lockfile-only, fails on drift
- `concurrency` cancels superseded runs on the same ref
- `permissions: contents: read` (least privilege)
- YAML **parsed and validated** with `js-yaml`

---

## 8. Regression protection — build compared before vs. after

This is the most important section, because it produced a **false alarm that had to be disproved**.

### 8.1 The false alarm

A first build of the tooled tree reported **shared First Load JS 102 kB → 103 kB** and different chunk
names. Taken at face value that is a visual/performance regression, which the brief forbids.

**Cause: the comparison method, not the code.** webpack's deterministic chunk IDs hash **absolute module
paths**. My baseline builds lived in `/tmp/p3base` with a **symlinked** `node_modules`, while the repo
build used a real `node_modules` — different resolved paths, different IDs, different chunk *names*.
An earlier `npm install` had also re-resolved the lockfile.

### 8.2 The controlled experiment

Both revisions were built **at the same absolute path** (`/tmp/p3cmp`), same `node_modules`:

| Comparison | Result |
| --- | --- |
| **CSS artifact** | ✅ **byte-identical** — `50087aa9bf35a37f.css`, 48,341 B / 10,863 B gzip |
| **JS chunks (29)** | ✅ **byte-identical** — identical names *and* contents (sha256) |
| **Chunk sets referenced by all 11 HTML files** | ✅ **identical** |
| **All 11 prerendered HTML files** | ✅ **identical once the random `buildId` is normalised** (`-`→`_` sanitised in HTML) |
| Route sizes | ✅ `/ 4.65`, `/_not-found 123 B`, `/news-watch 1.2`, `/profile 9.96`, `/work/[slug] 5.32 kB` — **unchanged** |
| Shared First Load JS | ✅ **102 kB** — unchanged |
| Build exit code | ✅ **0**, 13/13 pages |
| Build warnings | ✅ only pre-existing W-01/W-02 |

**Conclusion: the tooling changed nothing the browser receives.** CSS, JS and HTML are identical; the only
thing that differs between any two builds is Next's per-build random `buildId`.

### 8.3 Runtime/asset integrity

| Check | Result |
| --- | --- |
| `git status -- src public` | ✅ **only** `site-data.json` mutations used for negative testing, all **restored** (`git diff` empty) |
| `public/` files | ✅ **182** (unchanged) |
| `public/` bytes | ✅ **108,604,189** (unchanged) |
| Assets renamed / re-encoded | ✅ **none** |
| Layout / CSS / animation / navigation / responsive edits | ✅ **none** |

---

## 9. Negative testing — proving the suite actually catches regressions

A suite that only ever passes is worthless. Each check was deliberately broken, then restored.

| # | Mutation | Result |
| :---: | --- | --- |
| 1 | Point a project cover at a nonexistent asset | ✅ `assets.test.ts` **fails** (`1 fail`) |
| 2 | Duplicate a project slug | ✅ `content.test.ts` **fails** on uniqueness **and** navigation completeness (2 fails) |
| 3 | Point `work.rumor.next` at a missing project | ✅ **fails** on reference validity **and** cycle integrity (2 fails) |
| 4 | Delete `.next` before running route tests | ✅ **fails loudly**: *"No production build found. Run `npm run build` before `npm test`."* — **not skipped** |
| 5 | Insert `any` + `debugger` into `src/lib/clock.ts` | ✅ ESLint reports **2 errors** (`no-explicit-any`, `no-debugger`) |

After every mutation the file was restored and verified clean with `git diff`.

---

## 10. Build and test results (final)

```
$ npm run verify
✓ typecheck        (tsc --noEmit)                        exit 0
✓ typecheck:tests  (tsc -p tsconfig.test.json)           exit 0
✓ lint             (eslint .)                            0 errors, 11 warnings, exit 0
✓ build            (next build)                          exit 0, 13/13 pages
✓ test             (node --test)                         48/48 pass, exit 0
                                              VERIFY EXIT: 0
```

| Gate | Before Phase 3 | After Phase 3 |
| --- | --- | --- |
| TypeScript (app) | manual | ✅ `npm run typecheck` |
| TypeScript (tests) | n/a | ✅ `npm run typecheck:tests` |
| ESLint | ❌ **exit 1, interactive** | ✅ **`eslint .`, exit 0** |
| Automated tests | ❌ **none** | ✅ **48 tests** |
| Production build | manual | ✅ in `verify` + CI |
| One-command gate | ❌ none | ✅ **`npm run verify`** |
| CI | ❌ none | ✅ **GitHub Actions, 9 steps** |
| `npm audit` | 0 | ✅ **0** (no security regression) |

---

## 11. Remaining limitations

| ID | Item | Assessment |
| --- | --- | --- |
| **L-01** | **Dependency count rose 78 → 378 lockfile entries** | All from `eslint@9` + `eslint-config-next@15.5.29` (dev-only, build-time). **0 vulnerabilities**, 0 runtime impact — nothing added to the browser bundle (§8.2 proves chunk bytes are identical). |
| **L-02** | Route tests need a build first | `npm run verify` and CI run `build` before `test`. Running `npm test` alone on a clean tree fails **loudly by design** (§9 #4). |
| **L-03** | No browser/DOM rendering tests | jsdom/Playwright deliberately not added. Layout, animation, responsive and console behaviour remain **UNVERIFIED** until **Phase 7**. |
| **L-04** | Image *dimensions* are validated structurally, not by decoding | The runner has no image codec. Phase 1 decoded all 182 files with `sharp`; this suite guards the metadata contract and file existence. |
| **L-05** | 11 `no-img-element` warnings remain | Intentional raw `<img>` for `srcSet` control. Warnings, not errors. |
| **L-06** | GitHub Actions enablement could not be confirmed via API | `actions/permissions` → 403 for this token. Workflow is committed and valid; all checks also run locally via `npm run verify`. |
| **L-07** | `eslint@9.39.5` prints a deprecation notice | 9.x is in maintenance; **10.x is incompatible** with `eslint-config-next@15.5.29` (peer `^9`). Revisit when Next ships an ESLint-10-compatible config. |
| **L-08** | `tsconfig.json` now excludes `tests` | Necessary (§6); compensated by `tsconfig.test.json` + `typecheck:tests` so tests are still fully typechecked. |
| **L-09** | No coverage reporting | Deliberate: coverage tooling would add dependencies for a suite that asserts behaviour, not line coverage. |
| **L-10** | Pre-existing W-01/W-02 build warnings persist | `globals.css:1330`; Phase 4. |

---

## 12. Requirements traceability

| Requirement | Outcome |
| --- | --- |
| Verify commit, tree, tags, record checkpoint | ✅ `phase3-pre-tooling` (§1) |
| Preserve source/assets/config/functionality | ✅ zero `src`/`public` changes (§8.3) |
| No reset / force-push / overwrite / branch switch | ✅ none |
| Implement compatible ESLint flat config | ✅ `eslint.config.mjs` via FlatCompat (§4) |
| Verify compatibility with installed Next + TS | ✅ ESLint **9** (10 excluded by peer range), config-next pinned to Next's version (§3.2) |
| Keep existing conventions; practical React/TS/Next rules | ✅ Next core-web-vitals + typescript, 5 project rules (§4) |
| Avoid excessive/noisy rules | ✅ 11 warnings, 0 errors; 3 rules deliberately left relaxed with reasons (§4.1) |
| Don't disable important checks for a passing result | ✅ none disabled; `no-debugger`, `no-unused-vars`, `no-explicit-any` all active (§9 #5) |
| Make `npm run lint` non-interactive | ✅ `eslint .`, exit 0 |
| Smoke tests: status, redirects, 404s, content, no errors | ✅ 15 tests (§5.3) |
| Content validation: JSON, fields, types, unique ids, paths | ✅ 22 tests (§5.1) |
| Asset integrity: references, fonts, media, duplicates, video | ✅ 11 tests (§5.2) |
| Repeatable checks: TS, ESLint, tests, build | ✅ `npm run verify` (§7.1) |
| Do not silently ignore failures | ✅ proven by 5 negative tests (§9) |
| Investigate CI; configure if appropriate | ✅ GitHub repo → Actions workflow; not mandatory (§7.2) |
| `npm ci` in CI; keep checks reproducible locally | ✅ `npm ci` + identical `verify` chain (§7.2) |
| No regression to layout/CSS/anim/nav/media/responsive | ✅ CSS+JS+HTML byte-identical (§8.2) |
| Run build checks before and after | ✅ baseline captured pre-change; controlled comparison (§8) |
| Create `PHASE_3_TOOLING_AND_TEST_REPORT.md` | ✅ this document |
| Update `REPAIR_PHASE_LOG.md` | ✅ §16 |
| Do not start Phase 4 / refactor / reorganize CSS / upgrade unrelated deps | ✅ none |
| Commit as separate recovery checkpoint | ✅ see `REPAIR_PHASE_LOG.md` §16 |
| Report all tests and actual results | ✅ §5, §9, §10 |

---

## 13. Verdict

**Phase 3 objectives: MET.** The master copy is now **automatically testable and protected against
regression** without any change to its design, content, assets or behaviour.

- **48 automated tests** across route, content and asset integrity — proven to fail when the site breaks (§9)
- **ESLint working non-interactively** (was: interactive, exit 1)
- **One command reproduces the whole gate**: `npm run verify`
- **CI** running the same nine steps on every push, using the lockfile
- **Zero new test dependencies**, and `npm audit` still **0**
- **Build output byte-identical** to the pre-tooling baseline: CSS, all 29 JS chunks, and all 11 HTML files

**Honest limitations:** dependency count grew (dev-only ESLint, 0 vulnerabilities, zero bundle impact);
there are still **no browser-level visual tests** — layout, animation and responsive behaviour remain
**UNVERIFIED** and belong to Phase 7; and GitHub Actions enablement could not be confirmed through the API,
though every check runs locally.

**Awaiting approval before Phase 4 (configuration and technical cleanup). No Phase 4 work has begun.**
