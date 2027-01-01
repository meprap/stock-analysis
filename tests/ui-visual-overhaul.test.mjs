import { createRequire } from 'module';
import fs from 'fs';

const require = createRequire(import.meta.url);
const assert = require('assert').strict;

import {
  liveIndexMarkup,
  liveIndexLoadingMarkup,
  liveIndexUnavailableMarkup,
} from '../js/ui/live-index.js';
import { top10Cells } from '../js/ui/top10.js';
import { screenerCells } from '../js/ui/screener.js';
import { marketPredictionMarkup } from '../js/ui/market-prediction.js';
import { SIGNALS } from '../js/config.js';

function test(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(function pass() {
      console.log('ok - ' + name);
    })
    .catch(function fail(error) {
      console.error('not ok - ' + name);
      console.error(error);
      process.exitCode = 1;
    });
}

function readFile(path) {
  return fs.readFileSync(new URL(path, import.meta.url), 'utf8');
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function classTokens(source) {
  const tokens = [];
  const matches = source.matchAll(/class="([^"]*)"/g);

  for (const match of matches) {
    tokens.push(...match[1].split(/\s+/).filter(Boolean));
  }

  return tokens;
}

function hasClass(source, className) {
  return classTokens(source).some(function matches(token) {
    return token === className;
  });
}

function hasCssClass(css, className) {
  const pattern = new RegExp('(?<![\\w-])\\.' + escapeRegExp(className) + '(?![\\w-])');
  return pattern.test(css);
}

const indexSource = readFile('../index.html');
const cssSource = readFile('../assets/css/app.css');
const appSource = readFile('../js/app.js');
const liveSource = readFile('../js/ui/live-index.js');
const kpiSource = readFile('../js/ui/kpi-cards.js');
const top10Source = readFile('../js/ui/top10.js');
const screenerSource = readFile('../js/ui/screener.js');
const marketSource = readFile('../js/ui/market-prediction.js');
const themeSource = readFile('../js/ui/theme-toggle.js');

const SNAPSHOT = {
  index: 'NEPSE Index',
  value: 2595.51,
  change: 2.57,
  perChange: 0.09,
  high: 2610.5,
  low: 2590.1,
  previousClose: 2600.65,
  fiftyTwoWeekHigh: 2960.4,
  fiftyTwoWeekLow: 2513.42,
  generatedTime: '2026-12-09T11:03:00.483',
};

const TOP_SAMPLE = {
  symbol: 'NABIL',
  companyName: 'Nabil Bank',
  sector: 'Banking',
  ltp: 900,
  rsi14: 55,
  signal: SIGNALS.BUY,
  high30d: 1000,
  low30d: 800,
  metrics: {
    returnPct: 5,
    volumeSurge: 1.5,
    rangePosition: 45,
  },
};

const BULLISH = {
  bias: 'Bullish',
  confidence: 72,
  drivers: [{ label: 'Trend breadth', detail: '96% above SMA20' }],
  stats: null,
};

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

await test('index.html loads Google Fonts then only local app.css, no tokens.css, no Bootstrap CDN', function () {
  const fontsAt = indexSource.indexOf('fonts.googleapis.com');
  const appAt = indexSource.indexOf('assets/css/app.css');
  assert.ok(fontsAt !== -1 && appAt > fontsAt, 'app.css must load after Google Fonts');
  assert.ok(!indexSource.includes('assets/css/tokens.css'), 'tokens.css must not be referenced');
  assert.ok(!/cdn\.jsdelivr\.net\/npm\/bootstrap|bootstrap@/.test(indexSource), 'no Bootstrap CDN');
});

await test('index.html keeps required hooks and skip link', function () {
  // Note: #last-updated and #js-theme-toggle are now rendered by the reusable
  // header component (js/ui/header.js) and are not present in static HTML.
  for (const id of ['kpi-grid', 'market-prediction', 'top10-body', 'screener-body', 'signal-filters', 'sector-select', 'screener-search', 'dialog-breakdown', 'market-prediction-heading']) {
    assert.ok(indexSource.includes('id="' + id + '"'), 'missing #' + id);
  }
  assert.ok(indexSource.indexOf('skip-link') < indexSource.indexOf('<main'), 'skip link before main');
  assert.ok(indexSource.includes('<header id="site-header"></header>'), 'reusable header container present');
});

await test('index.html keeps container-fluid on main, masthead inner, footer inner', function () {
  assert.ok(indexSource.includes('id="main" class="container-fluid"'));
  // Note: masthead inner's container-fluid is now rendered by js/ui/header.js,
  // so static HTML has main + footer only.
  assert.ok(classTokens(indexSource).filter((t) => t === 'container-fluid').length >= 2, 'container-fluid on main + footer');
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

await test('KPI card root is an article with utility layout', function () {
  assert.ok(kpiSource.includes('<article class="c-card c-kpi col d-grid align-content-start gap-2 p-3">'), 'kpi article root');
  assert.ok(kpiSource.includes('c-kpi__bg-icon'), 'kpi background icon class');
  assert.ok(kpiSource.includes('iconHtml'), 'kpi inline SVG generation');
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

await test('compiled CSS preserves design tokens', function () {
  assertCssIncludes(cssSource, [
    '--font-display: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;',
    '--font-ui: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;',
    '--font-mono: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;',
    '--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);',
    '--market-rise: #1C6E4A;', '--market-fall: #B02A1E;',
    '--market-rise: #5FB47E;', '--market-fall: #EF7263;',
    '[data-bs-theme=dark]',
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

await test('UI modules remove pulsing indicators', function () {
  [
    ['live-index.js', liveSource],
    ['kpi-cards.js', kpiSource],
    ['top10.js', top10Source],
    ['screener.js', screenerSource],
    ['market-prediction.js', marketSource],
    ['theme-toggle.js', themeSource],
    ['app.js', appSource],
  ].forEach(function check([name, source]) {
    assert.ok(!source.includes('c-pulse-dot'), name + ' must not use c-pulse-dot');
  });
});

await test('kpi cards use a single shared entrance without per-card stagger', function () {
  assertNoBootstrapComponentClasses(kpiSource, 'kpi-cards.js');
  assert.ok(kpiSource.includes("querySelectorAll('.c-kpi')"));
  assert.ok(kpiSource.includes('gsap.timeline('));
  assert.ok(!kpiSource.includes('ENTER_STAGGER'));
  assert.ok(!/stagger\s*:/.test(kpiSource));
  assert.ok(kpiSource.includes('prefers-reduced-motion: reduce'));
});

await test('top 10 rows animate through one timeline with a subtle stagger', function () {
  assertNoBootstrapComponentClasses(top10Source, 'top10.js');
  assert.ok(!top10Source.includes('ENTER_STAGGER'));
  assert.ok(top10Source.includes('gsap.timeline('));
  assert.ok(/stagger:\s*0\.025/.test(top10Source));
  assert.ok(top10Source.includes('prefers-reduced-motion: reduce'));
});

await test('app.js keeps the independent live index startup contract', function () {
  assert.ok(appSource.includes("import { initLiveIndex } from './ui/live-index.js';"));
  assert.ok(appSource.indexOf('initLiveIndex(') < appSource.indexOf('await loadScrips();'));
  [
    "querySelector('#kpi-grid')",
    "querySelector('#market-prediction')",
    "querySelector('#top10-body')",
    "querySelector('#last-updated')",
    'aria-labelledby="screener-heading"',
  ].forEach(function check(needle) {
    assert.ok(appSource.includes(needle), 'expected app.js to include ' + needle);
  });
});

console.log('ui-visual-overhaul: done');
