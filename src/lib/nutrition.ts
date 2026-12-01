import type { BasketItem, Household, Nutriments, Product } from './types';

export const NUTRIENTS = [
  { key: 'kcal', label: 'Energy', unit: 'kcal' },
  { key: 'protein', label: 'Protein', unit: 'g' },
  { key: 'fat', label: 'Fat', unit: 'g' },
  { key: 'satFat', label: 'Saturates', unit: 'g' },
  { key: 'carbs', label: 'Carbohydrate', unit: 'g' },
  { key: 'sugars', label: 'Sugars', unit: 'g' },
  { key: 'fibre', label: 'Fibre', unit: 'g' },
  { key: 'salt', label: 'Salt', unit: 'g' },
] as const;

export type NutrientKey = (typeof NUTRIENTS)[number]['key'];
export type Basis = '100' | 'serving' | 'pack';
export type Totals = Record<NutrientKey, number>;

const zero = (): Totals => ({ kcal: 0, protein: 0, fat: 0, satFat: 0, carbs: 0, sugars: 0, fibre: 0, salt: 0 });

/** How many g or ml a basis covers, or undefined when the product doesn't say. */
export function basisAmount(basis: Basis, p: Pick<Product, 'servingGrams' | 'packageQuantity'>): number | undefined {
  if (basis === '100') return 100;
  if (basis === 'serving') return p.servingGrams && p.servingGrams > 0 ? p.servingGrams : undefined;
  return p.packageQuantity && p.packageQuantity > 0 ? p.packageQuantity : undefined;
}

/** Scales per-100 values to an amount. Missing values stay missing, never zero. */
export function scale(per100: Nutriments, amount: number): Nutriments {
  const out: Nutriments = {};
  for (const { key } of NUTRIENTS) {
    const v = per100[key];
    if (v !== undefined) out[key] = (v * amount) / 100;
  }
  return out;
}

export interface BasketNutrition {
  totals: Totals;
  /** Items whose nutrition counts towards the totals (have both a pack size and values). */
  counted: number;
  /** Items left out entirely, with why. */
  excluded: { item: BasketItem; reason: 'no-pack-size' | 'no-nutrition' }[];
  /** For each nutrient, how many counted items don't list it (so that total is a minimum). */
  gaps: Record<NutrientKey, number>;
}

/**
 * Basket totals from whole packs: per-100 value × pack size ÷ 100 × quantity.
 * A 500g pack is never counted as 100g. Items without a pack size are left out and reported.
 */
export function basketNutrition(items: BasketItem[]): BasketNutrition {
  const totals = zero();
  const gaps = zero();
  const excluded: BasketNutrition['excluded'] = [];
  let counted = 0;
  for (const item of items) {
    const per100 = item.per100;
    if (!per100 || NUTRIENTS.every(({ key }) => per100[key] === undefined)) {
      excluded.push({ item, reason: 'no-nutrition' });
      continue;
    }
    if (!item.packageQuantity || item.packageQuantity <= 0) {
      excluded.push({ item, reason: 'no-pack-size' });
      continue;
    }
    counted++;
    const pack = scale(per100, item.packageQuantity);
    for (const { key } of NUTRIENTS) {
      const v = pack[key];
      if (v === undefined) gaps[key]++;
      else totals[key] += v * item.qty;
    }
  }
  return { totals, counted, excluded, gaps };
}

/** Nutrition of one basket line (all packs), or undefined if it can't be worked out. */
export function itemNutrition(item: BasketItem): Nutriments | undefined {
  if (!item.per100 || !item.packageQuantity) return undefined;
  return scale(item.per100, item.packageQuantity * item.qty);
}

export interface HouseholdAverages {
  people: number;
  days: number;
  perPerson: Totals;
  perPersonPerDay: Totals;
}

/**
 * Illustrative averages only: assumes everything is eaten, shared equally, over the days given.
 * Children count as one person each; this is not a dietary assessment.
 */
export function householdAverages(totals: Totals, h: Household | null): HouseholdAverages | null {
  if (!h) return null;
  const people = Math.max(0, Math.floor(h.adults)) + Math.max(0, Math.floor(h.children));
  const days = Math.floor(h.days);
  if (people < 1 || days < 1) return null;
  const perPerson = zero();
  const perPersonPerDay = zero();
  for (const { key } of NUTRIENTS) {
    perPerson[key] = totals[key] / people;
    perPersonPerDay[key] = totals[key] / people / days;
  }
  return { people, days, perPerson, perPersonPerDay };
}

/** Rounds for display: whole numbers from 10 up, one decimal below. */
export function fmtNum(n: number): string {
  return n >= 10 ? Math.round(n).toLocaleString('en-GB') : n.toFixed(1).replace(/\.0$/, '');
}

export function fmtAmount(n: number, unit: string): string {
  return unit === 'kcal' ? `${fmtNum(n)} kcal` : `${fmtNum(n)}${unit}`;
}

export type Missing = 'nutrition' | 'ingredients' | 'score' | 'pack size';

/** What a product listing lacks, so the app can say so plainly instead of guessing. */
export function missingData(p: Product): Missing[] {
  const out: Missing[] = [];
  if (NUTRIENTS.every(({ key }) => p.per100[key] === undefined)) out.push('nutrition');
  if (!p.ingredients.length && !p.ingredientsText) out.push('ingredients');
  if (!p.nutriscoreGrade) out.push('score');
  if (!p.packageQuantity) out.push('pack size');
  return out;
}

/** A listing is usable when it has both nutrition values and an ingredient list. */
export const isComplete = (p: Product) => {
  const m = missingData(p);
  return !m.includes('nutrition') && !m.includes('ingredients');
};
