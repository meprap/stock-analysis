import { escapeHtml } from '../utils/format.js';
import { iconHtml } from './icons.js';

const DISCLAIMER = 'This is only an estimate based on recent market activity\u2014not financial advice.';
const EMPTY_PREDICTION = {
  bias: 'Insufficient Data',
  confidence: 0,
  drivers: [],
  stats: null,
};

function numberValue(value, fallback = 0) {
  return Number.isFinite(value) ? value : fallback;
}

function directionInfo(bias) {
  if (bias === 'Bullish') {
    return {
      direction: 'up',
      text: 'Market likely goes UP tomorrow',
      className: 'market-direction--up',
      icon: 'arrow-up',
      iconMod: 'c-icon--rise',
    };
  }

  if (bias === 'Bearish') {
    return {
      direction: 'down',
      text: 'Market likely goes DOWN tomorrow',
      className: 'market-direction--down',
      icon: 'arrow-down',
      iconMod: 'c-icon--fall',
    };
  }

  if (bias === 'Neutral') {
    return {
      direction: 'flat',
      text: 'Market may stay FLAT tomorrow',
      className: 'market-direction--flat',
      icon: 'arrow-up',
      iconMod: 'c-icon--muted',
    };
  }

  return {
    direction: 'unknown',
    text: 'Not enough data to tell yet',
    className: 'market-direction--unknown',
    icon: 'arrow-up',
    iconMod: 'c-icon--muted',
  };
}

function directionMarkup(bias) {
  const info = directionInfo(bias);

  return (
    '<div class="market-direction ' + info.className + ' js-market-direction d-flex align-items-center justify-content-between gap-3" data-direction="' + escapeHtml(info.direction) + '">' +
      iconHtml(info.icon, info.iconMod) +
      '<span class="market-direction__text">' + escapeHtml(info.text) + '</span>' +
    '</div>'
  );
}

function driverItemsMarkup(drivers) {
  if (drivers.length === 0) return '';

  const items = drivers.map((driver) => {
    return (
      '<li class="c-prediction__driver">' +
        '<span class="c-prediction__driver-label">' + escapeHtml(driver.label) + '</span> ' +
        '<span class="c-prediction__driver-detail">' + escapeHtml(driver.detail) + '</span>' +
      '</li>'
    );
  }).join('');

  return '<ul class="c-prediction__drivers">' + items + '</ul>';
}

function driversHeadingMarkup(drivers) {
  if (drivers.length === 0) return '';
  return '<p class="c-prediction__drivers-heading">Why we think so</p>';
}

function hasText(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function explanationMarkup(prediction) {
  if (!hasText(prediction.explanation)) return '';

  return '<p class="prediction-explanation">' + escapeHtml(prediction.explanation) + '</p>';
}

function supportTextMarkup(prediction, drivers) {
  if (hasText(prediction.explanation)) return '';

  if (prediction.bias === 'Insufficient Data') {
    return '<p class="c-prediction__support">We need more market data before making an estimate.</p>';
  }

  if (drivers.length === 0) {
    return '<p class="c-prediction__support">The signals are mixed, so there is no clear direction yet.</p>';
  }

  return '';
}

function confidenceLabel(confidence) {
  if (confidence >= 75) return 'Very sure';
  if (confidence >= 50) return 'Fairly sure';
  if (confidence >= 25) return 'Somewhat sure';
  return 'Not very sure';
}

function confidenceMarkup(confidence) {
  return (
    '<p class="c-prediction__confidence">How sure we are: ' +
      '<span class="market-confidence__strength">' + confidenceLabel(confidence) + '</span> ' +
      '<span class="c-prediction__confidence-value">\u00b7 ' + confidence + '%</span>' +
    '</p>'
  );
}

export function marketPredictionMarkup(prediction) {
  const safePrediction = prediction || EMPTY_PREDICTION;
  const drivers = Array.isArray(safePrediction.drivers)
    ? safePrediction.drivers.filter(Boolean)
    : [];
  const confidence = Math.max(0, Math.min(100, Math.round(numberValue(safePrediction.confidence))));
  const bias = safePrediction.bias || 'Insufficient Data';

  return (
    '<article class="c-card c-prediction js-market-prediction">' +
      '<h3 class="c-prediction__title">Tomorrow\u2019s Market Outlook</h3>' +
      directionMarkup(bias) +
      confidenceMarkup(confidence) +
      explanationMarkup(safePrediction) +
      driversHeadingMarkup(drivers) +
      driverItemsMarkup(drivers) +
      supportTextMarkup(safePrediction, drivers) +
      '<p class="c-prediction__disclaimer">' + escapeHtml(DISCLAIMER) + '</p>' +
    '</article>'
  );
}

export function renderMarketPrediction(container, prediction) {
  if (!container) return;
  container.innerHTML = marketPredictionMarkup(prediction);
}
