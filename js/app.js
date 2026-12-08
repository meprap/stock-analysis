import { fetchNepseData } from './data/nepse-data.js';
import { annotateScrip } from './core/analysis.js';
import { formatDateTimeNPT } from './utils/format.js';
import { initThemeToggle } from './ui/theme-toggle.js';
import { renderKpis } from './ui/kpi-cards.js';

let openScrip = () => {};
void openScrip;

async function loadScrips() {
  const scrips = await fetchNepseData();
  const annotated = scrips.map((scrip) => annotateScrip(scrip));

  window.__nepseState = { annotated };

  renderKpis(document.querySelector('#kpi-grid'), annotated);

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
