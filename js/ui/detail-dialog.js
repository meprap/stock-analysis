// Scrip detail dialog: header, key stats, signal breakdown, price/SMA20 chart
// and the P&L calculator. The chart is theme-aware and honours reduced motion.

import { SIGNALS } from '../config.js';
import { escapeHtml, formatNpr, formatSurge, formatVolume } from '../utils/format.js';
import { iconHtml } from './icons.js';
import { initCalculator } from './calculator.js';

export const PRICE_COLORS = { light: '#2563eb', dark: '#58a6ff' };

function signalClass(signal) {
  if (signal === SIGNALS.BUY) return 'c-badge--buy';
  if (signal === SIGNALS.SELL) return 'c-badge--sell';
  return 'c-badge--hold';
}

function statCell(label, value) {
  return (
    '<div class="c-dialog__stat">' +
      '<p class="c-dialog__stat-label">' + escapeHtml(label) + '</p>' +
      '<p class="c-dialog__stat-value c-table__num">' + escapeHtml(value) + '</p>' +
    '</div>'
  );
}

export function detailHeaderMarkup(scrip) {
  return (
    '<span class="c-dialog__symbol">' + escapeHtml(scrip.symbol) + '</span> ' +
    '<span class="c-dialog__company">' + escapeHtml(scrip.companyName || '') + '</span>' +
    '<span class="c-dialog__meta">' +
      '<span class="c-dialog__sector">' + escapeHtml(scrip.sector || '') + '</span>' +
      '<span class="c-badge ' + signalClass(scrip.signal) + '">' + escapeHtml(scrip.signal || '') + '</span>' +
    '</span>'
  );
}

export function detailStatsMarkup(scrip) {
  const metrics = scrip.metrics || {};
  const stats = [
    ['LTP', formatNpr(scrip.ltp)],
    ['Prev close', formatNpr(scrip.prevClose)],
    ['30D high', formatNpr(scrip.high30d)],
    ['30D low', formatNpr(scrip.low30d)],
    ['RSI (14)', Number.isFinite(Number(scrip.rsi14)) ? Number(scrip.rsi14).toFixed(2) : '\u2014'],
    ['SMA20', formatNpr(scrip.sma20)],
    ['Avg volume', formatVolume(scrip.avgVolume30d)],
    ['Vol surge', formatSurge(metrics.volumeSurge)],
  ];

  return (
    '<div class="c-dialog__stat-grid">' +
      stats.map(function toStat(entry) {
        return statCell(entry[0], entry[1]);
      }).join('') +
    '</div>'
  );
}

export function detailBreakdownMarkup(scrip) {
  const reasons = Array.isArray(scrip.reasons) ? scrip.reasons : [];
  const items = reasons.map(function toReason(reason) {
    const pass = Boolean(reason.pass);
    return (
      '<li class="c-dialog__reason c-dialog__reason--' + (pass ? 'pass' : 'fail') + '">' +
        '<span class="c-dialog__reason-icon" aria-hidden="true">' +
          (pass ? iconHtml('check', 'c-icon--buy') : iconHtml('close', 'c-icon--sell')) +
        '</span>' +
        '<span class="c-dialog__reason-label">' + escapeHtml(reason.metric) + '</span>' +
        '<span class="c-dialog__reason-detail">' + escapeHtml(reason.detail) + '</span>' +
      '</li>'
    );
  }).join('');

  return (
    '<div class="c-dialog__breakdown-head d-flex align-items-center justify-content-between gap-2">' +
      '<span class="c-badge ' + signalClass(scrip.signal) + '">' + escapeHtml(scrip.signal || '') + '</span>' +
      '<span class="c-dialog__sector">' + escapeHtml(scrip.sector || '') + '</span>' +
    '</div>' +
    '<ul class="c-dialog__reasons">' + items + '</ul>'
  );
}

// 30-day price series plus a 20-day simple moving average. The SMA is null for
// the first 19 points so the line starts where it has enough history.
export function chartSeries(scrip) {
  const history = Array.isArray(scrip.history30d) ? scrip.history30d : [];
  const labels = history.map(function toLabel(point) {
    return point.date;
  });
  const price = history.map(function toClose(point) {
    return Number(point.close);
  });
  const sma20 = price.map(function toSma(_close, index) {
    if (index < 19) return null;
    let sum = 0;
    for (let cursor = index - 19; cursor <= index; cursor += 1) sum += price[cursor];
    return Math.round((sum / 20) * 100) / 100;
  });

  return { labels: labels, price: price, sma20: sma20 };
}

function readTheme() {
  const hasDocument = typeof document !== 'undefined' && document.documentElement;
  const style = hasDocument ? getComputedStyle(document.documentElement) : null;
  const read = function readToken(name, fallback) {
    const value = style ? style.getPropertyValue(name).trim() : '';
    return value || fallback;
  };
  const dark = hasDocument && document.documentElement.getAttribute('data-bs-theme') === 'dark';
  const reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return {
    price: dark ? PRICE_COLORS.dark : PRICE_COLORS.light,
    muted: read('--text-muted', '#6E655A'),
    grid: read('--border-subtle', '#E4DCCE'),
    reduced: reduced,
  };
}

export function initDetailDialog(dialogEl) {
  if (!dialogEl || typeof dialogEl !== 'object') {
    return { open: function noop() {} };
  }

  const titleEl = dialogEl.querySelector('#dialog-title');
  const statsEl = dialogEl.querySelector('#dialog-stats');
  const breakdownEl = dialogEl.querySelector('#dialog-breakdown');
  const chartWrap = dialogEl.querySelector('#dialog-chart-wrap');
  const calcForm = dialogEl.querySelector('#calc-form');
  const closeBtn = dialogEl.querySelector('.c-dialog__close');
  let chart = null;

  function destroyChart() {
    if (chart && typeof chart.destroy === 'function') chart.destroy();
    chart = null;
  }

  function renderChart(scrip) {
    if (!chartWrap) return;
    destroyChart();
    chartWrap.innerHTML = '';

    const ChartCtor = typeof window !== 'undefined' ? window.Chart : undefined;
    if (typeof ChartCtor !== 'function') {
      chartWrap.innerHTML = '<p class="c-dialog__placeholder">Chart unavailable offline.</p>';
      return;
    }

    const canvas = document.createElement('canvas');
    chartWrap.appendChild(canvas);
    const series = chartSeries(scrip);
    const theme = readTheme();

    chart = new ChartCtor(canvas.getContext('2d'), {
      type: 'line',
      data: {
        labels: series.labels,
        datasets: [
          {
            label: scrip.symbol + ' price',
            data: series.price,
            borderColor: theme.price,
            backgroundColor: theme.price,
            borderWidth: 2,
            pointRadius: 0,
            tension: 0.25,
            fill: false,
          },
          {
            label: 'SMA20',
            data: series.sma20,
            borderColor: theme.muted,
            borderDash: [6, 4],
            borderWidth: 1.5,
            pointRadius: 0,
            tension: 0.25,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        animation: theme.reduced ? false : { duration: 600, easing: 'easeOutQuart' },
        plugins: {
          legend: { labels: { color: theme.muted, boxWidth: 12 } },
        },
        scales: {
          x: {
            ticks: { color: theme.muted, maxTicksLimit: 6 },
            grid: { color: theme.grid },
          },
          y: {
            ticks: { color: theme.muted },
            grid: { color: theme.grid },
          },
        },
      },
    });
  }

  function open(scrip) {
    if (!scrip) return;

    if (titleEl) titleEl.innerHTML = detailHeaderMarkup(scrip);
    if (statsEl) statsEl.innerHTML = detailStatsMarkup(scrip);
    if (breakdownEl) breakdownEl.innerHTML = detailBreakdownMarkup(scrip);

    renderChart(scrip);
    initCalculator(calcForm, scrip);

    if (typeof dialogEl.showModal === 'function' && !dialogEl.open) {
      dialogEl.showModal();
    }
  }

  if (closeBtn && typeof closeBtn.addEventListener === 'function') {
    closeBtn.addEventListener('click', function close() {
      if (typeof dialogEl.close === 'function') dialogEl.close();
    });
  }
  if (typeof dialogEl.addEventListener === 'function') {
    dialogEl.addEventListener('close', destroyChart);
  }

  return { open: open };
}
