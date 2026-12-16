// Amount formatting for the Pay dues screen (en-IN digit grouping: 1,00,000).

import { COPY } from './copy.ts';

const MAX_INTEGER_DIGITS = 9;
const MAX_DECIMAL_DIGITS = 2;
const GROUPED_INTEGER = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const PAID_AMOUNT = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

/**
 * Formats the amount box as the user types: keeps digits and the first dot,
 * at most 9 integer digits and 2 decimals, and groups the integer part en-IN style.
 * `'100000'` gives `'1,00,000'`; `'.5'` gives `'0.5'`; nothing typed gives `''`.
 */
export function formatAmountInput(raw: string): string {
  const kept = raw.replace(/[^0-9.]/g, '');
  if (kept === '') return '';
  const dot = kept.indexOf('.');
  const hasDot = dot !== -1;
  const integerTyped = hasDot ? kept.slice(0, dot) : kept;
  const decimals = hasDot ? kept.slice(dot + 1).replace(/\./g, '').slice(0, MAX_DECIMAL_DIGITS) : '';
  const integerDigits = (integerTyped.replace(/^0+/, '') || '0').slice(0, MAX_INTEGER_DIGITS);
  const integer = GROUPED_INTEGER.format(Number(integerDigits));
  return hasDot ? `${integer}.${decimals}` : integer;
}

/** The receipt text for a stored amount: `Payment saved: ₹1,00,000`. */
export function paidText(amountPaise: number): string {
  return `${COPY.paidPrefix}${PAID_AMOUNT.format(amountPaise / 100)}`;
}
