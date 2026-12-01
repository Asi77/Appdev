import { productAlerts, DEFAULT_ALERTS } from '../alerts';
import { dietChecks } from '../diet';
import { mapProduct } from '../offMap';
import { DEFAULT_PREFS } from '../store';
import type { Preferences, Product } from '../types';

const product = (over: Partial<Product> = {}): Product => ({
  code: '1',
  name: 'Test',
  categories: [],
  allergens: [],
  traces: [],
  labels: [],
  additives: [],
  analysis: [],
  ingredients: [{ text: 'water', sub: [] }],
  ingredientsText: 'water',
  isDrink: false,
  per100: {},
  ...over,
});

const prefs = (diet: Partial<Preferences['diet']>, over: Partial<Preferences> = {}): Preferences => ({
  ...DEFAULT_PREFS,
  consentHealth: true,
  diet: { ...DEFAULT_PREFS.diet, ...diet },
  ...over,
});

const status = (p: Product, pr: Preferences, id: string) => dietChecks(p, pr).find((c) => c.id === id)?.status;

describe('dietChecks', () => {
  it('flags non-vegan ingredients', () => {
    const p = product({ ingredients: [{ text: 'Milk', vegan: 'no', sub: [] }], analysis: ['en:non-vegan'] });
    const c = dietChecks(p, prefs({ vegan: true }))[0];
    expect(c.status).toBe('unsuitable');
    expect(c.reason).toMatch(/milk/);
  });

  it('cannot determine without an ingredient list', () => {
    const p = product({ ingredients: [], ingredientsText: undefined });
    expect(status(p, prefs({ vegan: true }), 'vegan')).toBe('unknown');
    expect(status(p, prefs({ glutenFree: true }), 'glutenFree')).toBe('unknown');
  });

  it('treats "may contain" as potentially unsuitable', () => {
    expect(status(product({ traces: ['en:nuts'] }), prefs({ nutFree: true }), 'nutFree')).toBe('unsuitable');
  });

  it('never calls something halal without certification wording', () => {
    const c = dietChecks(product(), prefs({ halal: true }, { consentHalal: true }))[0];
    expect(c.status).toBe('suitable');
    expect(c.reason).toMatch(/Not certified/);
  });

  it('flags pork for halal', () => {
    const p = product({ ingredients: [{ text: 'pork', sub: [] }], ingredientsText: 'pork' });
    expect(status(p, prefs({ halal: true }, { consentHalal: true }), 'halal')).toBe('unsuitable');
  });

  it('checks custom words to avoid', () => {
    const p = product({ ingredientsText: 'sugar, palm oil', ingredients: [] });
    expect(status(p, prefs({}, { avoid: ['palm oil'] }), 'avoid:palm oil')).toBe('unsuitable');
  });
});

describe('productAlerts', () => {
  const p = product({ per100: { sugars: 30, salt: 0.2 }, allergens: ['en:milk'] });

  it('always shows allergen warnings once allergies are saved', () => {
    const a = productAlerts(p, prefs({}, { allergens: ['milk'] }), { ...DEFAULT_ALERTS, diet: false }, null);
    expect(a.find((x) => x.kind === 'allergen')?.text).toMatch(/milk/);
  });

  it('only shows nutrition alerts that are switched on', () => {
    expect(productAlerts(p, DEFAULT_PREFS, DEFAULT_ALERTS, null).filter((a) => a.kind === 'info')).toHaveLength(0);
    const on = productAlerts(p, DEFAULT_PREFS, { ...DEFAULT_ALERTS, highSugar: true, highSalt: true }, null);
    expect(on.map((a) => a.id)).toEqual(['sugar']);
  });

  it('uses half the limit for drinks', () => {
    const drink = product({ isDrink: true, per100: { sugars: 12 } });
    expect(productAlerts(drink, DEFAULT_PREFS, { ...DEFAULT_ALERTS, highSugar: true }, null)).toHaveLength(1);
  });
});

describe('mapProduct', () => {
  it('reads pack size and converts kg to g', () => {
    const p = mapProduct({ product_quantity: 1.5, product_quantity_unit: 'kg', nutriments: {} }, '1');
    expect(p.packageQuantity).toBe(1500);
  });
  it('leaves pack size missing rather than guessing', () => {
    expect(mapProduct({ nutriments: {} }, '1').packageQuantity).toBeUndefined();
  });
});

import { isComplete, missingData } from '../nutrition';

describe('missingData', () => {
  it('lists everything an empty listing lacks', () => {
    const empty = mapProduct({ product_name: 'Ultra red' }, '1');
    expect(missingData(empty)).toEqual(['nutrition', 'ingredients', 'score', 'pack size']);
    expect(isComplete(empty)).toBe(false);
  });
  it('accepts a listing with nutrition and ingredients', () => {
    const p = mapProduct({ nutriments: { sugars_100g: 11 }, ingredients_text: 'water, sugar', nutriscore_grade: 'e', product_quantity: 500 }, '1');
    expect(missingData(p)).toEqual([]);
    expect(isComplete(p)).toBe(true);
  });
  it('notes ingredients that are only in another language', () => {
    const p = mapProduct({ lang: 'de', ingredients_text: 'Wasser, Zucker' }, '1');
    expect(p.ingredientsLang).toBe('de');
    expect(mapProduct({ lang: 'de', ingredients_text: 'Wasser', ingredients_text_en: 'water' }, '1').ingredientsLang).toBeUndefined();
  });
});

import { sameProduct } from '../categories';

describe('sameProduct', () => {
  it('matches the same product under another barcode', () => {
    expect(sameProduct('Ultra red', undefined, 'Monster Energy Ultra Red', 'Monster Energy')).toBe(true);
    expect(sameProduct('Monster Energy', 'Monster', 'Monster Energy Drink 500ml', 'Monster')).toBe(true);
  });
  it('rejects a different flavour or an unrelated product', () => {
    expect(sameProduct('Ultra red', undefined, 'Ultra Fantasy Ruby Red', 'Monster')).toBe(false);
    expect(sameProduct('Ultra red', undefined, 'Wood Fired Pizza Ultra Thin Italian Fennel Salami & Red Onion', 'Tesco')).toBe(false);
    expect(sameProduct('Ultra red', undefined, 'Ultra White', 'Monster')).toBe(false);
  });
  it('rejects a different brand', () => {
    expect(sameProduct('Cola', 'Coca-Cola', 'Cola', 'Pepsi')).toBe(false);
  });
});
