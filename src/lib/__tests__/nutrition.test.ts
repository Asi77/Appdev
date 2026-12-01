import { basisAmount, basketNutrition, householdAverages, itemNutrition, scale } from '../nutrition';
import type { BasketItem } from '../types';

const item = (over: Partial<BasketItem>): BasketItem => ({
  id: Math.random().toString(),
  name: 'Test',
  qty: 1,
  addedAt: 0,
  ...over,
});

describe('scale', () => {
  it('scales per-100 values to an amount', () => {
    expect(scale({ kcal: 200, sugars: 10 }, 250)).toEqual({ kcal: 500, sugars: 25 });
  });
  it('keeps missing values missing, never zero', () => {
    const out = scale({ kcal: 100 }, 50);
    expect(out.kcal).toBe(50);
    expect('salt' in out).toBe(false);
  });
});

describe('basisAmount', () => {
  const p = { servingGrams: 30, packageQuantity: 500 };
  it('returns 100 for per-100', () => expect(basisAmount('100', p)).toBe(100));
  it('returns the serving size', () => expect(basisAmount('serving', p)).toBe(30));
  it('returns the pack size', () => expect(basisAmount('pack', p)).toBe(500));
  it('returns undefined when the pack does not say', () => {
    expect(basisAmount('serving', {})).toBeUndefined();
    expect(basisAmount('pack', { packageQuantity: 0 })).toBeUndefined();
  });
});

describe('basketNutrition', () => {
  it('uses the whole pack, not per-100 values', () => {
    // 500g of pasta at 350 kcal/100g is 1,750 kcal, not 350.
    const r = basketNutrition([item({ per100: { kcal: 350, protein: 12 }, packageQuantity: 500 })]);
    expect(r.totals.kcal).toBe(1750);
    expect(r.totals.protein).toBe(60);
  });

  it('multiplies by quantity', () => {
    const r = basketNutrition([item({ per100: { kcal: 42 }, packageQuantity: 330, qty: 6 })]);
    expect(r.totals.kcal).toBeCloseTo(831.6);
  });

  it('adds several items together', () => {
    const r = basketNutrition([
      item({ per100: { sugars: 10 }, packageQuantity: 200 }),
      item({ per100: { sugars: 5 }, packageQuantity: 1000, qty: 2 }),
    ]);
    expect(r.totals.sugars).toBe(20 + 100);
    expect(r.counted).toBe(2);
  });

  it('leaves out items without a pack size and says why', () => {
    const r = basketNutrition([
      item({ name: 'No size', per100: { kcal: 100 } }),
      item({ name: 'Manual' }),
      item({ per100: { kcal: 100 }, packageQuantity: 100 }),
    ]);
    expect(r.totals.kcal).toBe(100);
    expect(r.counted).toBe(1);
    expect(r.excluded.map((e) => e.reason).sort()).toEqual(['no-nutrition', 'no-pack-size']);
  });

  it('counts gaps when a counted item lacks a nutrient', () => {
    const r = basketNutrition([
      item({ per100: { kcal: 100, salt: 1 }, packageQuantity: 100 }),
      item({ per100: { kcal: 100 }, packageQuantity: 100 }),
    ]);
    expect(r.totals.salt).toBe(1);
    expect(r.gaps.salt).toBe(1);
    expect(r.gaps.kcal).toBe(0);
  });

  it('returns zeros for an empty basket', () => {
    const r = basketNutrition([]);
    expect(r.totals.kcal).toBe(0);
    expect(r.counted).toBe(0);
  });
});

describe('itemNutrition', () => {
  it('covers all packs on the line', () => {
    expect(itemNutrition(item({ per100: { kcal: 100 }, packageQuantity: 200, qty: 3 }))?.kcal).toBe(600);
  });
  it('is undefined without a pack size', () => {
    expect(itemNutrition(item({ per100: { kcal: 100 } }))).toBeUndefined();
  });
});

describe('householdAverages', () => {
  const totals = { kcal: 28000, protein: 700, fat: 0, satFat: 0, carbs: 0, sugars: 0, fibre: 0, salt: 70 };

  it('divides by people and days', () => {
    const r = householdAverages(totals, { adults: 2, children: 0, days: 7, coverage: 'all' })!;
    expect(r.perPerson.kcal).toBe(14000);
    expect(r.perPersonPerDay.kcal).toBe(2000);
    expect(r.perPersonPerDay.salt).toBe(5);
  });

  it('counts children as people', () => {
    const r = householdAverages(totals, { adults: 2, children: 2, days: 7, coverage: 'all' })!;
    expect(r.people).toBe(4);
    expect(r.perPersonPerDay.kcal).toBe(1000);
  });

  it('returns null without a household or with impossible values', () => {
    expect(householdAverages(totals, null)).toBeNull();
    expect(householdAverages(totals, { adults: 0, children: 0, days: 7, coverage: 'all' })).toBeNull();
    expect(householdAverages(totals, { adults: 1, children: 0, days: 0, coverage: 'all' })).toBeNull();
  });
});
