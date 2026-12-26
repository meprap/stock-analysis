import { fetchNepseData } from './data/nepse-data.js';
import { annotateScrip, rankTop10, rankBottom10 } from './core/analysis.js';
import { predictNextSessionBias } from './core/market-prediction.js';
import { formatDateTimeNPT } from './utils/format.js';
import { initThemeToggle } from './ui/theme-toggle.js';
import { initNav, initHeaderOffset } from './ui/nav.js';
import { renderKpis } from './ui/kpi-cards.js';
import { initLiveIndex } from './ui/live-index.js';
import { renderMarketPrediction } from './ui/market-prediction.js';
import { renderTop10 } from './ui/top10.js';
import { renderTop10Losers } from './ui/top10-losers.js';
import { initLiveGold } from './ui/live-gold.js';
import { initScreener } from './ui/screener.js';
import { initDetailDialog } from './ui/detail-dialog.js';

let openScrip = (scrip) => {
  console.log('openScrip seam: ' + scrip.symbol);
};

async function loadScrips() {
  const fetchImpl = typeof window !== 'undefined' && typeof window.fetch === 'function'
    ? window.fetch.bind(window)
    : null;
  const scrips = await fetchNepseData(fetchImpl);
  const annotated = scrips.map((scrip) => annotateScrip(scrip));

  window.__nepseState = { annotated };

  renderKpis(document.querySelector('#kpi-grid'), annotated);
  renderMarketPrediction(document.querySelector('#market-prediction'), predictNextSessionBias(annotated));
  renderTop10(document.querySelector('#top10-body'), rankTop10(annotated), (scrip) => openScrip(scrip));
  renderTop10Losers(document.querySelector('#top10-losers-body'), rankBottom10(annotated), (scrip) => openScrip(scrip));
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
  initNav();
  initHeaderOffset();

  const detailDialog = initDetailDialog(document.querySelector('#scrip-dialog'));
  openScrip = (scrip) => detailDialog.open(scrip);

  const liveIndexContainer = document.querySelector('#live-index');
  const fetchImpl = typeof window !== 'undefined' && typeof window.fetch === 'function'
    ? window.fetch.bind(window)
    : null;
  initLiveIndex(liveIndexContainer, fetchImpl);
  initLiveGold(document.querySelector('#live-gold'), fetchImpl);

  await loadScrips();
}

init().catch((error) => {
  console.error('Failed to initialize NEPSE screener', error);
});
