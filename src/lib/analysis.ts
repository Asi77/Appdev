import { productScore } from './score';
import { ALLERGENS, type AllergenId, type Goal, type Ingredient, type Nutriments, type Product, type Profile } from './types';

/** What a check needs to know about the user. Everything is optional. */
export interface UserContext {
  allergens: readonly AllergenId[];
  halal: boolean;
  goal?: Goal;
}

// ---------------------------------------------------------------------------
// Daily targets
// ---------------------------------------------------------------------------

const ACTIVITY_FACTOR = { sedentary: 1.2, light: 1.375, moderate: 1.55, very: 1.725 } as const;

/** Mifflin-St Jeor BMR × activity, with a gentle deficit/surplus and a safe floor. */
export function dailyTargets(p: Profile) {
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161);
  const maintenance = bmr * ACTIVITY_FACTOR[p.activity];
  const floor = p.sex === 'male' ? 1500 : 1200;
  let kcal = maintenance;
  if (p.goal === 'lose') kcal = Math.max(maintenance - 500, floor, bmr);
  if (p.goal === 'gain') kcal = maintenance + 300;
  const proteinPerKg = p.goal === 'maintain' ? 1.2 : 1.6;
  return {
    kcal: Math.round(kcal / 10) * 10,
    protein: Math.round(p.weightKg * proteinPerKg),
  };
}

// ---------------------------------------------------------------------------
// Nutrient traffic lights (UK FSA front-of-pack thresholds, per 100g / 100ml)
// ---------------------------------------------------------------------------

export type Light = 'green' | 'amber' | 'red';

const THRESHOLDS = {
  food: { fat: [3, 17.5], satFat: [1.5, 5], sugars: [5, 22.5], salt: [0.3, 1.5] },
  drink: { fat: [1.5, 8.75], satFat: [0.75, 2.5], sugars: [2.5, 11.25], salt: [0.3, 0.75] },
} as const;

export const NUTRIENT_LABEL = { fat: 'Fat', satFat: 'Saturates', sugars: 'Sugars', salt: 'Salt' };
type Lit = keyof typeof NUTRIENT_LABEL;

export function trafficLights(product: Product) {
  const t = THRESHOLDS[product.isDrink ? 'drink' : 'food'];
  return (Object.keys(NUTRIENT_LABEL) as Lit[]).map((k) => {
    const value = product.per100[k];
    let light: Light | undefined;
    if (value !== undefined) light = value <= t[k][0] ? 'green' : value > t[k][1] ? 'red' : 'amber';
    return { key: k, label: NUTRIENT_LABEL[k], value, light };
  });
}

// ---------------------------------------------------------------------------
// Allergens
// ---------------------------------------------------------------------------

export function allergenAlerts(product: Product, allergens: readonly AllergenId[]) {
  const contains: string[] = [];
  const mayContain: string[] = [];
  for (const a of ALLERGENS) {
    if (!allergens.includes(a.id)) continue;
    if (a.tags.some((t) => product.allergens.includes(t))) contains.push(a.label);
    else if (a.tags.some((t) => product.traces.includes(t))) mayContain.push(a.label);
  }
  const noData = product.allergens.length === 0 && !product.ingredientsText;
  return { contains, mayContain, noData };
}

// ---------------------------------------------------------------------------
// Verdict
// ---------------------------------------------------------------------------

export type VerdictLevel = 'good' | 'ok' | 'caution' | 'avoid';
export interface Verdict {
  level: VerdictLevel;
  /** The judgement, read at a glance: "Fits your goal", "Watch out", "Not for you". */
  headline: string;
  /** The one specific fact behind it: "52g sugar per 100g". */
  reason: string;
  /** What to do about it, in a sentence. */
  detail: string;
}

const fmt = (n: number) => (n >= 10 ? Math.round(n).toString() : n.toFixed(1).replace(/\.0$/, ''));
const NOUN: Record<Lit, string> = { fat: 'fat', satFat: 'saturated fat', sugars: 'sugar', salt: 'salt' };

export function verdict(product: Product, user: UserContext): Verdict {
  const allergy = allergenAlerts(product, user.allergens);
  if (allergy.contains.length) {
    return {
      level: 'avoid',
      headline: 'Not for you',
      reason: `Contains ${allergy.contains.map((l) => l.split(' /')[0]).join(', ').toLowerCase()}`,
      detail: 'This matches an allergy in your preferences.',
    };
  }

  const n = product.per100;
  const unit = product.isDrink ? '100ml' : '100g';
  const reds = trafficLights(product).filter((l) => l.light === 'red');
  const worst = reds.sort((a, b) => b.value! / THR(product, b.key) - a.value! / THR(product, a.key))[0];
  const high = worst && `${fmt(worst.value!)}g ${NOUN[worst.key]} per ${unit}`;

  if (n.kcal === undefined && reds.length === 0) {
    return { level: 'ok', headline: 'Check the pack', reason: 'Not enough nutrition data', detail: 'Open Food Facts has no nutrition values for this product yet.' };
  }

  // Sugary drinks are the one place per-100ml lights undersell it: 10g/100ml is 33g a can.
  // 5g/100ml is where the UK Soft Drinks Industry Levy starts.
  if (product.isDrink && !worst && (n.sugars ?? 0) >= 5) {
    const portion = product.servingGrams ?? 330;
    return caution(
      `${fmt(n.sugars!)}g sugar per 100ml`,
      `About ${Math.round((n.sugars! * portion) / 100)}g in a ${portion}ml serving. Adults should have no more than 30g of free sugars a day.`,
    );
  }

  if (user.goal === 'lose') {
    if (high) return caution(high, 'High for your goal, so keep portions small.');
    if ((n.kcal ?? 0) >= 400) return caution(`${n.kcal} kcal per ${unit}`, 'Calorie-dense and easy to overshoot. Measure your portion.');
    if ((n.protein ?? 0) >= 10 && (n.kcal ?? 999) <= 200)
      return good(`${fmt(n.protein!)}g protein for ${n.kcal} kcal`, `Filling for the calories, per ${unit}.`);
    return good(`${n.kcal ?? '?'} kcal per ${unit}`, 'Nothing in the high range.');
  }

  if (user.goal === 'gain') {
    if (high) return caution(high, 'High per serving. Fine now and then.');
    if ((n.protein ?? 0) >= 10) return good(`${fmt(n.protein!)}g protein per ${unit}`, 'A good source of protein for your goal.');
    return { level: 'ok', headline: 'OK for your goal', reason: `${fmt(n.protein ?? 0)}g protein per ${unit}`, detail: 'Low in protein, so pair it with something that has more.' };
  }

  if (high) return caution(high, 'High, so fine in moderation.');
  if (!user.goal) return { level: 'good', headline: 'Looks good', reason: `${n.kcal ?? '?'} kcal per ${unit}`, detail: 'Nothing in the high range.' };
  return good(`${n.kcal ?? '?'} kcal per ${unit}`, 'Nothing in the high range.');
}

function THR(p: Product, k: Lit) {
  return THRESHOLDS[p.isDrink ? 'drink' : 'food'][k][1];
}
const good = (reason: string, detail: string): Verdict => ({ level: 'good', headline: 'Fits your goal', reason, detail });
const caution = (reason: string, detail: string): Verdict => ({ level: 'caution', headline: 'Watch out', reason, detail });

// ---------------------------------------------------------------------------
// Ingredients: red = real evidence against, amber = fine in moderation.
// Kept deliberately conservative so the scores stay fair.
// ---------------------------------------------------------------------------

export type IngredientLevel = 'red' | 'amber' | 'neutral';
interface Rule {
  re: RegExp;
  level: IngredientLevel;
  note: string;
}

const RULES: Rule[] = [
  {
    re: /partially[ -]hydrogenated/i,
    level: 'red',
    note: 'A source of trans fats, which raise LDL cholesterol and the risk of heart disease. Not good for health. Best avoided.',
  },
  {
    re: /\b(sodium|potassium) nitrite|\be ?25[0-2]\b|nitrate/i,
    level: 'red',
    note: 'A preservative used in processed meat. The WHO classes processed meat as a cause of bowel cancer. Not good for health. Best limited or avoided.',
  },
  {
    re: /hydrogenated/i,
    level: 'amber',
    note: 'Hydrogenated fat. Fully hydrogenated fat has little trans fat, but it is high in saturated fat. Fine in moderation.',
  },
  {
    re: /\be ?(102|104|110|122|124|129)\b|tartrazine|quinoline yellow|sunset yellow|carmoisine|azorubine|ponceau|allura red/i,
    level: 'amber',
    note: 'One of the "Southampton six" colours. UK labels must warn that it may affect activity and attention in children.',
  },
  {
    re: /\be ?171\b|titanium dioxide/i,
    level: 'amber',
    note: 'Titanium dioxide whitener. Banned in the EU since 2022 over unresolved safety questions. Still allowed in the UK.',
  },
  {
    re: /aspartame|acesulfame|sucralose|saccharin|cyclamate|\be ?95[0-5]\b|\be ?96[12]\b/i,
    level: 'amber',
    note: 'Sweetener. Approved as safe at normal intakes. The WHO advises against relying on sweeteners for weight control.',
  },
  {
    re: /\bpalm (oil|fat|kernel)/i,
    level: 'amber',
    note: 'High in saturated fat, which raises cholesterol when eaten in large amounts. Fine in moderation.',
  },
  {
    re: /\b(sugar|glucose|fructose|dextrose|sucrose|invert|syrup|honey|maltodextrin|molasses|treacle|caramelised sugar)\b/i,
    level: 'amber',
    note: 'Added sugar. Fine in moderation. The NHS says adults should have no more than 30g of free sugars a day.',
  },
  {
    re: /\b(salt|sodium chloride)\b/i,
    level: 'amber',
    note: 'Fine in moderation. Adults should have no more than 6g of salt a day.',
  },
];

const NEUTRAL_ADDITIVE = 'An approved food additive. No concerns flagged at normal amounts.';
const NEUTRAL = 'No concerns flagged for this ingredient at normal amounts.';

export interface ClassifiedIngredient {
  text: string;
  level: IngredientLevel;
  note: string;
  sub: ClassifiedIngredient[];
}

const RANK: Record<IngredientLevel, number> = { neutral: 0, amber: 1, red: 2 };

function classifyOne(ing: Ingredient): ClassifiedIngredient {
  const sub = ing.sub.map(classifyOne);
  const haystack = `${ing.text} ${ing.id ?? ''}`.replace(/en:/g, ' ').replace(/-/g, ' ');
  const rule = RULES.find((r) => r.re.test(haystack));
  let level: IngredientLevel = rule?.level ?? 'neutral';
  let note = rule?.note ?? (/\be ?\d{3}/i.test(haystack) ? NEUTRAL_ADDITIVE : NEUTRAL);
  // A compound ingredient (e.g. "milk chocolate") takes the worst level of its parts.
  const worstSub = sub.reduce<ClassifiedIngredient | null>(
    (w, s) => (!w || RANK[s.level] > RANK[w.level] ? s : w),
    null,
  );
  if (worstSub && RANK[worstSub.level] > RANK[level]) {
    level = worstSub.level;
    note = `Contains ${worstSub.text.toLowerCase()}. ${worstSub.note}`;
  }
  return { text: ing.text, level, note, sub };
}

export function classifyIngredients(product: Product): ClassifiedIngredient[] {
  if (product.ingredients.length) return product.ingredients.map(classifyOne);
  if (!product.ingredientsText) return [];
  // Fall back to splitting the raw text on top-level commas.
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of product.ingredientsText) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  parts.push(cur);
  return parts
    .map((t) => t.trim().replace(/\.$/, ''))
    .filter(Boolean)
    .map((text) => classifyOne({ text, sub: [] }));
}

// ---------------------------------------------------------------------------
// Halal (optional). Never claims a product is halal: soft wording only.
// ---------------------------------------------------------------------------

export interface HalalNote {
  status: 'contains' | 'uncertain' | 'none-found';
  lines: string[];
}

const HARAM: { re: RegExp; label: string }[] = [
  { re: /\b(pork|pig|bacon|ham|lard|prosciutto|pancetta|chorizo)\b/i, label: 'pork' },
  // Vinegar made from wine or cider is generally considered permissible, so it is not flagged.
  { re: /\b(alcohol|wine|beer|rum|brandy|whisky|whiskey|vodka|liqueur|sherry|cider|ethanol)\b(?!\s+vinegar)/i, label: 'alcohol' },
  { re: /\bcarmine\b|\bcochineal\b|\be ?120\b/i, label: 'carmine (E120)' },
];
const UNCERTAIN: { re: RegExp; label: string }[] = [
  { re: /gelatin|\be ?441\b/i, label: 'gelatine (check the source)' },
  { re: /\be ?47[0-9][a-f]?\b|mono[- ]? and di[- ]?glycerides/i, label: 'E471-type emulsifiers (can be animal-derived)' },
  { re: /\be ?422\b|glycerol|glycerin/i, label: 'glycerol (can be animal-derived)' },
  { re: /\brennet\b/i, label: 'rennet' },
  { re: /\be ?920\b|l-cysteine/i, label: 'L-cysteine (E920)' },
  { re: /\banimal fat\b/i, label: 'animal fat' },
  { re: /\b(beef|chicken|lamb|mutton|turkey|veal|duck)\b/i, label: 'meat (slaughter method unknown)' },
];

function flatten(list: Ingredient[]): string[] {
  return list.flatMap((i) => [`${i.text} ${i.id ?? ''}`.replace(/en:/g, ' ').replace(/-/g, ' '), ...flatten(i.sub)]);
}

export function halalNote(product: Product): HalalNote | null {
  const texts = product.ingredients.length ? flatten(product.ingredients) : [product.ingredientsText ?? ''];
  const all = texts.join(' | ');
  if (!all.trim()) return null;

  const found = HARAM.filter((h) => h.re.test(all)).map((h) => h.label);
  // "pork gelatine" counts as pork; plain "gelatine" is only uncertain.
  const uncertain = UNCERTAIN.filter((u) => u.re.test(all)).map((u) => u.label);
  const certLine = product.labels.includes('en:halal')
    ? 'A halal label is listed for this product. Check the certification on the pack.'
    : 'Check certification.';

  if (found.length)
    return { status: 'contains', lines: found.map((f) => `Contains ${f}`) };
  if (uncertain.length)
    return { status: 'uncertain', lines: [...uncertain.map((u) => `Uncertain: ${u}`), certLine] };
  return { status: 'none-found', lines: ['No haram ingredients found.', certLine] };
}

// ---------------------------------------------------------------------------
// Swaps: rank same-category UK products for this user's goal
// ---------------------------------------------------------------------------

function redCount(p: Product) {
  return trafficLights(p).filter((l) => l.light === 'red').length;
}

export function swapReason(alt: Product, current: Product, goal?: Goal): string {
  const a = alt.per100;
  const c = current.per100;
  if (goal === 'gain' && (a.protein ?? 0) > (c.protein ?? 0))
    return `+${fmt((a.protein ?? 0) - (c.protein ?? 0))}g protein per 100g`;
  if (goal === 'lose' && (a.kcal ?? 0) < (c.kcal ?? 0)) return `${(c.kcal ?? 0) - (a.kcal ?? 0)} fewer kcal per 100g`;
  if ((a.sugars ?? 0) < (c.sugars ?? 0)) return `${fmt((c.sugars ?? 0) - (a.sugars ?? 0))}g less sugar per 100g`;
  return 'Fewer high-range nutrients';
}

export function rankSwaps(candidates: Product[], current: Product, user: UserContext): Product[] {
  const c = current.per100;
  const seen = new Set<string>([current.code]);
  const usable = candidates.filter((p) => {
    if (seen.has(p.code) || p.per100.kcal === undefined) return false;
    seen.add(p.code);
    if (allergenAlerts(p, user.allergens).contains.length) return false;
    if (user.halal && halalNote(p)?.status === 'contains') return false;
    const ps = productScore(p)?.total;
    const cs = productScore(current)?.total;
    if (ps !== undefined && cs !== undefined && ps < cs) return false;
    const a = p.per100;
    // Only suggest swaps that make a real difference.
    if (user.goal === 'lose') return a.kcal! <= (c.kcal ?? Infinity) * 0.85 && redCount(p) <= redCount(current);
    if (user.goal === 'gain') return (a.protein ?? 0) >= (c.protein ?? 0) + 3 && redCount(p) <= redCount(current);
    return redCount(p) < redCount(current) || (a.sugars ?? 99) < (c.sugars ?? 0) * 0.8;
  });
  const score = (p: Product) => {
    const a = p.per100;
    const bonus = productScore(p)?.total ?? 0;
    if (user.goal === 'lose') return bonus - (a.kcal ?? 0) - 50 * redCount(p) + 2 * (a.protein ?? 0);
    if (user.goal === 'gain') return bonus + 10 * (a.protein ?? 0) - 30 * redCount(p);
    return bonus - 40 * redCount(p) - (a.sugars ?? 0) - 10 * (a.salt ?? 0);
  };
  // Prefer products with a known store, since the user is standing in a shop.
  return usable
    .sort((x, y) => score(y) + (y.stores ? 15 : 0) - (score(x) + (x.stores ? 15 : 0)))
    .slice(0, 3);
}
