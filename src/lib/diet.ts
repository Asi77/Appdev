import { halalNote } from './analysis';
import type { Diet, Ingredient, Preferences, Product } from './types';

/**
 * Dietary suitability, checked conservatively from label data.
 * Three outcomes only, and none is a guarantee: the pack is always the final word.
 */
export type Suitability = 'suitable' | 'unsuitable' | 'unknown';

export interface DietCheck {
  id: keyof Diet | `avoid:${string}`;
  label: string;
  status: Suitability;
  reason: string;
}

export const STATUS_LABEL: Record<Suitability, string> = {
  suitable: 'Suitable based on available evidence',
  unsuitable: 'Potentially unsuitable',
  unknown: 'Cannot determine',
};

const DIET_LABEL: Record<keyof Diet, string> = {
  halal: 'Halal',
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
  glutenFree: 'Gluten-free',
  dairyFree: 'Dairy-free',
  nutFree: 'Nut avoidance',
};

const hasIngredients = (p: Product) => p.ingredients.length > 0 || !!p.ingredientsText;

function flat(list: Ingredient[]): Ingredient[] {
  return list.flatMap((i) => [i, ...flat(i.sub)]);
}

/** Vegan and vegetarian: certification label first, then Open Food Facts' ingredient analysis. */
function plantCheck(p: Product, kind: 'vegan' | 'vegetarian'): Omit<DietCheck, 'id' | 'label'> {
  if (p.labels.includes(`en:${kind}`)) return { status: 'suitable', reason: `A ${kind} label is listed for this product.` };
  const offenders = flat(p.ingredients)
    .filter((i) => i[kind] === 'no')
    .map((i) => i.text.toLowerCase());
  if (p.analysis.includes(`en:non-${kind}`) || offenders.length)
    return {
      status: 'unsuitable',
      reason: offenders.length ? `Contains ${[...new Set(offenders)].slice(0, 3).join(', ')}.` : `Ingredients include non-${kind} items.`,
    };
  if (p.analysis.includes(`en:${kind}`))
    return { status: 'suitable', reason: `No non-${kind} ingredients found in the listed ingredients. Not a certification.` };
  if (!hasIngredients(p)) return { status: 'unknown', reason: 'No ingredient list is available.' };
  return { status: 'unknown', reason: `Some ingredients could be ${kind === 'vegan' ? 'animal-derived' : 'from meat or fish'}. Check the pack.` };
}

/** Allergen-type needs: declared → unsuitable, "may contain" → unsuitable, nothing declared → evidence only. */
function allergenCheck(p: Product, tags: string[], noun: string, freeLabels: string[]): Omit<DietCheck, 'id' | 'label'> {
  if (tags.some((t) => p.allergens.includes(t))) return { status: 'unsuitable', reason: `Declares ${noun}.` };
  if (tags.some((t) => p.traces.includes(t))) return { status: 'unsuitable', reason: `May contain ${noun} (precautionary label).` };
  if (freeLabels.some((l) => p.labels.includes(l)))
    return { status: 'suitable', reason: `A ${noun}-free label is listed. Check the pack.` };
  if (!hasIngredients(p)) return { status: 'unknown', reason: 'No ingredient or allergen information is available.' };
  return { status: 'suitable', reason: `No ${noun} declared on the listed label data. This is not a guarantee.` };
}

export function dietChecks(p: Product, prefs: Preferences): DietCheck[] {
  const out: DietCheck[] = [];
  const add = (id: keyof Diet, r: Omit<DietCheck, 'id' | 'label'>) => out.push({ id, label: DIET_LABEL[id], ...r });
  const d = prefs.diet;

  if (d.vegan) add('vegan', plantCheck(p, 'vegan'));
  if (d.vegetarian && !d.vegan) add('vegetarian', plantCheck(p, 'vegetarian'));
  if (d.glutenFree) add('glutenFree', allergenCheck(p, ['en:gluten'], 'gluten', ['en:no-gluten', 'en:gluten-free']));
  if (d.dairyFree) add('dairyFree', allergenCheck(p, ['en:milk'], 'milk', ['en:no-milk', 'en:no-lactose', 'en:dairy-free']));
  if (d.nutFree) add('nutFree', allergenCheck(p, ['en:nuts', 'en:peanuts'], 'nuts', ['en:no-nuts']));
  if (d.halal && prefs.consentHalal) {
    const note = halalNote(p);
    if (!note) add('halal', { status: 'unknown', reason: 'No ingredient list is available.' });
    else if (note.status === 'contains') add('halal', { status: 'unsuitable', reason: `${note.lines.join('. ')}.` });
    else if (note.status === 'uncertain') add('halal', { status: 'unknown', reason: note.lines[0] });
    // Never "halal": at most, nothing haram was found in the listed ingredients.
    else
      add('halal', {
        status: 'suitable',
        reason: p.labels.includes('en:halal')
          ? 'A halal label is listed. Check the certification on the pack.'
          : 'No haram ingredients found in the listed ingredients. Not certified.',
      });
  }

  const text = [p.ingredientsText ?? '', ...flat(p.ingredients).map((i) => i.text)].join(' ').toLowerCase();
  for (const word of prefs.avoid) {
    const w = word.trim().toLowerCase();
    if (!w) continue;
    out.push({
      id: `avoid:${w}`,
      label: `Avoid ${w}`,
      ...(!text.trim()
        ? { status: 'unknown' as const, reason: 'No ingredient list is available.' }
        : text.includes(w)
          ? { status: 'unsuitable' as const, reason: `"${w}" appears in the ingredients.` }
          : { status: 'suitable' as const, reason: `"${w}" isn't in the listed ingredients.` }),
    });
  }
  return out;
}

export const NO_DIET: Diet = {
  halal: false,
  vegetarian: false,
  vegan: false,
  glutenFree: false,
  dairyFree: false,
  nutFree: false,
};
