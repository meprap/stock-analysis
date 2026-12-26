import { fetchGoldPrice, indicativeGoldPrice, computeNepalPrice } from '../data/gold-data.js';
import { escapeHtml, formatPct, formatNpr } from '../utils/format.js';

const POLL_INTERVAL_MS = 30000;
const LABEL = 'International Gold Price';

// Sensitivity for tomorrow's probability model: each 1% of today's move
// shifts tomorrow's probability by this many points.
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
  if (!isoString) return 'unavailable';
  return new Date(isoString).toLocaleString('en-GB', {
    timeZone: 'Asia/Kathmandu',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function refreshButtonMarkup(disabled) {
  return (
    '<button type="button" class="c-button c-button--ghost js-gold-refresh"' +
    (disabled ? ' disabled' : '') +
    '>Refresh</button>'
  );
}

function statusMarkup(options) {
  if (options.refreshing) {
    return '<span class="c-gold__status" role="status">Updating…</span>';
  }
  if (options.stale) {
    return '<span class="c-gold__status" role="status">Showing last known data</span>';
  }
  return '';
}

// Derives tomorrow's price movement probability for the Nepal market from
// today's international gold trend. Only shows a real probability when both
// current and previous prices are live (non-indicative); otherwise steady 50%.
function tomorrowProbabilityMarkup(data, prevPrice) {
  const isReal = data.indicative !== true;
  const hasRealPrev = prevPrice !== null;

  if (!isReal || !hasRealPrev) {
    return (
      '<p class="c-gold__tomorrow">' +
      '<span class="c-gold__tomorrow-label">Tomorrow’s Nepal gold:</span> ' +
      '<span class="c-gold__tomorrow-prob" style="color:var(--text-muted)">Steady · 50% up / 50% down</span>' +
      '</p>'
    );
  }

  const todayChangePct = ((data.price - prevPrice) / prevPrice) * 100;
  const upProb = Math.min(PROB_MAX, Math.max(PROB_MIN, Math.round(50 + todayChangePct * PROB_SENSITIVITY)));
  const downProb = 100 - upProb;
  const likely = upProb > downProb ? 'rise' : upProb < downProb ? 'fall' : 'steady';
  const likelyColor =
    likely === 'rise' ? 'var(--market-rise)' : likely === 'fall' ? 'var(--signal-sell)' : 'var(--text-muted)';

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

// Today’s change vs previous stored price (live data only).
function changeMarkup(data, prevPrice) {
  const isReal = data.indicative !== true;
  const hasRealPrev = prevPrice !== null;

  if (!isReal || !hasRealPrev) {
    return (
      '<p class="c-gold__change">' +
      '<span class="c-gold__delta" style="color:var(--text-muted)">—</span>' +
      '</p>'
    );
  }

  const perChange = ((data.price - prevPrice) / prevPrice) * 100;
  const up = perChange >= 0;
  const glyph = perChange !== 0 ? (up ? '▲' : '▼') : '—';
  const color = perChange !== 0 ? (up ? 'var(--market-rise)' : 'var(--signal-sell)') : 'var(--text-muted)';

  return (
    '<p class="c-gold__change">' +
    '<span class="c-gold__delta" style="color:' + color + '">' +
    glyph + ' ' + formatPct(perChange) +
    '</span>' +
    '</p>'
  );
}

// Nepal-market price line: per tola and per 10g in NPR, inclusive of all taxes.
function nepalPriceMarkup(data) {
  const hasForex = data.forexRate !== null && typeof data.forexRate === 'number';
  if (!hasForex) {
    return (
      '<p class="c-gold__nepal">' +
      '<span class="c-gold__nepal-label">Today in Nepal:</span> ' +
      '<span class="c-gold__nepal-value" style="color:var(--text-muted)">NPR — (forex unavailable)</span>' +
      '</p>'
    );
  }

  const np = computeNepalPrice(data.price, data.forexRate);
  const forexIndicative = data.forexIndicative === true;
  const rateText = formatNpr(data.forexRate);

  return (
    '<p class="c-gold__nepal">' +
    '<span class="c-gold__nepal-label">Today in Nepal (incl. taxes):</span> ' +
    '<span class="c-gold__nepal-value">' +
    formatNpr(np.finalPerTolaNpr) + ' / tola · ' + formatNpr(np.finalPer10gNpr) + ' / 10g' +
    '</span>' +
    '<span class="c-gold__nepal-breakdown">' +
    'Base ' + formatNpr(np.basePerTolaNpr) + ' / tola · ' +
    'Customs ' + np.customsDutyPct + '% ' + formatNpr(np.customsDutyPerTolaNpr) + ' · ' +
    'VAT ' + np.vatPct + '% ' + formatNpr(np.vatPerTolaNpr) +
    '</span>' +
    '<span class="c-gold__nepal-rate">' + rateText + ' USD/NPR' + (forexIndicative ? ' (indicative rate)' : '') + '</span>' +
    '</p>'
  );
}

function goldMarkup(data, options) {
  const state = options || {};
  const updated = data.updatedAt ? 'Data as of ' + formatNpt(data.updatedAt) + ' NPT' : 'Data as of unavailable';

  return (
    '<div class="c-card c-gold-price js-gold-price" data-state="' + (state.stale ? 'stale' : 'ok') + '">' +
      '<div class="c-gold__head d-flex justify-content-between align-items-start gap-3">' +
        '<div class="c-gold__headline">' +
          '<p class="c-gold__label">' +
            '<span class="c-dot" aria-hidden="true"></span>' +
            escapeHtml(LABEL) +
            statusMarkup(state) +
          '</p>' +
          '<p class="c-gold__value">' + formatUsd(data.price) + ' / oz</p>' +
          changeMarkup(data, state.prevPrice) +
          tomorrowProbabilityMarkup(data, state.prevPrice) +
          nepalPriceMarkup(data) +
        '</div>' +
        refreshButtonMarkup(Boolean(state.refreshing)) +
      '</div>' +
      '<p class="c-gold__meta">' + escapeHtml(updated) + (data.indicative ? ' (indicative)' : '') + '</p>' +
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
      '<p class="c-gold__note" role="status">Live gold price unavailable. Try again soon.</p>' +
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

  const pollIntervalMs = Number(POLL_INTERVAL_MS);
  let data = indicativeGoldPrice();
  let refreshing = false;
  let stale = false;
  let prevPrice = null;

  function paint() {
    container.innerHTML = goldMarkup(data, { refreshing: refreshing, stale: stale, prevPrice: prevPrice });
  }

  async function refresh() {
    if (refreshing) return;

    refreshing = true;
    paint();

    const next = await fetchGoldPrice(fetchImpl);

    refreshing = false;
    if (next) {
      // Only track previous price for real (non-indicative) data so the
      // probability stays steady when running on indicative quotes.
      if (next.indicative !== true) {
        prevPrice = data.indicative !== true ? data.price : null;
      }
      data = next;
      stale = false;
    } else if (data) {
      stale = true;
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
    }, pollIntervalMs);
  }

  paint();
  refresh();
  return refresh;
}
