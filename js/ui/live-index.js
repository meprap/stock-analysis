import { LIVE_DATA } from '../config.js';
import { fetchNepseIndex } from '../data/nepse-data.js';
import { escapeHtml, formatPct } from '../utils/format.js';
import { iconHtml } from './icons.js';

const POLL_INTERVAL_MS = LIVE_DATA.indexPollMs;
const INDEX_LABEL = 'NEPSE Index';

function formatIndexValue(value) {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function refreshButtonMarkup(disabled) {
  return (
    '<button type="button" class="c-button c-button--ghost js-live-index-refresh"' +
    (disabled ? ' disabled' : '') +
    '>' +
    iconHtml('refresh') +
    '<span>Refresh</span>' +
    '</button>'
  );
}

function rangePosition(snapshot) {
  const high = snapshot.fiftyTwoWeekHigh;
  const low = snapshot.fiftyTwoWeekLow;
  if (!Number.isFinite(high) || !Number.isFinite(low) || high <= low) return null;
  return Math.min(100, Math.max(0, ((snapshot.value - low) / (high - low)) * 100));
}

function changeMarkup(snapshot) {
  if (!Number.isFinite(snapshot.change) || !Number.isFinite(snapshot.perChange)) {
    return '<p class="c-live-index__note">Change unavailable</p>';
  }

  const up = snapshot.change >= 0;
  const arrow = up
    ? iconHtml('arrow-up', 'c-icon--rise')
    : iconHtml('arrow-down', 'c-icon--fall');
  const color = up ? 'var(--market-rise)' : 'var(--signal-sell)';

  return (
    '<p class="c-live-index__change">' +
      '<span class="c-live-index__delta" style="color:' + color + '">' +
        arrow +
        ' ' + formatIndexValue(Math.abs(snapshot.change)) +
        ' <span class="c-live-index__pct">' + formatPct(snapshot.perChange) + '</span>' +
      '</span>' +
    '</p>'
  );
}

function statMarkup(label, value) {
  return (
    '<div class="c-stat col">' +
      '<p class="c-stat__label">' + escapeHtml(label) + '</p>' +
      '<p class="c-stat__value">' + (Number.isFinite(value) ? formatIndexValue(value) : '—') + '</p>' +
    '</div>'
  );
}

function rangeMarkup(snapshot) {
  const position = rangePosition(snapshot);
  if (position === null) {
    return '<p class="c-live-index__note">52-week range unavailable</p>';
  }

  const low = snapshot.fiftyTwoWeekLow;
  const high = snapshot.fiftyTwoWeekHigh;

  return (
    '<div class="c-live-index__range">' +
      '<p class="c-live-index__range-label">52-week range</p>' +
      '<div class="c-range" role="img" aria-label="' +
        escapeHtml(INDEX_LABEL) + ' ' + formatIndexValue(snapshot.value) +
        ' between 52-week low ' + formatIndexValue(low) +
        ' and 52-week high ' + formatIndexValue(high) +
      '">' +
        '<span class="c-range__marker" style="left:' + position + '%"></span>' +
      '</div>' +
      '<div class="c-range__labels d-flex align-items-center justify-content-between gap-2">' +
        '<span class="c-range__label">' + formatIndexValue(low) + '</span>' +
        '<span class="c-range__label">' + formatIndexValue(high) + '</span>' +
      '</div>' +
    '</div>'
  );
}

function statusMarkup(options) {
  if (options.refreshing) {
    return '<span class="c-live-index__status" role="status">Updating…</span>';
  }
  if (options.stale) {
    return '<span class="c-live-index__status" role="status">Showing last known data</span>';
  }
  return '';
}

function dataAsOfMarkup(snapshot) {
  const text = snapshot.generatedTime
    ? 'Data as of ' + snapshot.generatedTime + ' NPT'
    : 'Data as of unavailable';
  return '<p class="c-live-index__meta">' + escapeHtml(text) + '</p>';
}

export function liveIndexMarkup(snapshot, options) {
  const state = options || {};

  return (
    '<div class="c-card c-live-index js-live-index" data-state="' + (state.stale ? 'stale' : 'ok') + '">' +
      '<div class="c-live-index__head d-flex justify-content-between align-items-start gap-3">' +
        '<div class="c-live-index__headline">' +
          '<p class="c-live-index__label">' +
            iconHtml('chart', 'c-icon--accent') +
            escapeHtml(INDEX_LABEL) +
            statusMarkup(state) +
          '</p>' +
          '<p class="c-live-index__value">' + formatIndexValue(snapshot.value) + '</p>' +
          changeMarkup(snapshot) +
        '</div>' +
        refreshButtonMarkup(Boolean(state.refreshing)) +
      '</div>' +
      '<div class="c-live-index__stats row row-cols-1 row-cols-md-3 g-3">' +
        statMarkup('Intraday high', snapshot.high) +
        statMarkup('Intraday low', snapshot.low) +
        statMarkup('Previous close', snapshot.previousClose) +
      '</div>' +
      rangeMarkup(snapshot) +
      dataAsOfMarkup(snapshot) +
    '</div>'
  );
}

export function liveIndexLoadingMarkup() {
  return (
    '<div class="c-card c-live-index js-live-index" data-state="loading">' +
      '<div class="c-live-index__head d-flex justify-content-between align-items-start gap-3">' +
        '<p class="c-live-index__label">' + escapeHtml(INDEX_LABEL) + '</p>' +
        refreshButtonMarkup(true) +
      '</div>' +
      '<p class="c-live-index__value c-live-index__value--loading">Loading…</p>' +
    '</div>'
  );
}

export function liveIndexUnavailableMarkup() {
  return (
    '<div class="c-card c-live-index js-live-index" data-state="unavailable">' +
      '<div class="c-live-index__head d-flex justify-content-between align-items-start gap-3">' +
        '<p class="c-live-index__label">' + escapeHtml(INDEX_LABEL) + '</p>' +
        refreshButtonMarkup(false) +
      '</div>' +
      '<p class="c-live-index__note" role="status">Live index data unavailable. Try again soon.</p>' +
    '</div>'
  );
}

export function renderLiveIndex(container, snapshot, options) {
  if (!container) return;

  if (snapshot) {
    container.innerHTML = liveIndexMarkup(snapshot, options);
    return;
  }

  if (options && options.refreshing) {
    container.innerHTML = liveIndexLoadingMarkup();
    return;
  }

  container.innerHTML = liveIndexUnavailableMarkup();
}

export function initLiveIndex(container, fetchImpl, options) {
  if (!container) return function noop() {};

  const pollIntervalMs = Number(options && options.pollIntervalMs) || POLL_INTERVAL_MS;
  let snapshot = null;
  let refreshing = false;
  let stale = false;

  function paint() {
    if (refreshing && !snapshot) {
      container.innerHTML = liveIndexLoadingMarkup();
      return;
    }
    if (!snapshot) {
      container.innerHTML = liveIndexUnavailableMarkup();
      return;
    }
    container.innerHTML = liveIndexMarkup(snapshot, { refreshing: refreshing, stale: stale });
  }

  async function refresh() {
    if (refreshing) return;

    refreshing = true;
    paint();

    const next = await fetchNepseIndex(fetchImpl);

    refreshing = false;
    if (next) {
      snapshot = next;
      stale = false;
    } else if (snapshot) {
      stale = true;
    }
    paint();
  }

  container.addEventListener('click', function onClick(event) {
    const target = event && event.target;
    if (target && typeof target.closest === 'function' && target.closest('.js-live-index-refresh')) {
      refresh();
    }
  });

  if (typeof window !== 'undefined' && typeof setInterval === 'function') {
    setInterval(function tick() {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        refresh();
      }
    }, pollIntervalMs);
  }

  refresh();
  return refresh;
}
