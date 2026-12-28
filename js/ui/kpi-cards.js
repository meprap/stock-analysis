// KPI summary cards: market-wide counts and leading sector.

import { SIGNALS } from '../config.js';
import { sectorLeader } from '../core/analysis.js';
import { formatPct } from '../utils/format.js';
import { iconHtml } from './icons.js';

const COUNT_DURATION = 0.5;
const ENTER_DURATION = 0.25;

function cubicBezierEase(x1, y1, x2, y2) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  function sampleX(t) {
    return ((ax * t + bx) * t + cx) * t;
  }

  function sampleY(t) {
    return ((ay * t + by) * t + cy) * t;
  }

  function sampleDerivativeX(t) {
    return (3 * ax * t + 2 * bx) * t + cx;
  }

  return function easeOutExpo(progress) {
    if (progress <= 0) return 0;
    if (progress >= 1) return 1;

    let t = progress;
    for (let i = 0; i < 8; i += 1) {
      const error = sampleX(t) - progress;
      if (Math.abs(error) < 1e-6) return sampleY(t);

      const derivative = sampleDerivativeX(t);
      if (Math.abs(derivative) < 1e-6) break;
      t -= error / derivative;
    }

    let low = 0;
    let high = 1;
    t = progress;
    for (let i = 0; i < 20; i += 1) {
      const x = sampleX(t);
      if (Math.abs(x - progress) < 1e-6) break;
      if (x > progress) high = t;
      else low = t;
      t = (low + high) / 2;
    }
    return sampleY(t);
  };
}

const EASE_OUT_EXPO = cubicBezierEase(0.16, 1, 0.3, 1);
const activeMatchers = new WeakMap();

function formatInteger(value) {
  return String(Math.round(value));
}

function renderCard(label, id, initialValue, valueStyle, iconName, iconClass) {
  const style = valueStyle ? ' style="color: ' + valueStyle + '"' : '';
  const icon = iconName
    ? iconHtml(iconName, 'c-kpi__bg-icon ' + iconClass)
    : '';

  return (
    '<article class="c-card c-kpi col d-grid align-content-start gap-2 p-3">' +
      icon +
      '<p class="c-kpi__label">' + label + '</p>' +
      '<p class="c-kpi__value"' + style + ' id="' + id + '">' + initialValue + '</p>' +
    '</article>'
  );
}

function renderTopSectorCard() {
  return (
    '<article class="c-card c-kpi col d-grid align-content-start gap-2 p-3">' +
      iconHtml('trophy', 'c-kpi__bg-icon c-icon--accent') +
      '<p class="c-kpi__label">Top Performing Sector</p>' +
      '<p class="c-kpi__value">' +
        '<span id="kpi-top-sector">\u2014</span> ' +
        '<span class="c-kpi__metric" id="kpi-top-return">+0.00%</span>' +
      '</p>' +
    '</article>'
  );
}

export function renderKpis(container, annotated) {
  if (!container || !Array.isArray(annotated)) return;

  const total = annotated.length;
  const green = annotated.filter((scrip) => scrip.signal === SIGNALS.BUY).length;
  const red = annotated.filter((scrip) => scrip.signal === SIGNALS.SELL).length;
  const leader = sectorLeader(annotated);
  const topSector = leader.sector || '\u2014';

  const previousMatcher = activeMatchers.get(container);
  if (previousMatcher && typeof previousMatcher.revert === 'function') {
    previousMatcher.revert();
  }

  container.innerHTML = [
    renderCard('Total Analyzed', 'kpi-total', '0', null, 'chart', 'c-icon--muted'),
    renderCard('Green Signals', 'kpi-green', '0', 'var(--signal-buy)', 'check', 'c-icon--buy'),
    renderCard('Red Signals', 'kpi-red', '0', 'var(--signal-sell)', 'close', 'c-icon--sell'),
    renderTopSectorCard(),
  ].join('');

  const elements = {
    total: container.querySelector('#kpi-total'),
    green: container.querySelector('#kpi-green'),
    red: container.querySelector('#kpi-red'),
    topSector: container.querySelector('#kpi-top-sector'),
    topReturn: container.querySelector('#kpi-top-return'),
  };

  function setFinalValues() {
    if (elements.total) elements.total.textContent = formatInteger(total);
    if (elements.green) elements.green.textContent = formatInteger(green);
    if (elements.red) elements.red.textContent = formatInteger(red);
    if (elements.topSector) elements.topSector.textContent = topSector;
    if (elements.topReturn) elements.topReturn.textContent = formatPct(leader.avgReturnPct);
  }

  const gsap = typeof window !== 'undefined' ? window.gsap : undefined;
  if (!gsap || typeof gsap.matchMedia !== 'function') {
    setFinalValues();
    return;
  }

  function animateCount(element, target, formatter) {
    if (!element) return;
    const proxy = { value: 0 };
    gsap.to(proxy, {
      value: target,
      duration: COUNT_DURATION,
      ease: EASE_OUT_EXPO,
      onUpdate() {
        element.textContent = formatter(proxy.value);
      },
      onComplete() {
        element.textContent = formatter(target);
      },
    });
  }

  const mm = gsap.matchMedia();
  activeMatchers.set(container, mm);

  mm.add(
    {
      reduceMotion: '(prefers-reduced-motion: reduce)',
      noMotion: '(prefers-reduced-motion: no-preference)',
    },
    function handleMotionPreference(context) {
      if (context.conditions.reduceMotion || !context.conditions.noMotion) {
        setFinalValues();
        return;
      }

      const cards = Array.from(container.querySelectorAll('.c-kpi'));
      if (cards.length > 0) {
        const timeline = gsap.timeline();
        gsap.set(cards, { opacity: 0, y: 8 });
        timeline.to(cards, {
          opacity: 1,
          y: 0,
          duration: ENTER_DURATION,
          ease: EASE_OUT_EXPO,
        });
      }

      if (elements.topSector) elements.topSector.textContent = topSector;
      animateCount(elements.total, total, formatInteger);
      animateCount(elements.green, green, formatInteger);
      animateCount(elements.red, red, formatInteger);
      animateCount(elements.topReturn, leader.avgReturnPct, formatPct);
    }
  );
}
