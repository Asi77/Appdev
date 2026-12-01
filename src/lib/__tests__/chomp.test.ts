import { allergenTags, chompNutrients, codeVariants, fillGaps, mapChomp, parseSize } from '../chomp';
import { mapProduct } from '../offMap';

const raw = {
  barcode: '5060337500401',
  name: 'Energy Drink Zero',
  brand: 'Test Brand',
  ingredients: 'Carbonated water, acid (citric acid), taurine',
  ingredient_list: ['Carbonated water', 'Citric acid', 'Taurine'],
  package: { quantity: 1, size: '500ml' },
  serving: { size: 250, measurement_unit: 'ml', size_fulltext: '1 serving' },
  categories: ['Energy Drinks'],
  nutrients: [
    { name: 'Energy', per_100g: 3, measurement_unit: 'KCAL' },
    { name: 'Protein', per_100g: 0, measurement_unit: 'G' },
    { name: 'Total lipid (fat)', per_100g: 0.1, measurement_unit: 'G' },
    { name: 'Fatty acids, total saturated', per_100g: 0, measurement_unit: 'G' },
    { name: 'Carbohydrate, by difference', per_100g: 0.9, measurement_unit: 'G' },
    { name: 'Sugars, total including NLEA', per_100g: 0, measurement_unit: 'G' },
    { name: 'Sodium, Na', per_100g: 80, measurement_unit: 'MG' },
  ],
  diet_labels: {
    vegan: { compatibility_level: 2, confidence: true },
    vegetarian: { compatibility_level: 2, confidence: true },
    gluten_free: { compatibility_level: 0, confidence: true },
  },
  allergens: ['Milk', 'Tree Nuts'],
  traces: [],
  has_english_ingredients: true,
};

describe('Chomp mapping', () => {
  it('converts nutrients to per-100 g values, with sodium as salt', () => {
    const n = chompNutrients(raw.nutrients);
    expect(n).toMatchObject({ kcal: 3, protein: 0, fat: 0.1, satFat: 0, carbs: 0.9, sugars: 0, salt: 0.2 });
    expect(n.fibre).toBeUndefined();
  });

  it('uses kJ when there is no kcal entry', () => {
    expect(chompNutrients([{ name: 'Energy', per_100g: 418.4, measurement_unit: 'kJ' }]).kcal).toBe(100);
  });

  it('maps a product with diet tags, allergens, pack and serving size', () => {
    const p = mapChomp(raw, '5060337500401');
    expect(p.name).toBe('Energy Drink Zero');
    expect(p.analysis).toEqual(['en:vegan', 'en:vegetarian']);
    expect(p.allergens).toEqual(['en:milk', 'en:nuts']);
    expect(p.packageQuantity).toBe(500);
    expect(p.servingGrams).toBe(250);
    expect(p.isDrink).toBe(true);
    expect(p.ingredients.map((i) => i.text)).toEqual(['Carbonated water', 'Citric acid', 'Taurine']);
    expect(p.sources).toEqual(['chomp']);
  });

  it('ignores diet guesses Chomp marks as low confidence', () => {
    const p = mapChomp({ ...raw, diet_labels: { vegan: { compatibility_level: 2, confidence: false } } }, '1');
    expect(p.analysis).toEqual([]);
  });

  it('parses pack sizes and allergen words', () => {
    expect(parseSize('1.5 kg')).toBe(1500);
    expect(parseSize('33cl')).toBe(330);
    expect(parseSize('4 bars')).toBeUndefined();
    expect(allergenTags(['Wheat', 'Soy', 'Shellfish', 'Sesame Seeds', 'nonsense'])).toEqual([
      'en:gluten',
      'en:soybeans',
      'en:crustaceans',
      'en:sesame-seeds',
    ]);
  });

  it('tries the EAN-13 and UPC-A forms of a barcode', () => {
    expect(codeVariants('070847811169')).toEqual(['070847811169', '0070847811169']);
    expect(codeVariants('0070847811169')).toEqual(['0070847811169', '070847811169']);
  });
});

describe('fillGaps', () => {
  const chomp = mapChomp(raw, '5060337500401');

  it('fills only what Open Food Facts is missing', () => {
    const off = mapProduct({ product_name: 'Ultra Red', brands: 'Monster', allergens_tags: [] }, '5060337500401');
    const merged = fillGaps(off, chomp);
    expect(merged.name).toBe('Ultra Red');
    expect(merged.per100.salt).toBe(0.2);
    expect(merged.ingredientsText).toContain('taurine');
    expect(merged.sources).toEqual(['off', 'chomp']);
  });

  it('leaves a complete Open Food Facts listing alone', () => {
    const off = mapProduct(
      { product_name: 'Beans', ingredients_text: 'Beans, tomato', nutriments: { 'energy-kcal_100g': 80 } },
      '1',
    );
    expect(fillGaps(off, chomp)).toBe(off);
  });
});
