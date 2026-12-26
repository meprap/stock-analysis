# NEPSE Frontend CSS — Sass + Bootstrap Utilities Refactor Design Spec

Date: 2026-12-09
Status: Approved in conversation (pending written review)

## 1. Purpose

Refactor the frontend stylesheet architecture so layout, spacing, sizing, typography helpers, and responsive behavior are provided by Bootstrap utilities and the Bootstrap grid, while the application’s editorial visual identity remains implemented through custom BEM/SMACSS components.

The current frontend uses:

```text
assets/css/tokens.css
assets/css/app.css
```

Both are hand-maintained plain CSS files. This refactor replaces them with a local Sass source tree and a single committed generated stylesheet:

```text
assets/scss/**
assets/css/app.css
```

`assets/css/app.css` remains the browser-facing stylesheet path, but becomes a generated build artifact rather than a hand-maintained source file.

## 2. Goals

- Use Bootstrap 5.3.9 locally through npm.
- Compile Bootstrap utilities, the Bootstrap grid, custom variables, and custom component SCSS into one committed stylesheet:
  - `assets/css/app.css`
- Remove Bootstrap component CSS and JavaScript from the project.
- Use Bootstrap utilities for:
  - containers and grid
  - display and flex alignment
  - spacing
  - sizing
  - display typography utilities
  - responsive helpers
- Keep custom BEM components responsible for:
  - surfaces
  - borders
  - radius
  - elevation
  - signal colors
  - table density
  - badges
  - KPI appearance
  - live index appearance
  - prediction appearance
  - dialog appearance
  - form-field appearance
- Preserve all current functional contracts:
  - data loading
  - screener behavior
  - Top 10 rendering
  - live index states
  - market prediction copy
  - theme persistence
  - motion contracts
  - escaping/security behavior
  - accessibility hooks
- Keep `npm test` as the single verification entry point.
- Generate CSS before tests automatically.

## 3. Non-goals

- No redesign of the visual identity.
- No changes to data fetching or calculation logic.
- No Bootstrap JS.
- No Bootstrap component CSS:
  - buttons
  - alerts
  - badges
  - cards
  - forms
  - tables
  - modals
  - dropdowns
  - navigation
- No Bootstrap CDN stylesheet.
- No Tailwind.
- No bundler, framework, or runtime CSS dependency.
- No new runtime npm dependencies.
- No source maps committed.

## 4. Stack

- Semantic HTML5.
- Native ES modules.
- Bootstrap 5.3.9 Sass source, installed as a dev dependency.
- Dart Sass 1.109.0, installed as a dev dependency.
- Node’s built-in test runner.
- Existing custom GSAP and Chart.js CDN scripts remain unchanged.

## 5. File layout

Target structure:

```text
StockAnalysis/
├── assets/css/app.css                 # committed generated CSS
├── assets/scss/app.scss               # stylesheet entrypoint
├── assets/scss/vendor/
│   ├── _bootstrap-variables.scss      # minimal Bootstrap variable overrides
│   ├── _bootstrap-maps.scss           # project utility map additions
│   └── _bootstrap.scss                # selective Bootstrap import order
├── assets/scss/base/
│   ├── _tokens.scss                   # design tokens, light and dark
│   ├── _reset.scss                   # app reset
│   └── _accessibility.scss            # skip link and focus rules
├── assets/scss/layout/
│   ├── _container.scss                # custom container-fluid clamp
│   └── _section.scss                  # section rhythm
├── assets/scss/components/
│   ├── _masthead.scss
│   ├── _alert.scss
│   ├── _button.scss
│   ├── _card.scss
│   ├── _dialog.scss
│   ├── _field.scss
│   ├── _toolbar.scss
│   ├── _segmented.scss
│   ├── _table.scss
│   ├── _badge.scss
│   ├── _kpi.scss
│   ├── _live-index.scss
│   ├── _prediction.scss
│   ├── _footer.scss
│   └── _theme.scss
└── tests/
```

`assets/css/tokens.css` is deleted and no longer referenced.

`assets/css/app.css` remains checked in because the project has no CI artifact step and tests need to inspect the actual browser-facing CSS.

## 6. Build model

Add dev dependencies:

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
npm install --save-dev bootstrap@5.3.9 sass@1.109.0
```

Update `package.json` scripts:

```json
{
  "dev": "node scripts/dev-server.mjs",
  "build": "npm run build:css",
  "build:css": "sass assets/scss/app.scss assets/css/app.css --style expanded --load-path=node_modules --no-source-map --quiet-deps",
  "watch:css": "sass --watch assets/scss/app.scss assets/css/app.css --style expanded --load-path=node_modules --no-source-map --quiet-deps",
  "pretest": "npm run build:css",
  "test": "node --test tests/*.test.mjs"
}
```

Rules:

- SCSS files are the source of truth.
- `assets/css/app.css` is generated and should not be edited manually.
- `--style expanded` keeps generated CSS readable.
- `--no-source-map` avoids generated map files.
- `--quiet-deps` suppresses dependency-only Sass deprecation noise while preserving warnings from project SCSS.
- `pretest` ensures tests run against current generated CSS.

## 7. Bootstrap import strategy

Use Bootstrap Option B selective Sass imports rather than full Bootstrap CSS.

`assets/scss/vendor/_bootstrap.scss` owns this order:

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

Included Bootstrap modules:

- `functions`
- `variables`
- `variables-dark`
- `maps`
- `mixins`
- `root`
- `utilities`
- `utilities/api`
- `reboot`
- `containers`
- `grid`
- `helpers`

Excluded Bootstrap modules:

- buttons
- forms
- alerts
- badges
- cards
- tables
- modals
- dropdowns
- navigation
- toasts
- tooltips
- popovers
- any other Bootstrap JavaScript-backed component

`vendor/_bootstrap-variables.scss` contains only minimal overrides and does not use `!default`.

Initial Bootstrap variable overrides:

- `$font-family-sans-serif` maps to the project UI font stack.
- `$body-bg` maps to `var(--bg-surface)`.
- `$body-color` maps to `var(--text-primary)`.
- `$link-color` maps to `var(--accent)`.

`vendor/_bootstrap-maps.scss` is the only place for project-specific utility-map additions. Do not edit Bootstrap package files.

## 8. Design tokens

Move the current token values into:

```text
assets/scss/base/_tokens.scss
```

Preserve all current token names and values.

Light tokens:

```scss
--bg-surface: #FAF7F1;
--bg-card: #FFFDF9;
--bg-raise: #F1EBDD;
--text-primary: #16130E;
--text-muted: #6E655A;
--border-subtle: #E4DCCE;
--border-strong: #C9BFAE;
--accent: #C8452A;
--accent-ink: #FFF8F2;
--signal-buy: #1C6E4A;
--signal-sell: #B02A1E;
--signal-hold: #7A5200;
--market-rise: #B02A1E;
--market-fall: #1C6E4A;
--focus-ring: #C8452A;
--font-display: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;
--font-ui: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;
--font-mono: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;
--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);
```

Dark tokens under `[data-bs-theme="dark"]`:

```scss
--bg-surface: #14110C;
--bg-card: #1C1811;
--bg-raise: #262017;
--text-primary: #F2EDE3;
--text-muted: #A89D8C;
--border-subtle: #2E271D;
--border-strong: #43392B;
--accent: #E4633F;
--accent-ink: #1A0E08;
--signal-buy: #5FB47E;
--signal-sell: #EF7263;
--signal-hold: #D2A24A;
--market-rise: #EF7263;
--market-fall: #5FB47E;
--focus-ring: #E4633F;
```

Theme persistence remains unchanged:

- key: `nepse-theme`
- attribute: `data-bs-theme`
- default: `prefers-color-scheme`
- toggle hook: `#js-theme-toggle`
- icon hook: `.js-theme-icon`

## 9. Utility versus component ownership

### Bootstrap owns

Use Bootstrap utilities when they are the natural tool for:

- layout containers:
  - `container-fluid`
  - `row`
  - `col-*`
  - `row-cols-*`
  - `g-*`
- display:
  - `d-flex`
  - `d-grid`
  - `d-none`
- flex:
  - `flex-wrap`
  - `justify-content-*`
  - `align-items-*`
  - `align-content-*`
  - `gap-*`
- spacing:
  - `m-*`
  - `p-*`
- sizing:
  - `w-*`
  - `h-*`
- typography helpers:
  - `fs-*`
  - `fw-*`
  - `text-*` when only alignment or casing is needed
- responsive visibility helpers as needed

### Custom components own

Custom BEM classes remain responsible for:

- color and surface treatment
- borders
- radius
- shadow
- signal semantics
- numeric table density
- badges
- range bar
- dot
- KPI card appearance
- live index appearance
- prediction card appearance
- dialog panel appearance
- field appearance
- segmented control appearance
- masthead appearance
- footer appearance
- theme-specific overrides

### Forbidden in markup

Do not use Bootstrap component classes in HTML or generated JavaScript markup:

- `alert`
- `alert-danger`
- `badge`
- `btn`
- `btn-close`
- `btn-danger`
- `btn-group`
- `btn-link`
- `btn-outline-secondary`
- `btn-sm`
- `card`
- `container`
- `form-control`
- `form-label`
- `form-select`
- `table`
- `table-hover`
- `modal`
- `dropdown`

Exact-token matching must be used so custom names such as `c-badge`, `c-table`, and `container-fluid` remain valid.

### Forbidden in compiled CSS

The compiled stylesheet must not define Bootstrap component rules:

- `.alert`
- `.badge`
- `.btn`
- `.card`
- `.form-control`
- `.form-select`
- `.table`
- `.modal`
- `.dropdown`

Allowed:

- Bootstrap utility rules.
- Bootstrap container rules, including `.container-fluid`.
- Bootstrap helper rules, especially:
  - `.visually-hidden`
  - `.table-responsive`

## 10. Component transformation rules

Apply the approved transformation rules below. Where a Bootstrap utility exactly replaces a custom declaration, remove the custom declaration from the component. Where Bootstrap cannot preserve the exact visual, keep the custom declaration.

### Stylesheet links

`index.html` keeps:

```html
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300;400;500;600;700&display=swap" rel="stylesheet">
```

It removes:

```html
<link rel="stylesheet" href="assets/css/tokens.css">
```

It keeps one local stylesheet:

```html
<link rel="stylesheet" href="assets/css/app.css">
```

### KPI grid

Static container:

```html
<div id="kpi-grid" class="c-kpi-grid row row-cols-1 row-cols-md-2 row-cols-xl-4 g-3"></div>
```

Generated KPI card root:

```html
<article class="c-card c-kpi col d-grid align-content-start gap-2 p-3">
```

Remove from `.c-kpi` only display, gap, padding, and alignment declarations that the utilities now own. Preserve `.c-kpi` min-height and visual treatment.

### Live index

Live index root remains `.c-card.c-live-index`.

Head wrapper uses:

```html
<div class="c-live-index__head d-flex justify-content-between align-items-start gap-3">
```

Stats wrapper uses:

```html
<div class="c-live-index__stats row row-cols-1 row-cols-md-3 g-3">
```

Stat items add `col`.

Range labels use:

```html
<div class="c-range__labels d-flex align-items-center justify-content-between gap-2">
```

Keep the refresh button as:

```html
<button type="button" class="c-button c-button--ghost js-live-index-refresh">
```

Keep required loading and unavailable strings.

### Tables

Static Top 10 and screener wrappers use:

```html
<div class="c-table-wrap table-responsive">
```

Keep `.c-table` and custom numeric alignment rules.

### Toolbar

Toolbar root:

```html
<div class="c-toolbar row g-3 align-items-end mb-3">
```

Field wrappers:

```html
<div class="c-field col-12 col-lg">
```

and:

```html
<div class="c-field col-12 col-lg-3">
```

Segmented control wrapper:

```html
<div id="signal-filters" class="c-segmented col-12 col-lg-auto" role="group" aria-label="Filter by signal">
```

Inputs and selects receive `w-100`.

Remove toolbar grid/gap/alignment declarations that the utilities now own.

### Retry alert

Static root:

```html
<div class="js-retry-alert d-flex flex-wrap align-items-center justify-content-between mb-4 p-3" role="alert" hidden>
```

Preserve exact hidden behavior:

```scss
.js-retry-alert[hidden] {
  display: none;
}
```

The `[hidden]` rule must have specificity equal to or greater than any `display: flex` utility, or it must be loaded after Bootstrap with sufficient specificity.

### Dialog

Dialog panel:

```html
<div class="c-dialog__panel d-grid gap-3">
```

Dialog header:

```html
<div class="c-dialog__header d-flex align-items-center justify-content-between gap-3">
```

Dialog breakdown:

```html
<div id="dialog-breakdown" class="c-dialog__breakdown d-grid gap-2"></div>
```

Keep existing IDs and close behavior.

### Market prediction

Generated root:

```html
<article class="c-card c-prediction js-market-prediction">
```

Direction row:

```html
<div class="market-direction market-direction--up d-flex align-items-center justify-content-between gap-3">
```

Use:

```html
class="fs-5 visually-hidden"
```

instead of:

```html
class="h5 visually-hidden"
```

for the hidden `Tomorrow’s Market Outlook` heading.

### Footer

Footer inner remains:

```html
<div class="c-footer__inner container-fluid">
```

Keep asymmetric padding in component SCSS because Bootstrap spacing utilities are not exact for `1.25rem` top and `2rem` bottom.

## 11. Responsive behavior

Use Bootstrap grid breakpoints rather than recreating custom media queries.

Accepted behavior changes:

- KPI grid:
  - 1 column below `md`
  - 2 columns from `md` to below `xl`
  - 4 columns at `xl` and above
- Live index stats:
  - 1 column below `md`
  - 3 columns from `md` and above
- Toolbar:
  - stacked on small screens
  - row at `lg`
- Table horizontal scrolling comes from `.table-responsive`.

## 12. Functional contracts preserved

The refactor must preserve current functional behavior.

### Live index

Keep:

- `Loading…`
- `Updating…`
- `Data as of`
- `Change unavailable`
- `52-week range unavailable`
- `Live index data unavailable`
- `Showing last known data`
- `.js-live-index-refresh`

Disabled rule:

- Loading and refreshing markup may contain `disabled`.
- Normal and unavailable markup must not contain `disabled`.

### Top 10

Keep:

- `.c-rank`
- `.c-table__symbol`
- `.c-table__num`
- `.c-table__change`
- `.c-table__range`
- `.c-range`
- `.c-range__marker`
- `.c-range__labels`
- `.c-range__label`
- `.c-badge`
- `.c-badge--buy`
- `.c-badge--sell`
- `.c-dot` for BUY only

### Screener

Keep:

- `.c-screener__symbol`
- `.c-table__num`
- `.c-table__change`
- `.c-badge`
- `.c-dot` for BUY only

### Market prediction

Keep:

- `Tomorrow’s Market Outlook`
- `How sure we are:`
- `Fairly sure`
- `Not very sure`
- `Somewhat sure`
- `Very sure`
- `72%`
- `Trend breadth`
- `96% above SMA20`
- `Volume participation`
- `2.4x avg volume`
- `This is only an estimate based on recent market activity—not financial advice.`
- `prediction-explanation`
- `Why we think so`
- `.c-card`
- `.js-market-prediction`
- direction classes:
  - `market-direction--up`
  - `market-direction--down`
  - `market-direction--flat`
  - `market-direction--unknown`

Keep ordering:

1. direction text
2. confidence
3. explanation
4. drivers heading

### Theme and startup

Keep:

- `localStorage` key `nepse-theme`
- `data-bs-theme`
- `#js-theme-toggle`
- `.js-theme-icon`
- app startup contract in `js/app.js`
- `initLiveIndex` before `await loadScrips();`

### Motion

Keep:

- KPI shared timeline.
- no per-card stagger in `js/ui/kpi-cards.js`.
- Top 10 timeline with `stagger: 0.025`.
- reduced-motion checks.
- no pulse animation.
- no `c-pulse-dot`.

### Security

Keep escaping behavior and generated markup tests unchanged.

## 13. Visual test rewrite

The existing `tests/ui-visual-overhaul.test.mjs` enforces an old no-Bootstrap-utility contract and must be rewritten.

### Removed

Remove the broad `BANNED_CLASS_TOKENS` list.

Remove assertions that ban approved utilities such as:

- `row`
- `col-*`
- `g-*`
- `d-flex`
- `gap-*`
- `w-100`
- `mb-*`
- `table-responsive`
- `fs-*`

Stop reading `assets/css/tokens.css`.

Stop asserting that `assets/css/tokens.css` loads after Google Fonts.

### Added helpers

Add or keep helpers equivalent to:

- `classTokens`
- `hasClass`
- `hasCssClass`
- `assertNoBootstrapComponentClasses`
- `assertClasses`
- `assertCssIncludes`

Avoid applying class bans to entire JS module source when rendered output can be tested instead.

### Static markup checks

The rewritten visual test should assert:

- no Bootstrap CDN stylesheet.
- Google Fonts still load before local CSS.
- only `assets/css/app.css` loads as local CSS.
- `assets/css/tokens.css` is not referenced.
- required IDs and hooks remain.
- skip link remains before main.
- `container-fluid` remains on:
  - main
  - masthead inner
  - footer inner
- KPI grid uses approved grid utilities.
- toolbar uses approved grid utilities.
- table wrappers use `table-responsive`.
- retry alert uses approved utility classes and keeps `[hidden]` protection.
- dialog panel/header/breakdown use approved utility classes.
- hidden market prediction heading uses `fs-5 visually-hidden`.

### Dynamic markup checks

The rewritten visual test should assert approved utilities on generated output from:

- `liveIndexMarkup`
- `liveIndexLoadingMarkup`
- `liveIndexUnavailableMarkup`
- `top10Cells`
- `screenerCells`
- `marketPredictionMarkup`

It should also assert:

- KPI card root uses grid and stack utilities.
- live index head uses flex utilities.
- live stats wrapper uses grid utilities.
- stat items use `col`.
- market direction row uses flex utilities.
- generated markup does not use forbidden Bootstrap component tokens.
- BUY-only dot behavior remains.
- generated markup does not use `c-pulse-dot`.

### Compiled CSS checks

The rewritten visual test should assert compiled `assets/css/app.css` contains:

- design tokens, including:
  - `--font-display: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;`
  - `--font-ui: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;`
  - `--font-mono: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;`
  - `--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);`
  - light market tokens:
    - `--market-rise: #B02A1E;`
    - `--market-fall: #1C6E4A;`
  - dark market tokens:
    - `--market-rise: #EF7263;`
    - `--market-fall: #5FB47E;`
- required component selectors:
  - `.c-alert`
  - `.c-badge`
  - `.c-button`
  - `.c-card`
  - `.c-dialog`
  - `.c-dot`
  - `.c-field`
  - `.c-footer`
  - `.c-kpi`
  - `.c-live-index`
  - `.c-masthead`
  - `.c-range`
  - `.c-range__marker`
  - `.c-section`
  - `.c-segmented`
  - `.c-table`
  - `.market-direction--unknown`
  - `.skip-link`
  - `.visually-hidden`
- required accessibility and numeric rules:
  - `:active`
  - `:focus-visible`
  - `@media (prefers-reduced-motion: reduce)`
  - `font-family: var(--font-display);`
  - `font-family: var(--font-ui);`
  - `font-variant-numeric: tabular-nums;`
  - `min-height: 44px`
  - `min-width: 44px`
- approved utility selectors:
  - `.d-flex`
  - `.d-grid`
  - `.justify-content-between`
  - `.align-items-start`
  - `.align-items-center`
  - `.align-content-start`
  - `.gap-2`
  - `.gap-3`
  - `.p-3`
  - `.row`
  - `.col`
  - `.col-12`
  - `.col-lg-3`
  - `.row-cols-1`
  - `.row-cols-md-2`
  - `.row-cols-md-3`
  - `.row-cols-xl-4`
  - `.g-3`
  - `.w-100`
  - `.mb-3`
  - `.mb-4`
  - `.fs-5`
- custom container clamp:
  - `.container-fluid {`
  - `width: 100%;`
  - `padding-right: clamp(`
  - `padding-left: clamp(`
- hidden alert protection:
  - `.js-retry-alert[hidden]`
  - `display: none`

The CSS checks must not ban:

- `.container`
- `.container-fluid`
- utility selectors
- `.table-responsive`

The CSS checks must continue to ban:

- `.alert`
- `.badge`
- `.btn`
- `.card`
- `.form-control`
- `.form-select`
- `.table`
- `.modal`
- `.dropdown`
- `c-pulse-dot`
- `@keyframes pulse`
- animation inside `.c-dot`

## 14. Market prediction test changes

Update `tests/ui-market-prediction.test.mjs` only where the refactor intentionally changes the contract.

Changes:

- Replace `tokens.css` token assertions with `assets/css/app.css` token assertions.
- Change the hidden heading expectation from:

```js
'class="h5 visually-hidden">Tomorrow\u2019s Market Outlook</h2>'
```

to:

```js
'class="fs-5 visually-hidden">Tomorrow\u2019s Market Outlook</h2>'
```

Keep all current behavior, copy, ordering, escaping, and confidence-label assertions unchanged.

## 15. Tests that remain unchanged

Do not change:

- `tests/ui-live-index.test.mjs`
- `tests/ui-security.test.mjs`
- `tests/screener.test.mjs`

These continue to cover:

- live index state behavior
- required strings
- disabled rules
- escaping/security
- screener filtering/sorting behavior

## 16. Verification

Commands:

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
npm run build:css
npm run test
```

Targeted verification:

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
node --test tests/ui-visual-overhaul.test.mjs
node --test tests/ui-market-prediction.test.mjs
node --test tests/ui-live-index.test.mjs
node --test tests/ui-security.test.mjs
node --test tests/screener.test.mjs
```

## 17. Acceptance criteria

The refactor is complete when:

- `npm install --save-dev bootstrap@5.3.9 sass@1.109.0` completes successfully.
- `npm run build:css` generates `assets/css/app.css` without Sass errors.
- `npm run test` passes all tests.
- `assets/css/tokens.css` is deleted and unreferenced.
- `index.html` references only `assets/css/app.css` as local CSS.
- Bootstrap utilities are used for approved layout/spacing/grid responsibilities.
- Bootstrap component classes are absent from markup.
- Bootstrap component CSS is absent from generated CSS.
- All current functional tests remain passing.
- No pulse animation is present.
- All approved component transformations are applied.

## 18. Risks and mitigations

### Bootstrap CSS includes banned selectors accidentally

Mitigation:

- Use only the approved selective Bootstrap modules.
- Exclude all Bootstrap component partials.
- Add compiled CSS selector bans.

### Utility classes break existing exact-string tests

Mitigation:

- Rewrite visual test exact-string hooks into token-based assertions where utility classes are expected.
- Preserve required IDs and `js-` hooks exactly.
- Keep required copy strings exact.

### Custom declarations and utilities duplicate styles

Mitigation:

- Remove duplicate custom declarations only after the utility exactly replaces them.
- Keep custom declarations when Bootstrap values do not match the approved visual.

### Generated CSS changes cause unexpected visual drift

Mitigation:

- Review compiled CSS diff.
- Run visual targeted tests.
- Manual pass in local dev server if needed.

### Tests fail before CSS rebuild

Mitigation:

- Add `pretest` to run `npm run build:css` before `node --test`.

## 19. Implementation sequencing

The implementation plan should execute in this order:

1. Add dev dependencies and npm scripts.
2. Create the SCSS tree and move tokens/reset/accessibility/layout/components into partials.
3. Compile to `assets/css/app.css`.
4. Verify compiled CSS contains required selectors and lacks banned component rules.
5. Update `index.html` stylesheet links and approved static markup.
6. Update generated markup in JavaScript UI modules.
7. Rewrite `tests/ui-visual-overhaul.test.mjs`.
8. Update `tests/ui-market-prediction.test.mjs` only where contracts intentionally changed.
9. Run targeted tests, then full `npm test`.

## 20. Future improvements

Deferred:

- Split generated CSS into critical/base bundles.
- Add CI upload of generated CSS artifact.
- Add visual regression screenshots.
- Add stylelint configuration for SCSS.
- Add a component inventory page.
