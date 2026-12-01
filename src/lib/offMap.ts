import type { Ingredient, Product } from './types';

export const FIELDS = [
  'code',
  'product_name',
  'product_name_en',
  'brands',
  'image_front_small_url',
  'stores',
  'categories_tags',
  'allergens_tags',
  'traces_tags',
  'labels_tags',
  'ingredients',
  'ingredients_text_en',
  'ingredients_text',
  'serving_quantity',
  'product_quantity',
  'product_quantity_unit',
  'quantity',
  'ingredients_analysis_tags',
  'lang',
  'nutriments',
  'nutriscore_grade',
  'additives_tags',
].join(',');

function num(v: unknown): number | undefined {
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined;
}

function mapIngredients(list: any[] | undefined): Ingredient[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((i) => i && typeof i.text === 'string')
    .map((i) => ({
      id: i.id,
      text: i.text.trim(),
      vegan: tri(i.vegan),
      vegetarian: tri(i.vegetarian),
      sub: mapIngredients(i.ingredients),
    }));
}

const tri = (v: unknown) => (v === 'yes' || v === 'no' || v === 'maybe' ? v : undefined);

/** Pack size in g or ml. Open Food Facts usually normalises it already; kg and l are converted. */
function packSize(raw: any): number | undefined {
  const q = num(raw.product_quantity);
  if (q === undefined || q <= 0) return undefined;
  const unit = String(raw.product_quantity_unit ?? 'g').toLowerCase();
  if (unit === 'kg' || unit === 'l') return q * 1000;
  if (unit === 'cl') return q * 10;
  if (unit === 'g' || unit === 'ml') return q;
  return undefined;
}

export function mapProduct(raw: any, code: string): Product {
  const n = raw.nutriments ?? {};
  const categories: string[] = raw.categories_tags ?? [];
  const kcal =
    num(n['energy-kcal_100g']) ??
    (num(n['energy_100g']) !== undefined ? num(n['energy_100g'])! / 4.184 : undefined);
  return {
    code: raw.code ?? code,
    name: raw.product_name_en || raw.product_name || 'Unnamed product',
    brand: raw.brands?.split(',')[0]?.trim() || undefined,
    imageUrl: raw.image_front_small_url,
    stores: raw.stores?.trim() || undefined,
    categories,
    allergens: raw.allergens_tags ?? [],
    traces: raw.traces_tags ?? [],
    labels: raw.labels_tags ?? [],
    additives: raw.additives_tags ?? [],
    analysis: raw.ingredients_analysis_tags ?? [],
    nutriscoreGrade: /^[a-e]$/.test(raw.nutriscore_grade ?? '') ? raw.nutriscore_grade : undefined,
    // The structured list is in the pack's main language. For non-English packs,
    // fall back to the English ingredients text when Open Food Facts has one.
    ingredients: raw.lang && raw.lang !== 'en' && raw.ingredients_text_en ? [] : mapIngredients(raw.ingredients),
    ingredientsText: raw.ingredients_text_en || raw.ingredients_text || undefined,
    ingredientsLang: !raw.ingredients_text_en && raw.ingredients_text && raw.lang && raw.lang !== 'en' ? raw.lang : undefined,
    servingGrams: num(raw.serving_quantity) || undefined,
    packageQuantity: packSize(raw),
    quantityText: raw.quantity?.trim() || undefined,
    isDrink: categories.includes('en:beverages'),
    per100: {
      kcal: kcal !== undefined ? Math.round(kcal) : undefined,
      sugars: num(n['sugars_100g']),
      fat: num(n['fat_100g']),
      satFat: num(n['saturated-fat_100g']),
      salt: num(n['salt_100g']),
      protein: num(n['proteins_100g']),
      carbs: num(n['carbohydrates_100g']),
      fibre: num(n['fiber_100g']),
    },
  };
}
