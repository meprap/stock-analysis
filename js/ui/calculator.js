// P&L calculator UI inside the scrip detail dialog. Renders the form once per
// open, validates inputs (no NaN ever reaches the output), and shows the
// Nepal-market fee breakdown from computePnl.

import { computePnl } from '../core/profit-loss.js';
import { escapeHtml, formatNpr } from '../utils/format.js';

const DEFAULT_QUANTITY = 10;

const HOLDING_OPTIONS = [
  { value: '100', label: 'Short term (up to 365 days)' },
  { value: '400', label: 'Long term (over 365 days)' },
];

function isBlank(value) {
  return value === '' || value === null || value === undefined;
}

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : NaN;
}

// Validate calculator inputs before doing arithmetic. Returns
// { valid: true, values } or { valid: false, errors } keyed by field.
export function validateCalculatorInput(values) {
  const input = values || {};
  const buyPrice = toNumber(input.buyPrice);
  const quantity = toNumber(input.quantity);
  const sellPrice = toNumber(input.sellPrice);
  const holdingDays = toNumber(input.holdingDays);
  const errors = {};

  if (isBlank(input.buyPrice) || !(buyPrice > 0)) {
    errors.buyPrice = 'Enter a positive buy price.';
  }
  if (isBlank(input.quantity) || !(quantity > 0) || !Number.isInteger(quantity)) {
    errors.quantity = 'Enter a positive whole number of shares.';
  }
  if (isBlank(input.sellPrice) || !(sellPrice > 0)) {
    errors.sellPrice = 'Enter a positive sell price.';
  }
  if (!Number.isFinite(holdingDays) || holdingDays < 0) {
    errors.holdingDays = 'Choose a holding period.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors: errors };
  }

  return {
    valid: true,
    values: { buyPrice: buyPrice, quantity: quantity, sellPrice: sellPrice, holdingDays: holdingDays },
  };
}

function fieldMarkup(config) {
  return (
    '<div class="c-field col-12 col-sm-4">' +
      '<label class="c-field__label" for="' + config.id + '">' + escapeHtml(config.label) + '</label>' +
      config.control +
      '<p class="c-field-error" data-error-for="' + config.id + '" hidden></p>' +
    '</div>'
  );
}

export function calculatorMarkup(scrip) {
  const buyPrice = Number.isFinite(Number(scrip.prevClose)) ? Number(scrip.prevClose) : Number(scrip.ltp);
  const sellPrice = Number(scrip.ltp);
  const options = HOLDING_OPTIONS.map(function toOption(option) {
    return '<option value="' + option.value + '">' + escapeHtml(option.label) + '</option>';
  }).join('');

  return (
    '<div class="c-calc">' +
      '<div class="c-calc__fields row g-3">' +
        fieldMarkup({
          id: 'calc-buy-price',
          label: 'Buy price (Rs.)',
          control:
            '<input id="calc-buy-price" class="c-field__input w-100" type="number" min="0" step="0.01" inputmode="decimal" value="' +
            escapeHtml(String(buyPrice)) + '">',
        }) +
        fieldMarkup({
          id: 'calc-qty',
          label: 'Quantity (shares)',
          control:
            '<input id="calc-qty" class="c-field__input w-100" type="number" min="1" step="1" inputmode="numeric" value="' +
            DEFAULT_QUANTITY + '">',
        }) +
        fieldMarkup({
          id: 'calc-holding',
          label: 'Holding period',
          control: '<select id="calc-holding" class="c-field__select w-100">' + options + '</select>',
        }) +
      '</div>' +
      '<p class="c-calc__sell">Selling now at <strong>' + formatNpr(sellPrice) + '</strong> per share.</p>' +
      '<div class="c-calc__outputs" aria-live="polite"></div>' +
    '</div>'
  );
}

function rowMarkup(label, valueMarkup, modifier) {
  return (
    '<div class="c-calc__row' + (modifier ? ' ' + modifier : '') + '">' +
      '<span class="c-calc__row-label">' + escapeHtml(label) + '</span>' +
      '<span class="c-calc__row-value c-table__num">' + valueMarkup + '</span>' +
    '</div>'
  );
}

export function calculatorResultMarkup(result) {
  const netPnl = Number(result.netPnl);
  const up = netPnl >= 0;
  const glyph = up ? '\u25b2' : '\u25bc';
  const color = up ? 'var(--signal-buy)' : 'var(--signal-sell)';
  const pnlValue =
    '<span style="color:' + color + '">' + glyph + ' ' + formatNpr(Math.abs(netPnl)) + '</span>';

  return (
    '<div class="c-calc__summary">' +
      rowMarkup('Buy cost', formatNpr(result.buyCost)) +
      rowMarkup('Sell commission', formatNpr(result.sellCommission)) +
      rowMarkup('SEBON fee', formatNpr(result.sebonFee)) +
      rowMarkup('DP charge', formatNpr(result.dpCharge)) +
      rowMarkup('Capital gains tax', formatNpr(result.cgt)) +
      rowMarkup('Net receivable', formatNpr(result.netReceivable)) +
      rowMarkup('Net P&L', pnlValue, 'c-calc__row--net') +
    '</div>'
  );
}

export function initCalculator(formEl, scrip) {
  if (!formEl || typeof formEl !== 'object' || !scrip) return null;

  formEl.innerHTML = calculatorMarkup(scrip);

  const buyInput = formEl.querySelector('#calc-buy-price');
  const qtyInput = formEl.querySelector('#calc-qty');
  const holdingSelect = formEl.querySelector('#calc-holding');
  const outputs = formEl.querySelector('.c-calc__outputs');
  const errorEls = {
    buyPrice: formEl.querySelector('[data-error-for="calc-buy-price"]'),
    quantity: formEl.querySelector('[data-error-for="calc-qty"]'),
    holdingDays: formEl.querySelector('[data-error-for="calc-holding"]'),
  };

  function clearErrors() {
    Object.keys(errorEls).forEach(function clear(key) {
      const el = errorEls[key];
      if (!el) return;
      el.hidden = true;
      el.textContent = '';
    });
  }

  function showError(key, message) {
    const el = errorEls[key];
    if (!el) return;
    el.hidden = false;
    el.textContent = message;
  }

  function recompute() {
    clearErrors();
    const check = validateCalculatorInput({
      buyPrice: buyInput ? buyInput.value : '',
      quantity: qtyInput ? qtyInput.value : '',
      sellPrice: scrip.ltp,
      holdingDays: holdingSelect ? holdingSelect.value : NaN,
    });

    if (!check.valid) {
      Object.keys(check.errors).forEach(function show(key) {
        showError(key, check.errors[key]);
      });
      if (outputs) outputs.innerHTML = '<p class="c-calc__hint">Enter valid values to see the estimate.</p>';
      return;
    }

    if (outputs) outputs.innerHTML = calculatorResultMarkup(computePnl(check.values));
  }

  [buyInput, qtyInput, holdingSelect].forEach(function bind(el) {
    if (el && typeof el.addEventListener === 'function') {
      el.addEventListener('input', recompute);
    }
  });
  if (holdingSelect && typeof holdingSelect.addEventListener === 'function') {
    holdingSelect.addEventListener('change', recompute);
  }
  if (typeof formEl.addEventListener === 'function') {
    formEl.addEventListener('submit', function preventSubmit(event) {
      event.preventDefault();
    });
  }

  recompute();
  return recompute;
}
