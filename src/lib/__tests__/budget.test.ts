import { budgetAlert } from '../alerts';
import { DEFAULT_ALERTS } from '../alerts';
import { budgetSummary, fmtMoney, parseMoney } from '../budget';
import type { BasketItem } from '../types';

const item = (price: number | undefined, qty = 1): BasketItem => ({ id: String(Math.random()), name: 'x', qty, price, addedAt: 0 });

describe('budgetSummary', () => {
  it('adds price × quantity', () => {
    const b = budgetSummary([item(1.5, 2), item(0.99)], null);
    expect(b.spent).toBe(3.99);
    expect(b.pricedItems).toBe(2);
  });

  it('avoids floating-point drift', () => {
    const b = budgetSummary([item(0.1), item(0.2)], null);
    expect(b.spent).toBe(0.3);
  });

  it('counts unpriced items separately and leaves them out of the total', () => {
    const b = budgetSummary([item(2), item(undefined), item(undefined, 3)], null);
    expect(b.spent).toBe(2);
    expect(b.unpricedItems).toBe(2);
  });

  it('has no budget figures when no budget is set', () => {
    const b = budgetSummary([item(5)], null);
    expect(b.level).toBe('none');
    expect(b.remaining).toBeNull();
    expect(b.used).toBeNull();
  });

  it('works out remaining and percentage used', () => {
    const b = budgetSummary([item(30)], 100);
    expect(b.remaining).toBe(70);
    expect(b.used).toBeCloseTo(0.3);
    expect(b.level).toBe('ok');
  });

  it('warns from 80%', () => {
    expect(budgetSummary([item(79.99)], 100).level).toBe('ok');
    expect(budgetSummary([item(80)], 100).level).toBe('warn');
  });

  it('marks exactly 100% as reached', () => {
    expect(budgetSummary([item(60)], 60).level).toBe('reached');
  });

  it('reports the amount over budget', () => {
    const b = budgetSummary([item(40, 2), item(25.5)], 100);
    expect(b.level).toBe('over');
    expect(b.overBy).toBe(5.5);
    expect(b.remaining).toBe(-5.5);
  });

  it('updates when quantities change', () => {
    expect(budgetSummary([item(12, 5)], 60).level).toBe('reached');
    expect(budgetSummary([item(12, 4)], 60).level).toBe('warn');
  });
});

describe('budgetAlert', () => {
  it('is silent when alerts are off', () => {
    expect(budgetAlert(budgetSummary([item(200)], 100), { ...DEFAULT_ALERTS, budget: false })).toBeNull();
  });
  it('speaks at 80%, 100% and over', () => {
    expect(budgetAlert(budgetSummary([item(85)], 100), DEFAULT_ALERTS)).toMatch(/85%/);
    expect(budgetAlert(budgetSummary([item(100)], 100), DEFAULT_ALERTS)).toMatch(/reached/);
    expect(budgetAlert(budgetSummary([item(110)], 100), DEFAULT_ALERTS)).toMatch(/£10.00 over/);
  });
  it('is silent under 80%', () => {
    expect(budgetAlert(budgetSummary([item(10)], 100), DEFAULT_ALERTS)).toBeNull();
  });
});

describe('money helpers', () => {
  it('formats pounds', () => {
    expect(fmtMoney(3)).toBe('£3.00');
    expect(fmtMoney(1234.5)).toBe('£1,234.50');
  });
  it('parses user input', () => {
    expect(parseMoney('2.50')).toBe(2.5);
    expect(parseMoney('£1,99')).toBe(1.99);
    expect(parseMoney('')).toBeUndefined();
    expect(parseMoney('abc')).toBeUndefined();
    expect(parseMoney('1.999')).toBeUndefined();
  });
});
