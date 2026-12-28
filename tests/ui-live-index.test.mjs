import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const assert = require('assert').strict;
const { readFileSync } = require('fs');

import {
  liveIndexMarkup,
  liveIndexLoadingMarkup,
  liveIndexUnavailableMarkup,
  renderLiveIndex,
  initLiveIndex,
} from '../js/ui/live-index.js';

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

const NEPSE_ROW = {
  index: 'NEPSE Index',
  close: 2598.08,
  high: 2610.5,
  low: 2590.1,
  previousClose: 2600.65,
  change: 2.57,
  perChange: 0.09,
  fiftyTwoWeekHigh: 2960.4,
  fiftyTwoWeekLow: 2513.42,
  currentValue: 2595.51,
  generatedTime: '2026-12-09T11:03:00.483',
};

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

function makeContainer() {
  return {
    innerHTML: '',
    listeners: [],
    addEventListener: function addEventListener(type, fn) {
      this.listeners.push({ type, fn });
    },
    click: function click(target) {
      this.listeners
        .filter(function isClick(listener) {
          return listener.type === 'click';
        })
        .forEach(function fire(listener) {
          listener.fn({ target });
        });
    },
  };
}

function fakeFetchFactory(state) {
  return function fakeFetch() {
    if (state.fail) {
      return Promise.reject(new Error('network down'));
    }
    return Promise.resolve({ ok: true, status: 200, json: async () => [NEPSE_ROW] });
  };
}

async function waitFor(predicate, attempts) {
  const max = attempts || 100;
  for (let i = 0; i < max; i += 1) {
    if (predicate()) return true;
    await new Promise(function tick(resolve) {
      setTimeout(resolve, 0);
    });
  }
  return predicate();
}

await test('markup shows the formatted index value and change', function () {
  const html = liveIndexMarkup(SNAPSHOT);
  assert.ok(html.includes('2,595.51'));
  assert.ok(html.includes('c-icon--rise'));
  assert.ok(html.includes('var(--market-rise)'));
  assert.ok(html.includes('Data as of 2026-12-09T11:03:00.483 NPT'));
});

await test('negative change renders the down glyph with the fall color', function () {
  const html = liveIndexMarkup({ ...SNAPSHOT, change: -2.57, perChange: -0.09 });
  assert.ok(html.includes('c-icon--fall'));
  assert.ok(html.includes('var(--market-fall)'));
});

await test('missing change renders an unavailable line', function () {
  const html = liveIndexMarkup({ ...SNAPSHOT, change: null, perChange: null });
  assert.ok(html.includes('Change unavailable'));
});

await test('52-week range renders a marker positioned within the track', function () {
  const html = liveIndexMarkup(SNAPSHOT);
  assert.ok(html.includes('c-range__marker'));
  assert.ok(/left:1[0-9](\.\d+)?%/.test(html));
});

await test('missing 52-week bounds hide the range bar', function () {
  const html = liveIndexMarkup({ ...SNAPSHOT, fiftyTwoWeekHigh: null, fiftyTwoWeekLow: null });
  assert.ok(html.includes('52-week range unavailable'));
  assert.ok(!html.includes('c-range__marker'));
});

await test('generated time is escaped', function () {
  const html = liveIndexMarkup({ ...SNAPSHOT, generatedTime: '<script>alert(1)</script>' });
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
});

await test('refresh button is enabled normally and disabled while refreshing', function () {
  assert.ok(liveIndexMarkup(SNAPSHOT).includes('js-live-index-refresh'));
  assert.ok(!liveIndexMarkup(SNAPSHOT).includes('disabled'));
  assert.ok(liveIndexMarkup(SNAPSHOT, { refreshing: true }).includes('disabled'));
  assert.ok(liveIndexMarkup(SNAPSHOT, { refreshing: true }).includes('Updating…'));
  assert.ok(liveIndexMarkup(SNAPSHOT, { stale: true }).includes('Showing last known data'));
});

await test('loading markup shows a disabled refresh button', function () {
  const html = liveIndexLoadingMarkup();
  assert.ok(html.includes('Loading…'));
  assert.ok(html.includes('disabled'));
});

await test('unavailable markup explains the failure with a usable refresh button', function () {
  const html = liveIndexUnavailableMarkup();
  assert.ok(html.includes('Live index data unavailable'));
  assert.ok(html.includes('js-live-index-refresh'));
  assert.ok(!html.includes('disabled'));
});

await test('renderLiveIndex paints snapshot, loading and unavailable states', function () {
  const container = makeContainer();

  renderLiveIndex(container, SNAPSHOT);
  assert.ok(container.innerHTML.includes('2,595.51'));

  renderLiveIndex(container, null, { refreshing: true });
  assert.ok(container.innerHTML.includes('Loading…'));

  renderLiveIndex(container, null);
  assert.ok(container.innerHTML.includes('Live index data unavailable'));
});

await test('initLiveIndex paints the snapshot after the first fetch', async function () {
  const container = makeContainer();
  initLiveIndex(container, fakeFetchFactory({ fail: false }));

  const painted = await waitFor(function hasValue() {
    return container.innerHTML.includes('2,595.51');
  });
  assert.ok(painted, 'expected the snapshot to render');
});

await test('initLiveIndex keeps the last snapshot and marks stale data on failed refresh', async function () {
  const container = makeContainer();
  const state = { fail: false };
  const refresh = initLiveIndex(container, fakeFetchFactory(state));

  await waitFor(function hasValue() {
    return container.innerHTML.includes('2,595.51');
  });

  state.fail = true;
  await refresh();
  assert.ok(container.innerHTML.includes('2,595.51'));
  assert.ok(container.innerHTML.includes('Showing last known data'));
});

await test('initLiveIndex shows unavailable when the first fetch fails', async function () {
  const container = makeContainer();
  initLiveIndex(container, fakeFetchFactory({ fail: true }));

  const painted = await waitFor(function hasMessage() {
    return container.innerHTML.includes('Live index data unavailable');
  });
  assert.ok(painted, 'expected the unavailable state to render');
});

await test('initLiveIndex wires the refresh button through event delegation', async function () {
  const container = makeContainer();
  initLiveIndex(container, fakeFetchFactory({ fail: false }));
  await waitFor(function hasValue() {
    return container.innerHTML.includes('2,595.51');
  });

  let clicked = false;
  container.click({
    closest: function closest(selector) {
      if (selector === '.js-live-index-refresh') {
        clicked = true;
        return {};
      }
      return null;
    },
  });
  assert.ok(clicked, 'expected the click handler to detect the refresh button');
});

await test('index.html contains the live index section above the market summary', function () {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const liveIndexAt = html.indexOf('id="live-index"');
  const kpiAt = html.indexOf('id="kpi-grid"');
  assert.ok(liveIndexAt !== -1, 'expected a #live-index container');
  assert.ok(kpiAt !== -1, 'expected the market summary section');
  assert.ok(liveIndexAt < kpiAt, 'expected the live index section above the market summary');
  assert.ok(html.includes('aria-labelledby="live-index-heading"'));
});

await test('app.js wires initLiveIndex independently of loadScrips', function () {
  const source = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.ok(source.includes("import { initLiveIndex } from './ui/live-index.js';"));
  const initIndexAt = source.indexOf('initLiveIndex(');
  const loadScripsAt = source.indexOf('await loadScrips();');
  assert.ok(initIndexAt !== -1, 'expected initLiveIndex to be called');
  assert.ok(initIndexAt < loadScripsAt, 'expected initLiveIndex to run before loadScrips');
});

await test('live index auto-refreshes every 30 seconds by default', async function () {
  const intervals = [];
  const originalSetInterval = globalThis.setInterval;
  const originalWindow = globalThis.window;
  globalThis.window = {};
  globalThis.setInterval = function capture(fn, ms) {
    intervals.push(ms);
    return 0;
  };

  try {
    const container = makeContainer();
    initLiveIndex(container, fakeFetchFactory({ fail: false }));
    await waitFor(function hasValue() {
      return container.innerHTML.includes('2,595.51');
    });
  } finally {
    globalThis.setInterval = originalSetInterval;
    globalThis.window = originalWindow;
  }

  assert.equal(intervals.length, 1, 'expected one poll timer');
  assert.equal(intervals[0], 30000);
});
