// Top 10 momentum leaderboard rows, rendered into the Top 10 table body.

import { SIGNALS } from '../config.js';
import { formatNpr, formatPct, formatSurge } from '../utils/format.js';

const ENTER_DURATION = 0.35;
const ENTER_STAGGER = 0.05;
const activeMatchers = new WeakMap();

function signalClass(signal) {
  if (signal === SIGNALS.BUY) return 'c-badge--buy';
  if (signal === SIGNALS.SELL) return 'c-badge--sell';
  return 'c-badge--hold';
}

function returnMarkup(returnPct) {
  const glyph = returnPct >= 0 ? '▲' : '▼';
  const color = returnPct >= 0 ? 'var(--signal-buy)' : 'var(--signal-sell)';
  return '<span class="num" style="color:' + color + '">' + glyph + ' ' + formatPct(returnPct) + '</span>';
}

function rangeMarkup(scrip) {
  const position = Math.min(100, Math.max(0, scrip.metrics.rangePosition));
  return (
    '<div class="w-100" style="min-width:110px">' +
      '<div class="c-range" role="img" aria-label="LTP ' +
        formatNpr(scrip.ltp) +
        ' between 30D low ' +
        formatNpr(scrip.low30d) +
        ' and 30D high ' +
        formatNpr(scrip.high30d) +
      '">' +
        '<span class="c-range__marker" style="left:' + position + '%"></span>' +
      '</div>' +
      '<div class="d-flex justify-content-between small num">' +
        '<span>' + formatNpr(scrip.low30d) + '</span>' +
        '<span>' + formatNpr(scrip.high30d) + '</span>' +
      '</div>' +
    '</div>'
  );
}

function signalMarkup(scrip) {
  const pulse = scrip.signal === SIGNALS.BUY
    ? '<span class="c-pulse-dot" aria-hidden="true"></span> '
    : '';
  return '<span class="' + signalClass(scrip.signal) + '">' + pulse + scrip.signal + '</span>';
}

function rowMarkup(scrip, rank, onSelect) {
  const row = document.createElement('tr');
  row.tabIndex = 0;
  row.setAttribute('role', 'button');
  row.setAttribute('aria-label', scrip.symbol + ' — open detail');

  row.innerHTML = [
    '<td><span class="badge rounded-pill bg-secondary">#' + rank + '</span></td>',
    '<td><span class="fw-semibold num">' + scrip.symbol + '</span></td>',
    '<td>' + scrip.sector + '</td>',
    '<td class="num">' + formatNpr(scrip.ltp) + '</td>',
    '<td>' + returnMarkup(scrip.metrics.returnPct) + '</td>',
    '<td>' + rangeMarkup(scrip) + '</td>',
    '<td class="num">' + formatSurge(scrip.metrics.volumeSurge) + '</td>',
    '<td>' + signalMarkup(scrip) + '</td>',
  ].join('');

  function open() {
    if (typeof onSelect === 'function') onSelect(scrip);
  }

  row.addEventListener('click', open);
  row.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      open();
    }
  });

  return row;
}

export function renderTop10(tbody, top10, onSelect) {
  if (!tbody || !Array.isArray(top10)) return;

  const previousMatcher = activeMatchers.get(tbody);
  if (previousMatcher && typeof previousMatcher.revert === 'function') {
    previousMatcher.revert();
  }

  tbody.replaceChildren();
  top10.forEach(function (scrip, index) {
    tbody.appendChild(rowMarkup(scrip, index + 1, onSelect));
  });

  const gsap = typeof window !== 'undefined' ? window.gsap : undefined;
  if (!gsap || typeof gsap.matchMedia !== 'function') return;

  const mm = gsap.matchMedia();
  activeMatchers.set(tbody, mm);

  mm.add(
    {
      reduceMotion: '(prefers-reduced-motion: reduce)',
      noMotion: '(prefers-reduced-motion: no-preference)',
    },
    function handleMotionPreference(context) {
      if (context.conditions.reduceMotion || !context.conditions.noMotion) return;

      const rows = Array.from(tbody.querySelectorAll('tr'));
      if (rows.length === 0) return;

      gsap.set(rows, { opacity: 0, y: 10 });
      gsap.to(rows, {
        opacity: 1,
        y: 0,
        duration: ENTER_DURATION,
        stagger: ENTER_STAGGER,
        ease: 'power2.out',
      });
    }
  );
}
