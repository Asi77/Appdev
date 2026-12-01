import type { Nutriments, Product } from './types';

/**
 * Chomp (chompthis.com) is a paid backup for barcodes Open Food Facts doesn't have,
 * or has without nutrition or ingredients.
 *
 * The key comes from EXPO_PUBLIC_CHOMP_API_KEY in .env.local. With no key, Chomp is skipped.
 * shortcut: the key ships inside the app because Scan Buddy has no server yet. Chomp's docs
 * advise keeping it server-side, so move these calls behind a small proxy before release.
 *
 * Chomp's terms don't allow caching on the Limited plan (and under 24 hours on paid plans),
 * so results are kept in memory for this session only, never written to the phone.
 */
const BASE = 'https://chompthis.com/api/v2/food/branded/barcode.php';
const KEY = process.env.EXPO_PUBLIC_CHOMP_API_KEY;

export const chompEnabled = () => !!KEY;

const memory = new Map<string, Product | null>();

/** Chomp suggests these when a barcode misses: UPC-A as EAN-13 and back. */
export function codeVariants(code: string): string[] {
  const out = [code];
  if (code.length === 12) out.push(`0${code}`);
  if (code.length === 13 && code.startsWith('0')) out.push(code.slice(1));
  if (code.length === 8) out.push(`00000${code}`);
  return out;
}

export async function getChompProduct(code: string): Promise<Product | null> {
  if (!KEY || !/^\d+$/.test(code)) return null;
  if (memory.has(code)) return memory.get(code)!;
  for (const c of codeVariants(code)) {
    const res = await fetch(`${BASE}?api_key=${encodeURIComponent(KEY)}&code=${c}`);
    if (res.status === 404) continue;
    // 401 means a bad key, a lapsed plan or the rate limit. Treat it as "no backup" rather
    // than an error, so a Chomp problem never hides an Open Food Facts result.
    if (!res.ok) return null;
    const json = await res.json();
    const raw = json?.items?.[0];
    const product = raw ? mapChomp(raw, code) : null;
    memory.set(code, product);
    return product;
  }
  memory.set(code, null);
  return null;
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

/** Grams per 100 g from a Chomp nutrient entry (they come in G, MG or µg). */
function grams(n: any): number | undefined {
  const v = num(n?.per_100g);
  if (v === undefined) return undefined;
  const unit = String(n.measurement_unit ?? '').toLowerCase();
  if (unit === 'g') return v;
  if (unit === 'mg') return v / 1000;
  if (unit === 'ug' || unit === 'µg') return v / 1e6;
  return undefined;
}

export function chompNutrients(list: any[] | undefined): Nutriments {
  const find = (re: RegExp) => (list ?? []).find((n) => re.test(String(n?.name ?? '').toLowerCase()));
  const energy = (list ?? []).filter((n) => /^energy/i.test(n?.name ?? ''));
  const kcalEntry = energy.find((n) => String(n.measurement_unit).toLowerCase() === 'kcal');
  const kjEntry = energy.find((n) => String(n.measurement_unit).toLowerCase() === 'kj');
  const kcal = num(kcalEntry?.per_100g) ?? (num(kjEntry?.per_100g) !== undefined ? kjEntry.per_100g / 4.184 : undefined);
  const sodium = grams(find(/^sodium/));
  const round = (v: number | undefined) => (v === undefined ? undefined : Math.round(v * 100) / 100);
  return {
    kcal: kcal !== undefined ? Math.round(kcal) : undefined,
    protein: round(grams(find(/^protein/))),
    fat: round(grams(find(/^total lipid|^fat\b|^total fat/))),
    satFat: round(grams(find(/saturated/))),
    carbs: round(grams(find(/^carbohydrate/))),
    sugars: round(grams(find(/^(total )?sugars/))),
    fibre: round(grams(find(/^fib(er|re)/))),
    // UK labels show salt; salt = sodium × 2.5.
    salt: sodium !== undefined ? round(sodium * 2.5) : undefined,
  };
}

/** Chomp lists allergens as plain words; Scan Buddy uses Open Food Facts tags. */
const ALLERGEN_TAGS: [RegExp, string][] = [
  [/milk|dairy|lactose/, 'en:milk'],
  [/wheat|gluten|barley|rye|oat/, 'en:gluten'],
  [/peanut/, 'en:peanuts'],
  [/tree nut|almond|hazelnut|walnut|cashew|pecan|pistachio|^nuts?$/, 'en:nuts'],
  [/egg/, 'en:eggs'],
  [/soy/, 'en:soybeans'],
  [/shellfish|crustacean|shrimp|prawn|crab|lobster/, 'en:crustaceans'],  // before fish, or "shellfish" reads as fish
  [/fish/, 'en:fish'],
  [/mollusc|mollusk/, 'en:molluscs'],
  [/sesame/, 'en:sesame-seeds'],
  [/mustard/, 'en:mustard'],
  [/celery/, 'en:celery'],
  [/lupin/, 'en:lupin'],
  [/sulphite|sulfite|sulphur dioxide|sulfur dioxide/, 'en:sulphur-dioxide-and-sulphites'],
];

export function allergenTags(words: unknown): string[] {
  if (!Array.isArray(words)) return [];
  const out = new Set<string>();
  for (const w of words) {
    const t = String(w).toLowerCase().trim();
    const hit = ALLERGEN_TAGS.find(([re]) => re.test(t));
    if (hit) out.add(hit[1]);
  }
  return [...out];
}

/** "100g", "1.5 kg", "330 ml" → grams or ml. */
export function parseSize(text: unknown): number | undefined {
  const m = String(text ?? '').toLowerCase().match(/([\d.]+)\s*(kg|g|ml|cl|l)\b/);
  if (!m) return undefined;
  const v = parseFloat(m[1]);
  if (!Number.isFinite(v) || v <= 0) return undefined;
  return v * ({ kg: 1000, l: 1000, cl: 10, g: 1, ml: 1 } as Record<string, number>)[m[2]];
}

function dietTags(labels: any): string[] {
  const out: string[] = [];
  for (const kind of ['vegan', 'vegetarian'] as const) {
    const l = labels?.[kind];
    // Chomp's guess is unreliable when the ingredients aren't in English.
    if (!l || l.confidence === false) continue;
    if (l.compatibility_level === 2) out.push(`en:${kind}`);
    else if (l.compatibility_level === 1) out.push(`en:maybe-${kind}`);
    else if (l.compatibility_level === 0) out.push(`en:non-${kind}`);
  }
  return out;
}

export function mapChomp(raw: any, code: string): Product {
  const categories: string[] = Array.isArray(raw.categories) ? raw.categories.map(String) : [];
  const servingUnit = String(raw.serving?.measurement_unit ?? '').toLowerCase();
  const serving = num(raw.serving?.size);
  const list: string[] = Array.isArray(raw.ingredient_list) ? raw.ingredient_list.filter((t: unknown) => typeof t === 'string') : [];
  return {
    code,
    name: raw.name || 'Unnamed product',
    brand: raw.brand || undefined,
    imageUrl: raw.packaging_photos?.front?.small || undefined,
    categories,
    allergens: allergenTags(raw.allergens),
    traces: allergenTags(raw.traces),
    labels: raw.diet_labels?.gluten_free?.compatibility_level === 2 && raw.diet_labels.gluten_free.confidence ? ['en:gluten-free'] : [],
    additives: [],
    analysis: dietTags(raw.diet_labels),
    ingredients: raw.has_english_ingredients === false ? [] : list.map((text) => ({ text, sub: [] })),
    ingredientsText: raw.ingredients || undefined,
    ingredientsLang: raw.has_english_ingredients === false ? 'other' : undefined,
    servingGrams: serving && (servingUnit === 'g' || servingUnit === 'ml') ? serving : undefined,
    packageQuantity: parseSize(raw.package?.size),
    quantityText: raw.package?.size || undefined,
    isDrink: categories.some((c) => /drink|beverage|juice|water|soda|cola/i.test(c)),
    per100: chompNutrients(raw.nutrients),
    sources: ['chomp'],
  };
}

/**
 * Fill the gaps in an Open Food Facts listing from Chomp. Open Food Facts wins wherever it
 * has data; Chomp only supplies what's missing, and the listing records both sources.
 */
export function fillGaps(off: Product, chomp: Product): Product {
  const hasNutrition = Object.values(off.per100).some((v) => v !== undefined);
  const hasIngredients = off.ingredients.length > 0 || !!off.ingredientsText;
  if (hasNutrition && hasIngredients) return off;
  return {
    ...off,
    imageUrl: off.imageUrl ?? chomp.imageUrl,
    per100: hasNutrition ? off.per100 : chomp.per100,
    ingredients: hasIngredients ? off.ingredients : chomp.ingredients,
    ingredientsText: hasIngredients ? off.ingredientsText : chomp.ingredientsText,
    ingredientsLang: hasIngredients ? off.ingredientsLang : chomp.ingredientsLang,
    allergens: off.allergens.length ? off.allergens : chomp.allergens,
    traces: off.traces.length ? off.traces : chomp.traces,
    analysis: off.analysis.length ? off.analysis : chomp.analysis,
    servingGrams: off.servingGrams ?? chomp.servingGrams,
    packageQuantity: off.packageQuantity ?? chomp.packageQuantity,
    quantityText: off.quantityText ?? chomp.quantityText,
    sources: ['off', 'chomp'],
  };
}
