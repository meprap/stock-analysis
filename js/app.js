import { fetchNepseData } from './data/nepse-data.js';
import { annotateScrip, rankTop10 } from './core/analysis.js';
import { formatDateTimeNPT } from './utils/format.js';
import { initThemeToggle } from './ui/theme-toggle.js';
import { renderKpis } from './ui/kpi-cards.js';
import { renderTop10 } from './ui/top10.js';
import { initScreener } from './ui/screener.js';

let openScrip = (scrip) => {
  console.log('openScrip seam: ' + scrip.symbol);
};

async function loadScrips() {
  const scrips = await fetchNepseData();
  const annotated = scrips.map((scrip) => annotateScrip(scrip));

  window.__nepseState = { annotated };

  renderKpis(document.querySelector('#kpi-grid'), annotated);
  renderTop10(document.querySelector('#top10-body'), rankTop10(annotated), (scrip) => openScrip(scrip));
  initScreener({
    container: document.querySelector('[aria-labelledby="screener-heading"]'),
    annotated,
    onSelect: (scrip) => openScrip(scrip),
  });

  const lastUpdated = document.querySelector('#last-updated');
  if (lastUpdated) {
    lastUpdated.textContent = 'Last updated ' + formatDateTimeNPT(new Date());
  }

  console.log('NEPSE data loaded: ' + annotated.length + ' scrips fetched');
  return annotated;
}

async function init() {
  initThemeToggle();
  await loadScrips();
}

init().catch((error) => {
  console.error('Failed to initialize NEPSE screener', error);
});
