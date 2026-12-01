export type Goal = 'lose' | 'maintain' | 'gain';
export type Sex = 'female' | 'male';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'very';

/** The 14 allergens UK law requires food labels to declare. */
export const ALLERGENS = [
  { id: 'gluten', label: 'Gluten', tags: ['en:gluten'] },
  { id: 'crustaceans', label: 'Crustaceans', tags: ['en:crustaceans'] },
  { id: 'eggs', label: 'Eggs', tags: ['en:eggs'] },
  { id: 'fish', label: 'Fish', tags: ['en:fish'] },
  { id: 'peanuts', label: 'Peanuts', tags: ['en:peanuts'] },
  { id: 'soy', label: 'Soya', tags: ['en:soybeans'] },
  { id: 'milk', label: 'Milk', tags: ['en:milk'] },
  { id: 'nuts', label: 'Tree nuts', tags: ['en:nuts'] },
  { id: 'celery', label: 'Celery', tags: ['en:celery'] },
  { id: 'mustard', label: 'Mustard', tags: ['en:mustard'] },
  { id: 'sesame', label: 'Sesame', tags: ['en:sesame-seeds'] },
  { id: 'sulphites', label: 'Sulphites', tags: ['en:sulphur-dioxide-and-sulphites'] },
  { id: 'lupin', label: 'Lupin', tags: ['en:lupin'] },
  { id: 'molluscs', label: 'Molluscs', tags: ['en:molluscs'] },
] as const;

export type AllergenId = (typeof ALLERGENS)[number]['id'];

/** Optional personal calorie target. Nothing in the app needs it. */
export interface Profile {
  goal: Goal;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: Activity;
}

export interface Diet {
  halal: boolean;
  vegetarian: boolean;
  vegan: boolean;
  glutenFree: boolean;
  dairyFree: boolean;
  nutFree: boolean;
}

/** Dietary preferences and allergies. Health and religious data, so each needs explicit consent. */
export interface Preferences {
  allergens: AllergenId[];
  diet: Diet;
  /** Extra words to avoid in ingredient lists, e.g. "palm oil". */
  avoid: string[];
  /** Consent to store allergies and dietary needs (health data under UK GDPR). */
  consentHealth: boolean;
  /** Separate explicit consent for halal: it can reveal religious belief (special category data). */
  consentHalal: boolean;
}

export interface AlertSettings {
  highSugar: boolean;
  highSalt: boolean;
  highSatFat: boolean;
  /** Per 100g thresholds. Drinks use half. Defaults are the UK "high" front-of-pack limits. */
  sugarLimit: number;
  saltLimit: number;
  satFatLimit: number;
  calorieTarget: boolean;
  budget: boolean;
  diet: boolean;
}

export interface Household {
  adults: number;
  children: number;
  days: number;
  /** Whether the shop covers all of the household's food or only part of it. */
  coverage: 'all' | 'part';
}

export interface Nutriments {
  kcal?: number;
  protein?: number;
  fat?: number;
  satFat?: number;
  carbs?: number;
  sugars?: number;
  fibre?: number;
  salt?: number;
}

export interface Ingredient {
  id?: string;
  text: string;
  vegan?: 'yes' | 'no' | 'maybe';
  vegetarian?: 'yes' | 'no' | 'maybe';
  sub: Ingredient[];
}

export interface Product {
  code: string;
  name: string;
  brand?: string;
  imageUrl?: string;
  stores?: string;
  categories: string[];
  allergens: string[];
  traces: string[];
  labels: string[];
  additives: string[]; // Open Food Facts tags, e.g. "en:e250"
  /** Open Food Facts ingredient analysis, e.g. "en:vegan", "en:maybe-vegetarian". */
  analysis: string[];
  nutriscoreGrade?: string; // 'a' to 'e'
  ingredients: Ingredient[];
  ingredientsText?: string;
  /** Language of the ingredient list when it isn't English, e.g. "de". */
  ingredientsLang?: string;
  /** Serving size in g or ml, as printed. */
  servingGrams?: number;
  /** Whole pack size in g or ml (multipacks: the total). */
  packageQuantity?: number;
  /** The pack size as printed, e.g. "4 x 45 g". */
  quantityText?: string;
  isDrink: boolean;
  per100: Nutriments;
  /** Where the data came from. Missing means Open Food Facts only (older cached data). */
  sources?: ('off' | 'chomp')[];
}

/** A snapshot of what a basket needs from a product, so totals work offline. */
export interface ProductSnapshot {
  code: string;
  name: string;
  brand?: string;
  imageUrl?: string;
  packageQuantity?: number;
  quantityText?: string;
  isDrink?: boolean;
  per100?: Nutriments;
}

export interface BasketItem {
  id: string;
  /** Missing for items added by name from a shopping list. */
  code?: string;
  name: string;
  brand?: string;
  imageUrl?: string;
  qty: number;
  /** Price per pack in pounds, entered by the user. Never fetched or guessed. */
  price?: number;
  packageQuantity?: number;
  quantityText?: string;
  isDrink?: boolean;
  per100?: Nutriments;
  addedAt: number;
}

export const CATEGORIES = [
  'Fruit & veg',
  'Bakery',
  'Dairy & eggs',
  'Meat & fish',
  'Cupboard',
  'Frozen',
  'Drinks',
  'Snacks',
  'Household',
  'Other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export interface ListItem {
  id: string;
  name: string;
  qty: number;
  category: Category;
  done: boolean;
  /** Estimated price per item, if the user enters one. */
  price?: number;
  product?: ProductSnapshot;
  /** Set once the item has been moved into the basket, so it isn't added twice. */
  inBasket?: boolean;
}

export interface ShoppingList {
  id: string;
  name: string;
  createdAt: number;
  items: ListItem[];
}

export interface Trip {
  id: string;
  date: number;
  items: BasketItem[];
  budget: number | null;
  household: Household | null;
}

export interface ProductRef {
  code: string;
  name: string;
  brand?: string;
  imageUrl?: string;
  at: number;
}
