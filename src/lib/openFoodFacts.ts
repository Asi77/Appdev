import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { fillGaps, getChompProduct } from './chomp';
import { FIELDS, mapProduct } from './offMap';
import type { Product } from './types';

// Open Food Facts asks every client to identify itself with a User-Agent.
// Browsers don't let pages set this header, so it is only sent on native.
const USER_AGENT = 'ScanBuddy/0.1 (prototype)';
const BASE = 'https://world.openfoodfacts.org';
const CACHE_PREFIX = 'off:product:v3:';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const headers: Record<string, string> =
  Platform.OS === 'web' ? {} : { 'User-Agent': USER_AGENT };

/**
 * Looks a barcode up in Open Food Facts, then uses Chomp as a backup: for barcodes
 * Open Food Facts doesn't have, and to fill missing nutrition or ingredients.
 * Returns null when neither has the product.
 */
export async function getProduct(code: string): Promise<Product | null> {
  const off = await getOffProduct(code);
  const complete = off && Object.values(off.per100).some((v) => v !== undefined) && (off.ingredients.length || off.ingredientsText);
  if (complete) return off;
  // Chomp failing (offline, bad key) must never hide what Open Food Facts found.
  const chomp = await getChompProduct(code).catch(() => null);
  if (!chomp) return off;
  return off ? fillGaps(off, chomp) : chomp;
}

/**
 * Looks a barcode up in the local cache first, then Open Food Facts.
 * Returns null when the product isn't in the database.
 * Offline, it falls back to an expired cached copy if there is one.
 */
async function getOffProduct(code: string): Promise<Product | null> {
  const key = CACHE_PREFIX + code;
  let stale: Product | undefined;
  try {
    const cached = await AsyncStorage.getItem(key);
    if (cached) {
      const { at, product } = JSON.parse(cached);
      if (Date.now() - at < CACHE_TTL_MS) return product;
      stale = product;
    }
  } catch {
    // cache miss is fine
  }

  let res: Response;
  try {
    res = await fetch(`${BASE}/api/v2/product/${encodeURIComponent(code)}?fields=${FIELDS}`, { headers });
  } catch {
    // Offline: an old copy is better than nothing in a supermarket aisle.
    if (stale) return stale;
    throw new Error('You seem to be offline');
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Open Food Facts returned ${res.status}`);
  const json = await res.json();
  if (json.status !== 1 || !json.product) return null;

  const product = mapProduct(json.product, code);
  AsyncStorage.setItem(key, JSON.stringify({ at: Date.now(), product })).catch(() => {});
  return product;
}

/** UK products in one category, most-scanned first. */
export async function searchCategory(category: string): Promise<Product[]> {
  const params = new URLSearchParams({
    categories_tags: category,
    countries_tags: 'en:united-kingdom',
    fields: FIELDS,
    page_size: '40',
  });
  const res = await fetch(`${BASE}/api/v2/search?${params}`, { headers });
  if (!res.ok) throw new Error(`Open Food Facts search returned ${res.status}`);
  const json = await res.json();
  return (json.products ?? []).map((p: any) => mapProduct(p, p.code));
}

/** Free-text product search (the fallback when a barcode won't scan). UK products first. */
export async function searchProducts(text: string): Promise<Product[]> {
  const params = new URLSearchParams({
    search_terms: text,
    search_simple: '1',
    action: 'process',
    json: '1',
    page_size: '24',
    sort_by: 'unique_scans_n',
    tagtype_0: 'countries',
    tag_contains_0: 'contains',
    tag_0: 'united-kingdom',
    fields: FIELDS,
  });
  let res: Response;
  try {
    res = await fetch(`${BASE}/cgi/search.pl?${params}`, { headers });
  } catch {
    throw new Error('You seem to be offline');
  }
  if (!res.ok) throw new Error(`Open Food Facts search returned ${res.status}`);
  const body = await res.text();
  let json: any;
  try {
    json = JSON.parse(body);
  } catch {
    // During outages Open Food Facts serves an HTML "temporarily unavailable" page.
    throw new Error('Open Food Facts search is busy');
  }
  return (json.products ?? []).filter((p: any) => p.code).map((p: any) => mapProduct(p, p.code));
}
