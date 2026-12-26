import { top10Cells } from './top10.js';

const ENTER_DURATION = 0.35;
const activeMatchers = new WeakMap();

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

export function renderTop10Losers(tbody, losers, onSelect) {
  if (!tbody || !Array.isArray(losers)) return;

  const previousMatcher = activeMatchers.get(tbody);
  if (previousMatcher && typeof previousMatcher.revert === 'function') {
    previousMatcher.revert();
  }

  tbody.replaceChildren();
  losers.forEach(function (scrip, index) {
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
