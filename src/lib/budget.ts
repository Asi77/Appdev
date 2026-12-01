import type { BasketItem } from './types';

export type BudgetLevel = 'none' | 'ok' | 'warn' | 'reached' | 'over';

export interface BudgetSummary {
  /** Sum of entered prices × quantity, in pounds. */
  spent: number;
  pricedItems: number;
  unpricedItems: number;
  budget: number | null;
  remaining: number | null;
  /** Share of the budget used, 0 to 1 and beyond. */
  used: number | null;
  overBy: number;
  level: BudgetLevel;
}

/** Money is added up in pence to avoid floating-point drift (0.1 + 0.2). */
const toPence = (pounds: number) => Math.round(pounds * 100);

export function budgetSummary(items: BasketItem[], budget: number | null): BudgetSummary {
  let pence = 0;
  let pricedItems = 0;
  let unpricedItems = 0;
  for (const item of items) {
    if (item.price === undefined || !Number.isFinite(item.price) || item.price < 0) {
      unpricedItems++;
      continue;
    }
    pricedItems++;
    pence += toPence(item.price) * item.qty;
  }
  const spent = pence / 100;
  if (budget === null || !(budget > 0)) {
    return { spent, pricedItems, unpricedItems, budget: null, remaining: null, used: null, overBy: 0, level: 'none' };
  }
  const budgetPence = toPence(budget);
  const remaining = (budgetPence - pence) / 100;
  const used = pence / budgetPence;
  const level: BudgetLevel = pence > budgetPence ? 'over' : pence === budgetPence ? 'reached' : used >= 0.8 ? 'warn' : 'ok';
  return { spent, pricedItems, unpricedItems, budget, remaining, used, overBy: Math.max(0, -remaining), level };
}

export function fmtMoney(pounds: number): string {
  return `£${pounds.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Parses "2.50", "£2.50" or "2,50". Returns undefined for blank or invalid input. */
export function parseMoney(text: string): number | undefined {
  const clean = text.replace(/[£\s]/g, '').replace(',', '.');
  if (!clean) return undefined;
  if (!/^\d+(\.\d{0,2})?$/.test(clean)) return undefined;
  return Number(clean);
}
