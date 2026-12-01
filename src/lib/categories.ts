import type { Category } from './types';

const WORDS: [Category, RegExp][] = [
  ['Fruit & veg', /\b(apple|banana|orange|grape|berr|lemon|lime|pear|melon|tomato|potato|onion|garlic|carrot|pepper|lettuce|salad|spinach|broccoli|cucumber|mushroom|avocado|herb|veg|fruit)/i],
  ['Bakery', /\b(bread|loaf|roll|bagel|wrap|pitta|croissant|crumpet|muffin|cake|naan)/i],
  ['Dairy & eggs', /\b(milk|cheese|yog|butter|cream|egg|cheddar|mozzarella)/i],
  ['Meat & fish', /\b(chicken|beef|lamb|pork|mince|bacon|ham|sausage|fish|salmon|tuna|cod|prawn|turkey)/i],
  ['Frozen', /\b(frozen|ice cream|peas)\b/i],
  ['Drinks', /\b(water|juice|cola|coke|squash|tea|coffee|drink|lemonade|beer|wine)/i],
  ['Snacks', /\b(crisp|chocolate|biscuit|sweet|snack|bar|popcorn|nuts)\b/i],
  ['Household', /\b(soap|toilet|tissue|washing|detergent|bin bag|foil|cling|sponge|bleach|shampoo)/i],
  ['Cupboard', /\b(rice|pasta|flour|sugar|oil|sauce|tin|can|beans|cereal|oats|soup|spice|salt|jam|honey|stock|lentil|noodle)/i],
];

/** A best guess so quick lists still group sensibly. The user can change it. */
export function guessCategory(name: string): Category {
  for (const [cat, re] of WORDS) if (re.test(name)) return cat;
  return 'Other';
}

/** Words in common between a product name and a list item, for "is this on your list?". */
export function matchesListItem(productName: string, itemName: string): boolean {
  const words = (t: string) =>
    new Set(
      t
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter((w) => w.length > 2),
    );
  const a = words(productName);
  for (const w of words(itemName)) if (a.has(w) || a.has(`${w}s`) || a.has(w.replace(/s$/, ''))) return true;
  return false;
}

const FILLER = new Set(['the', 'and', 'with', 'energy', 'drink', 'drinks', 'can', 'cans', 'pack', 'bottle', 'original', 'flavour', 'flavor']);
const words = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !/^\d/.test(w) && !/^\d*(ml|cl|l|g|kg)$/.test(w));

/**
 * Is a search result really the same product as an incomplete listing?
 * Strict on purpose: every word of our name must appear, and at most one extra
 * word is allowed (after ignoring brand words and filler), so "Ultra Red" doesn't
 * match "Ultra Ruby Red" or a pizza.
 */
export function sameProduct(name: string, brand: string | undefined, candName: string, candBrand: string | undefined): boolean {
  const ours = words(name).filter((w) => !FILLER.has(w));
  if (!ours.length) return false;
  if (brand && candBrand && !words(candBrand).some((w) => words(brand).includes(w))) return false;
  const brandWords = new Set([...words(brand ?? ''), ...words(candBrand ?? '')]);
  const theirs = words(candName).filter((w) => !FILLER.has(w));
  const set = new Set(theirs);
  if (!ours.every((w) => set.has(w) || set.has(`${w}s`) || set.has(w.replace(/s$/, '')))) return false;
  const extras = theirs.filter((w) => !ours.includes(w) && !brandWords.has(w));
  return extras.length <= 1;
}
