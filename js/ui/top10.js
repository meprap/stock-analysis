import { SIGNALS } from '../config.js';
import { escapeHtml, formatNpr, formatPct, formatSurge } from '../utils/format.js';
import { iconHtml } from './icons.js';

const ENTER_DURATION = 0.35;
const activeMatchers = new WeakMap();

function signalClass(signal) {
  if (signal === SIGNALS.BUY) return 'c-badge--buy';
  if (signal === SIGNALS.SELL) return 'c-badge--sell';
  return 'c-badge--hold';
}

function returnMarkup(returnPct) {
  const up = returnPct >= 0;
  const arrow = up
    ? iconHtml('arrow-up', 'c-icon--rise')
    : iconHtml('arrow-down', 'c-icon--fall');
  const color = up ? 'var(--signal-buy)' : 'var(--signal-sell)';
  return '<span class="c-table__change" style="color:' + color + '">' + arrow + ' ' + formatPct(returnPct) + '</span>';
}

function rangeMarkup(scrip) {
  const position = Math.min(100, Math.max(0, scrip.metrics.rangePosition));
  return (
    '<div class="c-table__range">' +
      '<div class="c-range" role="img" aria-label="LTP ' +
        formatNpr(scrip.ltp) +
        ' between 30D low ' +
        formatNpr(scrip.low30d) +
        ' and 30D high ' +
        formatNpr(scrip.high30d) +
      '">' +
        '<span class="c-range__marker" style="left:' + position + '%"></span>' +
      '</div>' +
      '<div class="c-range__labels">' +
        '<span class="c-range__label">' + formatNpr(scrip.low30d) + '</span>' +
        '<span class="c-range__label">' + formatNpr(scrip.high30d) + '</span>' +
      '</div>' +
    '</div>'
  );
}

function signalMarkup(scrip) {
  const dot = scrip.signal === SIGNALS.BUY
    ? '<span class="c-dot" aria-hidden="true"></span>'
    : '';
  return '<span class="c-badge ' + signalClass(scrip.signal) + '">' + dot + escapeHtml(scrip.signal) + '</span>';
}

export function top10Cells(scrip, rank) {
  return [
    '<td><span class="c-rank">#' + escapeHtml(rank) + '</span></td>',
    '<td><span class="c-table__symbol">' + escapeHtml(scrip.symbol) + '</span></td>',
    '<td>' + escapeHtml(scrip.sector) + '</td>',
    '<td class="c-table__num">' + formatNpr(scrip.ltp) + '</td>',
    '<td>' + returnMarkup(scrip.metrics.returnPct) + '</td>',
    '<td>' + rangeMarkup(scrip) + '</td>',
    '<td class="c-table__num">' + formatSurge(scrip.metrics.volumeSurge) + '</td>',
    '<td>' + signalMarkup(scrip) + '</td>',
  ];
}

function rowMarkup(scrip, rank, onSelect) {
  const row = document.createElement('tr');
  row.tabIndex = 0;
  row.setAttribute('role', 'button');
  row.setAttribute('aria-label', scrip.symbol + ' — open detail');

  row.innerHTML = top10Cells(scrip, rank).join('');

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

      const timeline = gsap.timeline();
      timeline.to(rows, {
        opacity: 1,
        y: 0,
        duration: ENTER_DURATION,
        stagger: 0.025,
        ease: 'power2.out',
      });
    }
  );
}
