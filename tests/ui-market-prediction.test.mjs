import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const assert = require('assert').strict;

import { marketPredictionMarkup, renderMarketPrediction } from '../js/ui/market-prediction.js';

const bullish = {
  bias: 'Bullish',
  confidence: 72,
  drivers: [
    { label: 'Trend breadth', detail: '96% above SMA20' },
    { label: 'Volume participation', detail: '2.4x avg volume' },
  ],
  stats: {
    total: 12,
    buyCount: 10,
    sellCount: 1,
    aboveSmaPct: 96,
    avgReturnPct: 8.4,
    avgVolumeSurge: 2.4,
    medianRsi: 61,
  },
};

{
  const html = marketPredictionMarkup(bullish);
  assert.ok(html.includes('Tomorrow\u2019s Market Outlook'));
  assert.ok(html.includes('How sure we are:'));
  assert.ok(html.includes('Fairly sure'));
  assert.ok(html.includes('72%'));
  assert.ok(!html.includes('72% confidence'));
  assert.ok(html.includes('Trend breadth'));
  assert.ok(html.includes('96% above SMA20'));
  assert.ok(html.includes('Volume participation'));
  assert.ok(html.includes('2.4x avg volume'));
  assert.ok(html.includes('This is only an estimate based on recent market activity\u2014not financial advice.'));
  assert.ok(html.includes('c-card'));
  assert.ok(html.includes('js-market-prediction'));
}

{
  const low = marketPredictionMarkup({ ...bullish, confidence: 24 });
  assert.ok(low.includes('Not very sure'));
}

{
  const moderate = marketPredictionMarkup({ ...bullish, confidence: 25 });
  assert.ok(moderate.includes('Somewhat sure'));
}

{
  const strong = marketPredictionMarkup({ ...bullish, confidence: 75 });
  assert.ok(strong.includes('Very sure'));
}

{
  const html = marketPredictionMarkup(bullish);
  assert.ok(html.includes('market-direction'));
  assert.ok(html.includes('market-direction--up'));
  assert.ok(html.includes('data-direction="up"'));
  assert.ok(html.includes('Market likely goes UP tomorrow'));
  assert.ok(html.indexOf('Market likely goes UP tomorrow') < html.indexOf('How sure we are:'));
}

{
  const bearish = {
    ...bullish,
    bias: 'Bearish',
  };
  const html = marketPredictionMarkup(bearish);
  assert.ok(html.includes('market-direction'));
  assert.ok(html.includes('market-direction--down'));
  assert.ok(html.includes('data-direction="down"'));
  assert.ok(html.includes('Market likely goes DOWN tomorrow'));
  assert.ok(!html.includes('Bearish'));
}

{
  const neutral = {
    ...bullish,
    bias: 'Neutral',
    confidence: 0,
  };
  const html = marketPredictionMarkup(neutral);
  assert.ok(html.includes('market-direction--flat'));
  assert.ok(html.includes('data-direction="flat"'));
  assert.ok(html.includes('Market may stay FLAT tomorrow'));
}

{
  const insufficientHtml = marketPredictionMarkup({
    bias: 'Insufficient Data',
    confidence: 0,
    drivers: [],
    stats: null,
  });

  assert.ok(!insufficientHtml.includes('Insufficient Data'));
  assert.ok(insufficientHtml.includes('We need more market data before making an estimate.'));
  assert.ok(!insufficientHtml.includes('Not enough analyzed scrips yet'));
  assert.ok(insufficientHtml.includes('market-direction--unknown'));
  assert.ok(insufficientHtml.includes('data-direction="unknown"'));
  assert.ok(insufficientHtml.includes('Not enough data to tell yet'));
}

{
  const mixedHtml = marketPredictionMarkup({
    bias: 'Neutral',
    confidence: 0,
    drivers: [],
    stats: null,
  });
  assert.ok(mixedHtml.includes('The signals are mixed, so there is no clear direction yet.'));
}

{
  const unsafeHtml = marketPredictionMarkup({
    bias: '<script>alert(1)</script>',
    confidence: 10,
    drivers: [{ label: '<img src=x>', detail: '<b>note</b>' }],
    stats: null,
  });

  assert.ok(!unsafeHtml.includes('<script>alert(1)</script>'));
  assert.ok(unsafeHtml.includes('&lt;img'));
  assert.ok(!unsafeHtml.includes('<img'));
  assert.ok(unsafeHtml.includes('&lt;b&gt;'));
}

{
  const prediction = {
    ...bullish,
    explanation: 'The 30-day market signal leans strong bullish for the next session, with trend breadth and volume participation pointing higher.',
  };
  const html = marketPredictionMarkup(prediction);

  assert.ok(html.includes('prediction-explanation'));
  assert.ok(html.includes('The 30-day market signal leans strong bullish'));
  assert.ok(html.indexOf('How sure we are:') < html.indexOf('prediction-explanation'));
  assert.ok(html.indexOf('prediction-explanation') < html.indexOf('Why we think so'));
}

{
  const unsafeHtml = marketPredictionMarkup({
    bias: 'Neutral',
    confidence: 0,
    drivers: [],
    stats: {
      total: 1,
      buyCount: 0,
      sellCount: 0,
      aboveSmaPct: 50,
      avgReturnPct: 0,
      avgVolumeSurge: 1,
      medianRsi: 50,
    },
    explanation: '<script>alert(1)</script>',
  });

  assert.ok(unsafeHtml.includes('&lt;script&gt;'));
  assert.ok(!unsafeHtml.includes('<script>alert(1)</script>'));
}

{
  const container = { innerHTML: '' };
  renderMarketPrediction(container, bullish);
  assert.equal(container.innerHTML, marketPredictionMarkup(bullish));
}

{
  assert.doesNotThrow(() => renderMarketPrediction(null, bullish));
}

{
  const cssSource = fs.readFileSync(new URL('../assets/css/app.css', import.meta.url), 'utf8');

  assert.ok(cssSource.includes('.market-direction'));
  assert.ok(cssSource.includes('.market-direction--up'));
  assert.ok(cssSource.includes('.market-direction--down'));
  assert.ok(cssSource.includes('.market-direction--flat'));
  assert.ok(cssSource.includes('.market-direction--unknown'));
  assert.ok(cssSource.includes('--market-rise: #1C6E4A;'));
  assert.ok(cssSource.includes('--market-fall: #B02A1E;'));
  assert.ok(cssSource.includes('--market-rise: #5FB47E;'));
  assert.ok(cssSource.includes('--market-fall: #EF7263;'));
  assert.ok(cssSource.includes('--font-display: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;'));
  assert.ok(cssSource.includes('--font-ui: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;'));
  assert.ok(cssSource.includes('--font-mono: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;'));
  assert.ok(cssSource.includes('--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);'));
}

{
  const indexSource = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const appSource = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

  assert.ok(indexSource.includes('aria-labelledby="market-prediction-heading"'));
  assert.ok(indexSource.includes('id="market-prediction-heading"'));
  assert.ok(indexSource.includes('id="market-prediction"'));
  assert.ok(indexSource.includes('class="fs-5 visually-hidden">Tomorrow\u2019s Market Outlook</h2>'));
  assert.ok(!indexSource.includes('>Market bias<'));
  assert.ok(indexSource.indexOf('id="market-prediction"') < indexSource.indexOf('id="top10-heading"'));

  assert.ok(appSource.includes('predictNextSessionBias'));
  assert.ok(appSource.includes('renderMarketPrediction'));
  assert.ok(appSource.includes('#market-prediction'));
}

console.log('ui-market-prediction: all tests passed');
