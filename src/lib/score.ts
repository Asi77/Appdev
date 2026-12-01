import type { Product } from './types';

/**
 * Scan Buddy product score, 0 to 100. The same for everyone (the personal verdict is separate).
 *
 * Built the way most scanner apps score food:
 *   - Nutrition, 60 points, from the product's Nutri-Score grade (A to E).
 *   - Additives, 30 points, minus points for each additive with a known risk.
 *   - Organic, 10 points, for products with an official organic label.
 * A Nutri-Score of D or E, or any high-risk additive, caps the score at 49 ("Poor").
 * Without a Nutri-Score there is no fair score, so none is shown.
 */

export type Risk = 'limited' | 'moderate' | 'high';
export type Band = 'excellent' | 'good' | 'poor' | 'bad';

export interface ScoredAdditive {
  code: string; // e.g. "E250"
  name: string;
  risk: Risk;
  note: string;
}

export interface ProductScore {
  total: number;
  band: Band;
  nutrition: { points: number; grade: string };
  additives: { points: number; list: ScoredAdditive[]; others: number };
  organic: { points: number; yes: boolean };
  capped?: string; // why the score was held at 49
}

const NUTRITION_POINTS: Record<string, number> = { a: 60, b: 48, c: 33, d: 18, e: 6 };
const PENALTY: Record<Risk, number> = { limited: 6, moderate: 15, high: 30 };
export const RISK_LABEL: Record<Risk, string> = { limited: 'Limited risk', moderate: 'Moderate risk', high: 'High risk' };
export const BAND_LABEL: Record<Band, string> = { excellent: 'Excellent', good: 'Good', poor: 'Poor', bad: 'Bad' };

/**
 * Scan Buddy's own precautionary ratings, based on public EFSA opinions, IARC classifications
 * and UK labelling rules. Additives not listed here count as no known risk.
 */
const ADDITIVES: Record<string, Omit<ScoredAdditive, 'code'>> = {
  E171: { name: 'Titanium dioxide', risk: 'high', note: 'EFSA could no longer confirm it is safe (2021). Banned in the EU, still allowed in the UK.' },
  E249: { name: 'Potassium nitrite', risk: 'high', note: 'Forms nitrosamines in processed meat, which the WHO links to bowel cancer.' },
  E250: { name: 'Sodium nitrite', risk: 'high', note: 'Forms nitrosamines in processed meat, which the WHO links to bowel cancer.' },
  E251: { name: 'Sodium nitrate', risk: 'high', note: 'Turns into nitrite. Linked to bowel cancer in processed meat.' },
  E252: { name: 'Potassium nitrate', risk: 'high', note: 'Turns into nitrite. Linked to bowel cancer in processed meat.' },
  E320: { name: 'BHA', risk: 'high', note: 'Antioxidant classed by IARC as possibly carcinogenic to humans.' },
  E102: { name: 'Tartrazine', risk: 'moderate', note: 'Southampton six colour. UK labels must warn it may affect activity and attention in children.' },
  E104: { name: 'Quinoline yellow', risk: 'moderate', note: 'Southampton six colour. UK labels must warn it may affect activity and attention in children.' },
  E110: { name: 'Sunset yellow', risk: 'moderate', note: 'Southampton six colour. UK labels must warn it may affect activity and attention in children.' },
  E122: { name: 'Carmoisine', risk: 'moderate', note: 'Southampton six colour. UK labels must warn it may affect activity and attention in children.' },
  E124: { name: 'Ponceau 4R', risk: 'moderate', note: 'Southampton six colour. UK labels must warn it may affect activity and attention in children.' },
  E129: { name: 'Allura red', risk: 'moderate', note: 'Southampton six colour. UK labels must warn it may affect activity and attention in children.' },
  E951: { name: 'Aspartame', risk: 'moderate', note: 'IARC classed it as possibly carcinogenic in 2023. Safe within the acceptable daily intake.' },
  E321: { name: 'BHT', risk: 'moderate', note: 'Antioxidant with open questions on long-term effects.' },
  E150C: { name: 'Ammonia caramel', risk: 'limited', note: 'Can contain 4-MEI, a by-product under review.' },
  E150D: { name: 'Sulphite ammonia caramel', risk: 'limited', note: 'Can contain 4-MEI, a by-product under review.' },
  E211: { name: 'Sodium benzoate', risk: 'limited', note: 'Can form small amounts of benzene with vitamin C.' },
  E220: { name: 'Sulphur dioxide', risk: 'limited', note: 'Sulphite. Can trigger reactions in people with asthma.' },
  E223: { name: 'Sodium metabisulphite', risk: 'limited', note: 'Sulphite. Can trigger reactions in people with asthma.' },
  E224: { name: 'Potassium metabisulphite', risk: 'limited', note: 'Sulphite. Can trigger reactions in people with asthma.' },
  E407: { name: 'Carrageenan', risk: 'limited', note: 'Thickener. Some studies link it to gut inflammation.' },
  E433: { name: 'Polysorbate 80', risk: 'limited', note: 'Emulsifier. Animal studies suggest effects on gut bacteria.' },
  E466: { name: 'Cellulose gum', risk: 'limited', note: 'Emulsifier. Animal studies suggest effects on gut bacteria.' },
  E338: { name: 'Phosphoric acid', risk: 'limited', note: 'Phosphate. High phosphate intake is linked to heart and kidney strain.' },
  E450: { name: 'Diphosphates', risk: 'limited', note: 'Phosphate. High phosphate intake is linked to heart and kidney strain.' },
  E451: { name: 'Triphosphates', risk: 'limited', note: 'Phosphate. High phosphate intake is linked to heart and kidney strain.' },
  E452: { name: 'Polyphosphates', risk: 'limited', note: 'Phosphate. High phosphate intake is linked to heart and kidney strain.' },
  E950: { name: 'Acesulfame K', risk: 'limited', note: 'Sweetener. Approved, but the WHO advises against relying on sweeteners.' },
  E954: { name: 'Saccharin', risk: 'limited', note: 'Sweetener. Approved, but the WHO advises against relying on sweeteners.' },
  E955: { name: 'Sucralose', risk: 'limited', note: 'Sweetener. Approved, but the WHO advises against relying on sweeteners.' },
};

const ORGANIC = /^en:(organic|eu-organic|soil-association-organic|usda-organic|bio)$/;

const bandFor = (n: number): Band => (n >= 75 ? 'excellent' : n >= 50 ? 'good' : n >= 25 ? 'poor' : 'bad');

/** "en:e322i" → "E322". Variants (i, ii, a, b) share their parent's rating. */
const baseCode = (tag: string) => tag.replace(/^en:/, '').toUpperCase().replace(/^(E\d{3,4}[A-D]?)(I{1,3}|IV|V)?$/, '$1');

export function productScore(product: Product): ProductScore | null {
  const grade = product.nutriscoreGrade;
  if (!grade || !(grade in NUTRITION_POINTS)) return null;

  const codes = [...new Set(product.additives.map(baseCode))];
  const list: ScoredAdditive[] = [];
  for (const code of codes) {
    const known = ADDITIVES[code] ?? ADDITIVES[code.replace(/[A-D]$/, '')];
    if (known) list.push({ code, ...known });
  }
  const order: Risk[] = ['high', 'moderate', 'limited'];
  list.sort((a, b) => order.indexOf(a.risk) - order.indexOf(b.risk));

  const nutrition = NUTRITION_POINTS[grade];
  // Additives can take more than their 30 points, so one bad additive outweighs good nutrition.
  const additives = 30 - list.reduce((t, a) => t + PENALTY[a.risk], 0);
  const organicYes = product.labels.some((l) => ORGANIC.test(l));
  const organic = organicYes ? 10 : 0;

  let total = Math.max(0, Math.min(100, nutrition + additives + organic));
  let capped: string | undefined;
  if (list.some((a) => a.risk === 'high') && total > 49) {
    total = 49;
    capped = 'Held at 49 because it contains a high-risk additive.';
  } else if ((grade === 'd' || grade === 'e') && total > 49) {
    total = 49;
    capped = `Held at 49 because its Nutri-Score is ${grade.toUpperCase()}.`;
  }

  return {
    total,
    band: bandFor(total),
    nutrition: { points: nutrition, grade: grade.toUpperCase() },
    additives: { points: additives, list, others: codes.length - list.length },
    organic: { points: organic, yes: organicYes },
    capped,
  };
}
