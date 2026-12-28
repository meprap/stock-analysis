import {
  fetchNepalGoldPrice,
  fetchInternationalGoldPrice,
} from '../data/gold-data.js';
import { escapeHtml, formatNpr, formatPct } from '../utils/format.js';
import { iconHtml } from './icons.js';

const POLL_INTERVAL_MS = 30000;
const LABEL = 'Nepal Gold Price — 24K Fine Gold';

const PROB_SENSITIVITY = 2.5;
const PROB_MIN = 15;
const PROB_MAX = 85;

function formatUsd(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatNpt(isoString) {
  if (!isoString || typeof isoString !== 'string') return 'unavailable';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'unavailable';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kathmandu',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function hasHtml(value) {
  return typeof value === 'string' && /[<>]/.test(value);
}

function refreshButtonMarkup(disabled) {
  return (
    '<button type="button" class="c-button c-button--ghost js-gold-refresh"' +
    (disabled ? ' disabled' : '') +
    '>' +
    iconHtml('refresh') +
    '<span>Refresh</span>' +
    '</button>'
  );
}

function statusMarkup(options) {
  if (options.refreshing) {
    return '<span class="c-gold__status" role="status">Updating…</span>';
  }
  if (options.stale) {
    return '<span class="c-gold__status" role="status">Showing last published rate</span>';
  }
  return '';
}

function changeMarkup(data) {
  const prev = data.previousPerTola;
  if (prev === null || prev === undefined) {
    return (
      '<p class="c-gold__change">' +
      '<span class="c-gold__delta" style="color:var(--text-muted)">—</span>' +
      '</p>'
    );
  }

  const change = data.perTola - prev;
  const changeAbs = Math.abs(change);
  const changePct = (change / prev) * 100;

  if (change === 0) {
    return (
      '<p class="c-gold__change">' +
      '<span class="c-gold__delta" style="color:var(--text-muted)">No change vs previous rate</span>' +
      '</p>'
    );
  }

  const up = change > 0;
  const arrow = up
    ? iconHtml('arrow-up', 'c-icon--rise')
    : iconHtml('arrow-down', 'c-icon--fall');
  const color = up ? 'var(--market-rise)' : 'var(--market-fall)';
  const changeFormatted = formatNpr(changeAbs, 0);
  const pctFormatted = (changePct >= 0 ? '+' : '-') + Math.abs(changePct).toFixed(2) + '%';

  return (
    '<p class="c-gold__change">' +
    '<span class="c-gold__delta" style="color:' + color + '">' +
    arrow +
    ' ' + changeFormatted + ' (' + pctFormatted + ') vs previous rate' +
    '</span>' +
    '</p>'
  );
}

function internationalChangeMarkup(data, previousPrice) {
  const isReal = data.indicative !== true;
  const hasRealPrev =
    typeof previousPrice === 'number' && Number.isFinite(previousPrice) && previousPrice > 0;

  if (!isReal || !hasRealPrev) {
    return (
      '<p class="c-gold__change">' +
      '<span class="c-gold__delta" style="color:var(--text-muted)">—</span>' +
      '</p>'
    );
  }

  const perChange = ((data.price - previousPrice) / previousPrice) * 100;
  const up = perChange >= 0;
  const arrow = perChange !== 0
    ? (up ? iconHtml('arrow-up', 'c-icon--rise') : iconHtml('arrow-down', 'c-icon--fall'))
    : iconHtml('arrow-up', 'c-icon--muted');
  const color = perChange !== 0 ? (up ? 'var(--market-rise)' : 'var(--market-fall)') : 'var(--text-muted)';

  return (
    '<p class="c-gold__change">' +
    '<span class="c-gold__delta" style="color:' + color + '">' +
    arrow + ' ' + formatPct(perChange) +
    '</span>' +
    '</p>'
  );
}

function tomorrowProbabilityMarkup(data, previousPrice) {
  const isReal = data.indicative !== true;
  const hasRealPrev =
    typeof previousPrice === 'number' && Number.isFinite(previousPrice) && previousPrice > 0;

  if (!isReal || !hasRealPrev) {
    return (
      '<p class="c-gold__tomorrow">' +
      '<span class="c-gold__tomorrow-label">Tomorrow’s Nepal gold:</span> ' +
      '<span class="c-gold__tomorrow-prob" style="color:var(--text-muted)">Steady · 50% up / 50% down</span>' +
      '</p>'
    );
  }

  const todayChangePct = ((data.price - previousPrice) / previousPrice) * 100;
  const upProb = Math.min(PROB_MAX, Math.max(PROB_MIN, Math.round(50 + todayChangePct * PROB_SENSITIVITY)));
  const downProb = 100 - upProb;
  const likely = upProb > downProb ? 'rise' : upProb < downProb ? 'fall' : 'steady';
  const likelyColor =
    likely === 'rise' ? 'var(--market-rise)' : likely === 'fall' ? 'var(--market-fall)' : 'var(--text-muted)';

  return (
    '<p class="c-gold__tomorrow">' +
    '<span class="c-gold__tomorrow-label">Tomorrow’s Nepal gold:</span> ' +
    '<span class="c-gold__tomorrow-prob" style="color:' + likelyColor + '">' +
    likely.charAt(0).toUpperCase() + likely.slice(1) +
    ' probability: <strong>' + upProb + '% up / ' + downProb + '% down</strong>' +
    '</span>' +
    '</p>'
  );
}

function internationalMarkup(data, previousPrice) {
  if (!data || typeof data !== 'object') return '';
  const updated = 'International data as of ' + formatNpt(data.updatedAt) + ' NPT';

  return (
    '<div class="c-gold__international">' +
      '<p class="c-gold__label">' +
        iconHtml('currency', 'c-icon--accent') +
        'International Gold Price' +
        (data.indicative === true ? ' <span class="c-gold__status">indicative</span>' : '') +
      '</p>' +
      '<p class="c-gold__international-value">' + formatUsd(data.price) + ' / oz</p>' +
      internationalChangeMarkup(data, previousPrice) +
      tomorrowProbabilityMarkup(data, previousPrice) +
      '<p class="c-gold__meta">' + iconHtml('clock', 'c-icon--muted c-icon--sm') + ' ' + escapeHtml(updated) + '</p>' +
    '</div>'
  );
}

function goldMarkup(data, options) {
  const state = options || {};

  if (hasHtml(data.source) || hasHtml(data.publishedAt)) {
    return (
      '<div class="c-card c-gold-price js-gold-price" data-state="unavailable">' +
      '<div class="c-gold__head d-flex justify-content-between align-items-start gap-3">' +
        '<p class="c-gold__label">' + escapeHtml(LABEL) + '</p>' +
        refreshButtonMarkup(false) +
      '</div>' +
      '<p class="c-gold__note" role="status">Nepal gold price unavailable</p>' +
      '</div>'
    );
  }

  const updated = data.publishedAt
    ? 'Rate published ' + formatNpt(data.publishedAt) + ' NPT'
    : 'Data as of unavailable';

  return (
    '<div class="c-card c-gold-price js-gold-price" data-state="' + (state.stale ? 'stale' : 'ok') + '">' +
      '<div class="c-gold__head d-flex justify-content-between align-items-start gap-3">' +
        '<div class="c-gold__headline">' +
          '<p class="c-gold__label">' +
            iconHtml('currency', 'c-icon--accent') +
            escapeHtml(LABEL) +
            statusMarkup(state) +
          '</p>' +
          '<p class="c-gold__value">' + formatNpr(data.perTola, 0) + ' / tola</p>' +
          changeMarkup(data) +
          '<p class="c-gold__teng">' + formatNpr(data.per10g, 0) + ' / 10g</p>' +
        '</div>' +
        refreshButtonMarkup(state.refreshing) +
      '</div>' +
      internationalMarkup(state.international, state.previousInternationalPrice) +
      '<p class="c-gold__meta">' + iconHtml('clock', 'c-icon--muted c-icon--sm') + ' ' + escapeHtml(updated) + ' · Source: ' + escapeHtml(data.source) + '</p>' +
    '</div>'
  );
}

function goldLoadingMarkup() {
  return (
    '<div class="c-card c-gold-price js-gold-price" data-state="loading">' +
      '<div class="c-gold__head d-flex justify-content-between align-items-start gap-3">' +
        '<p class="c-gold__label">' + escapeHtml(LABEL) + '</p>' +
        refreshButtonMarkup(true) +
      '</div>' +
      '<p class="c-gold__value c-gold__value--loading">Loading…</p>' +
    '</div>'
  );
}

function goldUnavailableMarkup() {
  return (
    '<div class="c-card c-gold-price js-gold-price" data-state="unavailable">' +
      '<div class="c-gold__head d-flex justify-content-between align-items-start gap-3">' +
        '<p class="c-gold__label">' + escapeHtml(LABEL) + '</p>' +
        refreshButtonMarkup(false) +
      '</div>' +
      '<p class="c-gold__note" role="status">Nepal gold price unavailable</p>' +
      '</div>'
  );
}

export function renderLiveGold(container, data, options) {
  if (!container) return;

  if (data) {
    container.innerHTML = goldMarkup(data, options);
    return;
  }

  if (options && options.refreshing) {
    container.innerHTML = goldLoadingMarkup();
    return;
  }

  container.innerHTML = goldUnavailableMarkup();
}

export function initLiveGold(container, fetchImpl) {
  if (!container) return function noop() {};

  let data = null;
  let international = null;
  let previousInternationalPrice = null;
  let refreshing = false;
  let stale = false;

  function paint() {
    if (!data) {
      if (refreshing) {
        container.innerHTML = goldLoadingMarkup();
      } else {
        container.innerHTML = goldUnavailableMarkup();
      }
      return;
    }
    container.innerHTML = goldMarkup(data, {
      refreshing: refreshing,
      stale: stale,
      international: international,
      previousInternationalPrice: previousInternationalPrice,
    });
  }

  async function refresh() {
    if (refreshing) return;

    refreshing = true;
    paint();

    let next = null;
    let nextInternational = null;
    try {
      const results = await Promise.allSettled([
        fetchNepalGoldPrice(fetchImpl),
        fetchInternationalGoldPrice(fetchImpl),
      ]);
      next = results[0].status === 'fulfilled' ? results[0].value : null;
      nextInternational = results[1].status === 'fulfilled' ? results[1].value : null;
    } finally {
      refreshing = false;
    }

    if (next) {
      data = next;
      stale = next.stale === true;
    } else if (data) {
      stale = true;
    }

    if (nextInternational) {
      if (nextInternational.indicative !== true) {
        previousInternationalPrice =
          typeof nextInternational.previousPrice === 'number' &&
          Number.isFinite(nextInternational.previousPrice)
            ? nextInternational.previousPrice
            : null;
      } else {
        previousInternationalPrice = null;
      }
      international = nextInternational;
    }

    paint();
  }

  container.addEventListener('click', function onClick(event) {
    const target = event && event.target;
    if (!target || typeof target.closest !== 'function') return;

    if (target.closest('.js-gold-refresh')) {
      refresh();
    }
  });

  if (typeof window !== 'undefined' && typeof setInterval === 'function') {
    setInterval(function tick() {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        refresh();
      }
    }, POLL_INTERVAL_MS);
  }

  paint();
  refresh();
  return refresh;
}
