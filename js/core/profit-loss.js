// Nepal-market P&L math: broker/SEBON/DP fees and CGT on realised gains.
// Pure module: validated inputs in, rounded line items out.

import { FEES } from '../config.js';

// Half-up rounding to 2 decimals, symmetric around zero.
function round2(value) {
  const sign = value < 0 ? -1 : 1;
  return (sign * Math.round((Math.abs(value) + Number.EPSILON) * 100)) / 100;
}

function requirePositiveFinite(name, value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive finite number, got ${String(value)}`);
  }
}

export function computePnl({ buyPrice, quantity, sellPrice, holdingDays }) {
  requirePositiveFinite('buyPrice', buyPrice);
  requirePositiveFinite('quantity', quantity);
  requirePositiveFinite('sellPrice', sellPrice);
  if (typeof holdingDays !== 'number' || !Number.isFinite(holdingDays) || holdingDays < 0) {
    throw new RangeError(`holdingDays must be a non-negative finite number, got ${String(holdingDays)}`);
  }

  const buyTurnover = buyPrice * quantity;
  const sellTurnover = sellPrice * quantity;

  const buyCommission = round2(buyTurnover * FEES.brokerPct);
  const buyCost = round2(buyTurnover + buyCommission);
  const sellCommission = round2(sellTurnover * FEES.brokerPct);
  const sebonFee = round2(sellTurnover * FEES.sebonPct);
  const dpCharge = round2(FEES.dpCharge);

  const grossGain = round2(sellTurnover - sellCommission - sebonFee - dpCharge - buyCost);
  const cgtRate = holdingDays <= FEES.longTermDays ? FEES.cgtShort : FEES.cgtLong;
  const cgt = grossGain > 0 ? round2(grossGain * cgtRate) : 0;
  const netReceivable = round2(sellTurnover - sellCommission - sebonFee - dpCharge - cgt);
  const netPnl = round2(grossGain - cgt);

  return {
    buyCommission,
    buyCost,
    sellCommission,
    sebonFee,
    dpCharge,
    grossGain,
    cgtRate,
    cgt,
    netReceivable,
    netPnl,
  };
}
