# Frontend CSS → Sass + Bootstrap Utilities Refactor — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the hand-maintained stylesheet with a Sass build (`assets/scss/` → `assets/css/app.css`) that pulls in Bootstrap 5's utilities, grid, containers, and helpers only — while preserving every functional, visual, accessibility, motion, and security contract enforced by the test suite.

**Architecture:** `assets/css/app.css` becomes a committed Sass output. Design tokens move from `assets/css/tokens.css` (deleted) into `assets/scss/base/_tokens.scss`. Bootstrap is imported selectively via `assets/scss/vendor/_bootstrap.scss` (no components, no JS). Custom BEM components keep appearance ownership; Bootstrap owns layout utilities. Tests are the gate: the visual test is rewritten to the new contract, then markup/CSS is migrated until green.

**Tech Stack:** Node 22 (v22.23.2), `sass@1.109.0`, `bootstrap@5.3.9`, Node built-in test runner (`node --test`).

**Spec:** `docs/superpowers/specs/2026-12-09-frontend-css-bootstrap-sass-refactor-design.md` (authoritative; read it before starting).

## Global Constraints

- Every `npm`/`node` command must be prefixed with: `export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" && `
- Do **not** commit anything; the user has not asked for commits.
- Work on branch `feat/nepse-screener`; tree is already dirty — never `git checkout`/`restore` existing work.
- `rg` is unavailable; use `grep`/`glob` tools only.
- **Never** add: Bootstrap CDN links, Bootstrap JS, Bootstrap component CSS, Tailwind, bundlers, runtime deps, or committed source maps.
- **Never** use Bootstrap component class names in markup: `alert`, `alert-danger`, `badge`, `btn`, `btn-close`, `btn-danger`, `btn-group`, `btn-link`, `btn-outline-secondary`, `btn-sm`, `card`, `container`, `form-control`, `form-label`, `form-select`, `table`, `table-hover`, `modal`, `dropdown` (exact token match; `c-badge`, `c-table`, `container-fluid` are fine).
- Preserve all user-visible strings, copy, and functional contracts listed in spec §17 exactly.
- `assets/css/tokens.css` values must be copied **verbatim** into SCSS before the file is deleted.
- Add `"pretest"` to package.json only in Task 7.

---

### Task 1: Dev dependencies + npm scripts

**Files:**
- Modify: `package.json`

- [ ] **Step 1:** Edit `package.json` `"scripts"` to exactly:

```json
{
  "dev": "node scripts/dev-server.mjs",
  "build": "npm run build:css",
  "build:css": "sass assets/scss/app.scss assets/css/app.css --style expanded --load-path=node_modules --no-source-map --quiet-deps",
  "watch:css": "sass --watch assets/scss/app.scss assets/css/app.css --style expanded --load-path=node_modules --no-source-map --quiet-deps",
  "test": "node --test tests/*.test.mjs"
}
```

(`dev` and `test` keep current values; no `pretest` yet.)

- [ ] **Step 2:** Install dev dependencies:

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" && npm install --save-dev bootstrap@5.3.9 sass@1.109.0
```

Expected: exit 0, `package.json` gains `bootstrap` + `sass` in `devDependencies`.

- [ ] **Step 3:** Verify toolchain:

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" && npx sass --version && ls node_modules/bootstrap/scss/bootstrap.scss
```

Expected: prints `1.109.0` then the bootstrap file path. (`npm run build:css` will still fail here — `app.scss` doesn't exist until Task 2.)

---

### Task 2: Vendor layer + tokens + first compile (Bootstrap inclusion spike)

**Files:**
- Create: `assets/scss/vendor/_bootstrap-variables.scss`
- Create: `assets/scss/vendor/_bootstrap-maps.scss`
- Create: `assets/scss/vendor/_bootstrap.scss`
- Create: `assets/scss/base/_tokens.scss`
- Create: `assets/scss/app.scss` (temporary minimal version, expanded in Task 3)

- [ ] **Step 1:** Create `assets/scss/vendor/_bootstrap-variables.scss` (no `!default` flags; this file exists only for overrides Bootstrap cannot carry from our token file):

```scss
// Bootstrap variable overrides only. Do not redefine Bootstrap defaults here.
$font-family-sans-serif: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;
$body-bg: var(--bg-surface);
$body-color: var(--text-primary);
$link-color: var(--accent);
```

- [ ] **Step 2:** Create `assets/scss/vendor/_bootstrap-maps.scss`:

```scss
// Project additions to Bootstrap utility maps (extend here, never in node_modules).
// Example: $utilities: map-merge(...); — add only when a needed utility is missing.
```

- [ ] **Step 3:** Create `assets/scss/vendor/_bootstrap.scss` with exactly this import order (selective inclusion — components are excluded by omission):

```scss
@import "bootstrap/scss/functions";
@import "bootstrap-variables";
@import "bootstrap/scss/variables";
@import "bootstrap/scss/variables-dark";
@import "bootstrap-maps";
@import "bootstrap/scss/maps";
@import "bootstrap/scss/mixins";
@import "bootstrap/scss/root";
@import "bootstrap/scss/utilities";
@import "bootstrap/scss/reboot";
@import "bootstrap/scss/containers";
@import "bootstrap/scss/grid";
@import "bootstrap/scss/helpers";
@import "bootstrap/scss/utilities/api";
```

- [ ] **Step 4:** Create `assets/scss/base/_tokens.scss` by copying **verbatim** the `:root { ... }` block and the `[data-bs-theme="dark"] { ... }` block from the current `assets/css/tokens.css` (do not retype; read the source file and paste).

- [ ] **Step 5:** Create minimal `assets/scss/app.scss` (expanded in Task 3):

```scss
@import "base/tokens";
@import "vendor/bootstrap";
```

- [ ] **Step 6:** Compile:

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" && npm run build:css
```

Expected: exit 0, writes `assets/css/app.css` (overwrites the hand-maintained file — intended; git tracks the diff).

- [ ] **Step 7:** Verify inclusion produced required rules and tokens survived:

```bash
for sel in d-flex d-grid row col row-cols-xl-4 visually-hidden; do grep -qE "\.$sel([,{ .:]|$)" assets/css/app.css || echo "MISSING .$sel"; done
for tok in '--font-display: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;' '--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);' '--market-rise: #B02A1E;' '--market-fall: #1C6E4A;' '--market-rise: #EF7263;' '--market-fall: #5FB47E;' '[data-bs-theme="dark"]'; do grep -qF "$tok" assets/css/app.css || echo "MISSING token: $tok"; done
```

Expected: no output (no MISSING lines).

- [ ] **Step 8:** Verify no Bootstrap component CSS leaked in:

```bash
for sel in alert badge btn card form-control form-select table modal dropdown; do grep -qE "(^|[,{ ])\.${sel}([,{ ]|$)" assets/css/app.css && echo "FORBIDDEN .$sel"; done
```

Expected: no output.

---

### Task 3: Port hand-written CSS into the SCSS tree

**Files:**
- Create: `assets/scss/base/_reset.scss`, `assets/scss/base/_accessibility.scss`
- Create: `assets/scss/layout/_container.scss`, `assets/scss/layout/_section.scss`
- Create: `assets/scss/components/_masthead.scss`, `_alert.scss`, `_button.scss`, `_card.scss`, `_dialog.scss`, `_field.scss`, `_toolbar.scss`, `_segmented.scss`, `_table.scss`, `_badge.scss`, `_kpi.scss`, `_live-index.scss`, `_prediction.scss`, `_footer.scss`, `_theme.scss`
- Modify: `assets/scss/app.scss`

Before deleting anything from the current hand-maintained `assets/css/app.css`, first save a reference copy:

```bash
cp assets/css/app.css /tmp/app-reference.css
```

- [ ] **Step 1:** Create `base/_reset.scss`: move **verbatim** from the reference file the element-level rules — `html`, `body`, heading, `p`, `button`/`input`/`select` reset, `body.is-animating` — i.e. the top-of-file block (~lines 1–52) **except** any `[data-bs-theme="dark"]` blocks (those go to `_theme.scss`). Keep Bootstrap `reboot` doing generic resets; our custom reset stays for project-specific element styling.

- [ ] **Step 2:** Create `base/_accessibility.scss`: move `.skip-link`, `.skip-link:focus-visible`, and the `@media (prefers-reduced-motion: reduce)` block (~line 946+). **Delete** our custom `.visually-hidden` rule — the imported Bootstrap `helpers` module now emits it (test asserts presence, helpers satisfy it).

- [ ] **Step 3:** Create `layout/_container.scss`: the custom `.container-fluid` override placed after Bootstrap so it wins — `width: 100%; margin-right: auto; margin-left: auto; padding-right: clamp(1rem, 2.5vw, 3rem); padding-left: clamp(1rem, 2.5vw, 3rem);` (~lines 91–97).

- [ ] **Step 4:** Create `layout/_section.scss`: `main` and all `.c-section*` rules (~lines 139–165).

- [ ] **Step 5:** Create component partials by moving selector blocks **verbatim** from `/tmp/app-reference.css` (line ranges approximate; locate by selector, move the complete rule incl. its nested blocks):

| Partial | Selectors (current app.css ~lines) |
|---|---|
| `_masthead.scss` | `.c-masthead*` (99–138) |
| `_alert.scss` | `.c-alert*`, `.js-retry-alert`, `.js-retry-alert[hidden]` (166–221) — **keep the `[hidden]` rule with `display: none`** |
| `_card.scss` | `.c-card` (222–228) |
| `_button.scss` | `.c-button*` incl. `:active`/`:focus-visible`, icon variant (229–275) |
| `_field.scss` | `.c-field*` (276–299) |
| `_toolbar.scss` | `.c-toolbar*` (300–307), `.c-status-count` (345–350) |
| `_segmented.scss` | `.c-segmented*` incl. `[aria-pressed]` (308–344) |
| `_table.scss` | `.c-table-wrap`, `.c-table*`, `.c-rank`, `.c-screener__symbol`, `.c-table__num/__change/__range` (351–468, 696–701). **Add** custom `.table-responsive { overflow-x: auto; -webkit-overflow-scrolling: touch; }` — Bootstrap's `_tables.scss` is not imported, and the markup uses `c-table-wrap table-responsive` for horizontal scroll at all widths |
| `_badge.scss` | `.c-badge*` (469–506), `.c-dot` (507–519) — `.c-dot` must not gain `animation` |
| `_kpi.scss` | `.c-kpi-grid`, `.c-kpi*` (520–554) |
| `_live-index.scss` | `.c-live-index*`, `.c-stat*`, `.c-range*` (555–695) |
| `_prediction.scss` | `.market-direction*`, `.c-prediction*`, `.prediction-explanation*`, `.market-confidence__strength` (702–828) |
| `_dialog.scss` | `.c-dialog*` (829–885) |
| `_footer.scss` | `.c-footer*` (886–900) |
| `_theme.scss` | **all** `[data-bs-theme="dark"]` selector blocks from the reference (body bg ~12, badge hold ~503, prediction flat ~745) — token block stays in `_tokens.scss` |

Media queries (~901–945): distribute each rule into the partial that owns its selector (`.c-toolbar` stack → `_toolbar.scss`, masthead/live-index/prediction stacks → their partials). Do not create files outside the approved tree.

- [ ] **Step 6:** Rewrite `assets/scss/app.scss` to the full order (Bootstrap first so our layers override it):

```scss
@import "vendor/bootstrap";

@import "base/tokens";
@import "base/reset";
@import "base/accessibility";

@import "layout/container";
@import "layout/section";

@import "components/masthead";
@import "components/alert";
@import "components/button";
@import "components/card";
@import "components/dialog";
@import "components/field";
@import "components/toolbar";
@import "components/segmented";
@import "components/table";
@import "components/badge";
@import "components/kpi";
@import "components/live-index";
@import "components/prediction";
@import "components/footer";
@import "components/theme";
```

- [ ] **Step 7:** Compile:

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" && npm run build:css
```

Expected: exit 0. If Sass reports `Undefined variable` or missing-import errors, fix the offending partial; do not silence with `!default` hacks.

- [ ] **Step 8:** Verify every required custom selector survived the port:

```bash
for sel in c-alert c-badge c-button c-card c-dialog c-dot c-field c-footer c-kpi c-live-index c-masthead c-range c-range__marker c-section c-segmented c-table c-table__num c-table__change c-badge--buy c-badge--sell c-kpi-grid c-live-index__delta c-live-index__pct c-live-index__note c-live-index__meta c-live-index__headline c-kpi__metric c-prediction__confidence market-direction--unknown market-direction--up market-direction--down market-direction--flat skip-link visually-hidden table-responsive; do grep -qE "\.$sel([,{ .:]|$)" assets/css/app.css || echo "MISSING .$sel"; done
```

Expected: no output.

- [ ] **Step 9:** Re-run the forbidden-selector check from Task 2 Step 8. Expected: no output.

- [ ] **Step 10:** Diff audit — the port must not have dropped declarations. Compare selector counts:

```bash
grep -oE "^[^@ /][^{]*\{" /tmp/app-reference.css | wc -l
grep -oE "^[^@ /][^{]*\{" assets/css/app.css | wc -l
```

Expected: compiled count ≥ reference count (Bootstrap adds rules; ours must be equal or near-equal). If noticeably lower, find the dropped block and restore it.

---

### Task 4: Rewrite `tests/ui-visual-overhaul.test.mjs` (failing-first contract)

**Files:**
- Modify: `tests/ui-visual-overhaul.test.mjs`

- [ ] **Step 1:** Keep the file's header and tail exactly:
  - Keep: imports, `test()` harness (tests are declared `await test('...', function () { ... })`), `readFile`, `escapeRegExp`, `classTokens`, `hasClass`, `hasCssClass`, the source reads (`indexSource`, `cssSource`, `appSource`, `liveSource`, `kpiSource`, `top10Source`, `screenerSource`, `marketSource`, `themeSource`), and the sample constants `SNAPSHOT`, `TOP_SAMPLE`, `BULLISH`.
  - Keep verbatim the tail tests (current file lines ~383–426): 'UI modules remove pulsing indicators', 'kpi cards use a single shared entrance without per-card stagger', 'top 10 rows animate through one timeline with a subtle stagger', 'app.js keeps the independent live index startup contract'. Note their ban calls use the old `assertNoBannedClasses` — swap those calls to `assertNoBootstrapComponentClasses(source, label)` (same intent, exact-component list) instead of deleting the tests.
  - **Delete:** `BANNED_CLASS_TOKENS`, the `assertNoBannedClasses` helper, the `tokenSource = readFile('../assets/css/tokens.css')` read, and every `test()` block about utility bans, `tokens.css`, or editorial CSS selectors (current file lines ~186–381).

- [ ] **Step 2:** Add these helpers (exact code):

```js
const COMPONENT_BANNED = [
  'alert', 'alert-danger', 'badge', 'btn', 'btn-close', 'btn-danger', 'btn-group',
  'btn-link', 'btn-outline-secondary', 'btn-sm', 'card', 'container',
  'form-control', 'form-label', 'form-select', 'table', 'table-hover',
  'modal', 'dropdown',
];

function assertClasses(source, expected, label) {
  const tokens = classTokens(source);
  const missing = expected.filter((c) => !tokens.includes(c));
  assert.deepEqual(missing, [], label + ' missing classes: ' + missing.join(' '));
}

function assertNoBootstrapComponentClasses(source, label) {
  const found = classTokens(source).filter((t) => COMPONENT_BANNED.includes(t));
  assert.deepEqual(found, [], label + ' contains Bootstrap component classes: ' + found.join(' '));
}

function assertCssIncludes(css, needles, label) {
  const missing = needles.filter((n) => !css.includes(n));
  assert.deepEqual(missing, [], label + ' missing: ' + missing.join(' | '));
}

function assertNoCssRule(css, selector, label) {
  const pattern = new RegExp('(^|[,{\\s])\\.' + escapeRegExp(selector) + '(?![\\w-])');
  assert.ok(!pattern.test(css), label + ' must not define .' + selector);
}
```

- [ ] **Step 3:** Add static `index.html` tests. `indexSource` and `cssSource` are already declared at the top of the file (per Step 1) — reuse them, do not re-declare. Match the file harness: every block is `await test('name', function () { ... })`.

```js
await test('index.html loads Google Fonts then only local app.css, no tokens.css, no Bootstrap CDN', function () {
  const fontsAt = indexSource.indexOf('fonts.googleapis.com');
  const appAt = indexSource.indexOf('assets/css/app.css');
  assert.ok(fontsAt !== -1 && appAt > fontsAt, 'app.css must load after Google Fonts');
  assert.ok(!indexSource.includes('assets/css/tokens.css'), 'tokens.css must not be referenced');
  assert.ok(!/cdn\.jsdelivr\.net|bootstrap@/.test(indexSource), 'no Bootstrap CDN');
});

await test('index.html keeps required hooks and skip link', function () {
  for (const id of ['kpi-grid', 'market-prediction', 'top10-body', 'screener-body', 'last-updated', 'signal-filters', 'sector-select', 'screener-search', 'js-theme-toggle', 'dialog-breakdown', 'market-prediction-heading']) {
    assert.ok(indexSource.includes('id="' + id + '"'), 'missing #' + id);
  }
  assert.ok(indexSource.indexOf('skip-link') < indexSource.indexOf('<main'), 'skip link before main');
});

await test('index.html keeps container-fluid on main, masthead inner, footer inner', function () {
  assert.ok(indexSource.includes('id="main" class="container-fluid"'));
  assert.ok(classTokens(indexSource).filter((t) => t === 'container-fluid').length >= 3, 'container-fluid on three containers');
});

await test('index.html applies approved layout utilities', function () {
  assert.ok(indexSource.includes('id="kpi-grid" class="c-kpi-grid row row-cols-1 row-cols-md-2 row-cols-xl-4 g-3"'));
  assert.ok(indexSource.includes('class="c-toolbar row g-3 align-items-end mb-3"'));
  assert.equal(classTokens(indexSource).filter((t) => t === 'col-12').length, 3, 'two field wrappers + segmented control carry col-12');
  assert.ok(indexSource.includes('class="c-segmented col-12 col-lg-auto"'));
  assert.ok(indexSource.includes('class="c-field__input w-100"'));
  assert.equal(indexSource.split('class="c-table-wrap table-responsive"').length - 1, 2, 'both table wrappers');
  assert.ok(indexSource.includes('class="js-retry-alert d-flex flex-wrap align-items-center justify-content-between mb-4 p-3" role="alert" hidden'));
  assert.ok(indexSource.includes('class="c-dialog__panel d-grid gap-3"'));
  assert.ok(indexSource.includes('class="c-dialog__breakdown d-grid gap-2"'));
  assert.ok(indexSource.includes('class="fs-5 visually-hidden">Tomorrow\u2019s Market Outlook</h2>'));
});

await test('index.html uses no Bootstrap component classes', function () {
  assertNoBootstrapComponentClasses(indexSource, 'index.html');
});
```

- [ ] **Step 4:** Add generated-markup tests. Use the file's existing sample constants — `SNAPSHOT`, `TOP_SAMPLE`, `BULLISH` (exactly how the deleted tests called them; `top10Cells`/`screenerCells` return **arrays of `<td>` strings**, so `.join('')` before matching, and `signal: SIGNALS.SELL` needs `SIGNALS` which is already imported):

```js
await test('KPI card root is an article with utility layout', function () {
  assert.ok(kpiSource.includes('<article class="c-card c-kpi col d-grid align-content-start gap-2 p-3">'), 'kpi root classes');
  assert.ok(kpiSource.includes('</article>'), 'article closed');
});

await test('live index markup carries approved utilities and keeps states', function () {
  const html = liveIndexMarkup(SNAPSHOT);
  assertClasses(html, ['d-flex', 'justify-content-between', 'align-items-start', 'gap-3', 'row', 'row-cols-1', 'row-cols-md-3', 'col', 'align-items-center'], 'live index');
  assert.ok(html.includes('c-button c-button--ghost js-live-index-refresh'), 'refresh button classes kept');
  assert.ok(liveIndexLoadingMarkup().includes('disabled'), 'loading disables refresh');
  assert.ok(liveIndexUnavailableMarkup().includes('Live index data unavailable'), 'unavailable copy kept');
  assertNoBootstrapComponentClasses(html, 'live index');
});

await test('top10 and screener cells keep custom classes, no Bootstrap components', function () {
  const row10 = top10Cells(TOP_SAMPLE, 1).join('');
  assertClasses(row10, ['c-table__symbol', 'c-table__num', 'c-table__change', 'c-badge', 'c-dot'], 'top10 row');
  const sell10 = top10Cells({ ...TOP_SAMPLE, signal: SIGNALS.SELL }, 2).join('');
  assert.ok(!sell10.includes('c-dot'), 'SELL keeps dot suppressed');
  const rowScr = screenerCells(TOP_SAMPLE).join('');
  assertClasses(rowScr, ['c-screener__symbol', 'c-table__num', 'c-table__change', 'c-badge'], 'screener row');
  assertNoBootstrapComponentClasses(row10, 'top10 row');
  assertNoBootstrapComponentClasses(rowScr, 'screener row');
});

await test('market prediction root is an article; direction row carries utilities', function () {
  const html = marketPredictionMarkup(BULLISH);
  assert.ok(html.includes('<article class="c-card c-prediction js-market-prediction">'), 'prediction root');
  assert.ok(html.includes('</article>'), 'prediction closed');
  assert.ok(html.includes(' js-market-direction d-flex align-items-center justify-content-between gap-3"'), 'direction row utilities');
  assert.ok(html.includes('data-direction='), 'data-direction kept');
  assert.ok(html.includes('c-prediction__title'), 'prediction title kept');
  assertNoBootstrapComponentClasses(html, 'prediction');
});
```

- [ ] **Step 5:** Add compiled-CSS tests (reuse the file-level `cssSource` const):

```js
await test('compiled CSS preserves design tokens', function () {
  assertCssIncludes(cssSource, [
    '--font-display: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;',
    '--font-ui: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;',
    '--font-mono: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;',
    '--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);',
    '--market-rise: #B02A1E;', '--market-fall: #1C6E4A;',
    '--market-rise: #EF7263;', '--market-fall: #5FB47E;',
    '[data-bs-theme="dark"]',
  ], 'tokens');
});

await test('compiled CSS keeps custom component rules', function () {
  for (const sel of ['c-alert','c-badge','c-button','c-card','c-dialog','c-dot','c-field','c-footer','c-kpi','c-live-index','c-masthead','c-range','c-range__marker','c-section','c-segmented','c-table','c-live-index__delta','c-live-index__pct','c-live-index__note','c-live-index__meta','c-live-index__headline','c-kpi__metric','market-direction--unknown','skip-link','visually-hidden']) {
    assert.ok(hasCssClass(cssSource, sel), 'missing rule .' + sel);
  }
  assertCssIncludes(cssSource, [
    ':active', ':focus-visible', '@media (prefers-reduced-motion: reduce)',
    'font-family: var(--font-display);', 'font-family: var(--font-ui);',
    'font-variant-numeric: tabular-nums;', 'min-height: 44px', 'min-width: 44px',
    '.container-fluid {', 'width: 100%;', 'padding-right: clamp(', 'padding-left: clamp(',
    '.js-retry-alert[hidden]', 'display: none',
  ], 'custom rules');
});

await test('compiled CSS includes Bootstrap utilities, containers, helpers only', function () {
  for (const sel of ['d-flex','d-grid','justify-content-between','align-items-start','align-items-center','align-content-start','gap-2','gap-3','p-3','row','col','col-12','col-lg','col-lg-3','col-lg-auto','row-cols-1','row-cols-md-2','row-cols-md-3','row-cols-xl-4','g-3','w-100','mb-3','mb-4','fs-5','container-fluid','table-responsive','visually-hidden']) {
    assert.ok(hasCssClass(cssSource, sel), 'missing utility .' + sel);
  }
});

await test('compiled CSS excludes all Bootstrap component rules', function () {
  for (const sel of ['alert','badge','btn','card','form-control','form-select','table','modal','dropdown']) {
    assertNoCssRule(cssSource, sel, 'compiled CSS');
  }
});

await test('compiled CSS keeps pulse/animation bans', function () {
  assert.ok(!cssSource.includes('c-pulse-dot'), 'no pulse dot class');
  assert.ok(!/@keyframes\s+pulse/.test(cssSource), 'no pulse keyframes');
  assert.ok(!/\.c-dot[^{]*\{[^}]*animation/.test(cssSource), 'no animation inside .c-dot');
});
```

- [ ] **Step 6:** Run — expect RED on the new static/dynamic tests (markup not migrated yet), GREEN on compiled-CSS tests:

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" && node --test tests/ui-visual-overhaul.test.mjs
```

Expected: some `not ok` lines for index.html/generated-markup tests. Record them; do not proceed to green before Tasks 5–6.

---

### Task 5: `index.html` migration + market test retarget + tokens.css removal

**Files:**
- Modify: `index.html`
- Modify: `assets/scss/components/_toolbar.scss`
- Modify: `tests/ui-market-prediction.test.mjs`
- Delete: `assets/css/tokens.css`

- [ ] **Step 1:** `index.html` edits (exact strings):
  1. Delete line 12: `<link rel="stylesheet" href="assets/css/tokens.css">` (fonts line 11 + app.css line 13 remain; app.css now contains tokens).
  2. Line 34 → `<div class="js-retry-alert d-flex flex-wrap align-items-center justify-content-between mb-4 p-3" role="alert" hidden>`
  3. Line 46 → `<div id="kpi-grid" class="c-kpi-grid row row-cols-1 row-cols-md-2 row-cols-xl-4 g-3"></div>`
  4. Line 50 → `<h2 id="market-prediction-heading" class="fs-5 visually-hidden">Tomorrow’s Market Outlook</h2>`
  5. Lines 56 and 102 → `<div class="c-table-wrap table-responsive">`
  6. Line 79 → `<div class="c-toolbar row g-3 align-items-end mb-3">`
  7. Search field wrapper (line 80) → `<div class="c-field col-12 col-lg">`; sector field wrapper (line 92) → `<div class="c-field col-12 col-lg-3">` (verified: exactly two `.c-field` wrappers exist)
  8. Inputs/selects: add ` w-100` to `class="c-field__input"` (line 82) and `class="c-field__select"` (line 94)
  9. Line 85 → `<div id="signal-filters" class="c-segmented col-12 col-lg-auto" role="group" aria-label="Filter by signal">` (this makes exactly 3 `col-12` tokens in index.html)
  10. Dialog markup (lines 139–153): panel (140) → `class="c-dialog__panel d-grid gap-3"`, header (141) → `class="c-dialog__header d-flex align-items-center justify-content-between gap-3"`, breakdown (148) → `class="c-dialog__breakdown d-grid gap-2"` (preserve inner ids `dialog-title`, `dialog-chart-wrap`, `dialog-breakdown`, `calc-form` and the close button classes `c-button c-button--icon c-dialog__close`)

- [ ] **Step 2:** In `assets/scss/components/_toolbar.scss`, delete the declarations now owned by utilities (`display`, `gap`, `align-items`, `margin-bottom` from `.c-toolbar` — the `row g-3 align-items-end mb-3` utilities replace them). Keep background/border/padding/appearance.

- [ ] **Step 3:** Update `tests/ui-market-prediction.test.mjs` to the new contract:
  - Line 177: `assets/css/tokens.css` → `assets/css/app.css` (its token assertions then read the compiled output; required substrings stay the same).
  - Line 201: expected string → `'class="fs-5 visually-hidden">Tomorrow\u2019s Market Outlook</h2>'`.

- [ ] **Step 4:** Delete the now-unreferenced token file:

```bash
rm assets/css/tokens.css
grep -rn "tokens.css" index.html js tests || echo "clean"
```

Expected: `clean`.

- [ ] **Step 5:** Rebuild and run static gates:

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" && npm run build:css && node --test tests/ui-visual-overhaul.test.mjs tests/ui-market-prediction.test.mjs tests/ui-live-index.test.mjs tests/ui-security.test.mjs tests/screener.test.mjs
```

Expected: visual test now fully green on static tests; generated-markup tests (KPI/live/prediction utilities) may still be RED; live-index/security/screener/market tests green.

---

### Task 6: Generated JS markup migration (utils on rendered output)

**Files:**
- Modify: `js/ui/kpi-cards.js`, `js/ui/live-index.js`, `js/ui/market-prediction.js`
- Modify: `assets/scss/components/_kpi.scss`, `_live-index.scss`
- Do NOT touch: `js/ui/top10.js`, `js/ui/screener.js` (class lists unchanged per spec), motion timelines in any file.

- [ ] **Step 1:** `js/ui/kpi-cards.js`: both card roots (lines 69, 78):

```js
'<article class="c-card c-kpi col d-grid align-content-start gap-2 p-3">'
```

and the matching root-closing `'</div>'` at line 72 (card 1) and line 84 (card 2) → `'</article>'`. Do not change any label/value/trend markup or the GSAP timeline.

- [ ] **Step 2:** `assets/scss/components/_kpi.scss`: strip utility-owned declarations — remove `display`, `gap`, `align-content`, `padding` from `.c-kpi` (utilities `col d-grid align-content-start gap-2 p-3` own them); remove grid/flex display + gap from `.c-kpi-grid` (owned by `row row-cols-* g-3`). Keep `min-height`, borders, radius, background, shadow, and all `__label/__value/__metric/__trend*` rules.

- [ ] **Step 3:** `js/ui/live-index.js`:
  - Head wrapper (lines 107, 133, 145 — ok/loading/unavailable): `<div class="c-live-index__head d-flex justify-content-between align-items-start gap-3">`
  - Stats row (line 119): `<div class="c-live-index__stats row row-cols-1 row-cols-md-3 g-3">`
  - Stat item (line 51): `<div class="c-stat col">`
  - Range labels (line 77): `<div class="c-range__labels d-flex align-items-center justify-content-between gap-2">`
  - Refresh button (line 17): **unchanged**.

- [ ] **Step 4:** `assets/scss/components/_live-index.scss`: remove utility-owned layout declarations: `display`/`align-items`/`gap` from `.c-live-index__head`, grid declarations from `.c-live-index__stats`, `display`/layout from `.c-range__labels`. Keep all appearance (typography, colors, min-widths, bar/marker geometry).

- [ ] **Step 5:** `js/ui/market-prediction.js`:
  - Root (line 126): `'<article class="c-card c-prediction js-market-prediction">'` and its root closing `'</div>'` (end of `marketPredictionMarkup`, ~line 136) → `'</article>'`.
  - Direction row (~line 51):

```js
'<div class="market-direction ' + info.className + ' js-market-direction d-flex align-items-center justify-content-between gap-3" data-direction="' + escapeHtml(info.direction) + '">'
```

(keeps `market-direction`, dynamic modifier, `js-market-direction`, `data-direction`).
  - Keep `<h3 class="c-prediction__title">`, all copy, and driver markup identical.

- [ ] **Step 6:** Verify motion contracts untouched:

```bash
grep -c "stagger" js/ui/kpi-cards.js; grep -n "stagger: 0.025" js/ui/top10.js
```

Expected: `0` then a match for top10.

- [ ] **Step 7:** Rebuild + full visual/market gate:

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" && npm run build:css && node --test tests/ui-visual-overhaul.test.mjs tests/ui-market-prediction.test.mjs tests/ui-live-index.test.mjs tests/ui-security.test.mjs tests/screener.test.mjs
```

Expected: all `ok` (exit 0).

---

### Task 7: `pretest` wiring + full acceptance

**Files:**
- Modify: `package.json`

- [ ] **Step 1:** Add `"pretest": "npm run build:css",` to `scripts` (between `watch:css` and `test`).

- [ ] **Step 2:** Full suite (pretest rebuilds CSS automatically):

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" && npm test
```

Expected: every file reports `ok`, exit 0.

- [ ] **Step 3:** Acceptance checklist (verify each, report pass/fail per spec §17):
  1. `assets/css/app.css` is Sass-generated (contains Bootstrap `--bs-*` root vars) and no component rules per Task 2/3 grep checks.
  2. `assets/css/tokens.css` deleted; zero references repo-wide (`grep -rn "tokens.css" --include="*.html" --include="*.js" --include="*.mjs" . | grep -v node_modules` → empty).
  3. `index.html`: Google Fonts → app.css only; `container-fluid` intact ×3; skip link before main.
  4. All approved utilities present in compiled CSS (Task 4 utility list green).
  5. Functional contracts: run `node --test tests/ui-live-index.test.mjs tests/ui-security.test.mjs tests/screener.test.mjs` → green (state strings, disabled rules, escaping, ordering).
  6. Motion: kpi no-stagger / top10 stagger / reduced-motion / no-pulse tests green (visual test).
  7. Theme: `nepse-theme` storage key + `data-bs-theme` still driven by `js/ui/theme-toggle.js` (untouched).
  8. `npm run build:css` is the only build; `npm test` runs `pretest` then passes.

- [ ] **Step 4:** Manual smoke (optional but recommended): `export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" && npm run dev`, open the served URL, confirm layout, dark toggle, sort, dialog, live index states render as before.

- [ ] **Step 5:** Stop. Do not commit; report results to the user.

---

## Self-Review (complete before executing)

- [ ] Every spec §17 acceptance item maps to a task step (tokens→T2/T4, utilities→T2/T4/T5/T6, bans→T2/T4, markup→T5/T6, tests→T4/T5/T6/T7).
- [ ] No placeholder text ("TBD", "similar to Task N", "etc.") in code blocks or commands.
- [ ] All commands carry the PATH prefix where they invoke npm/node.
- [ ] Exact banned-selector regex uses `(?![\w-])` boundaries so `.table-responsive` and `.c-*` never false-trigger.
- [ ] `pretest` added only in Task 7 (no premature whole-suite breakage).
- [x] Verified against the current test file: samples are `SNAPSHOT`, `TOP_SAMPLE`, `BULLISH`; `top10Cells`/`screenerCells` return arrays (`join('')` required); harness is `await test('name', function () { ... })`; `indexSource`/`cssSource` are already loaded at file level; toolbar has exactly 2 `.c-field` wrappers + 1 `.c-segmented` (3 `col-12` tokens total).
