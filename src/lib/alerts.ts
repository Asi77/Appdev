import { allergenAlerts, dailyTargets } from './analysis';
import type { BudgetSummary } from './budget';
import { fmtMoney } from './budget';
import { dietChecks } from './diet';
import { fmtNum } from './nutrition';
import type { AlertSettings, Preferences, Product, Profile } from './types';

export interface Alert {
  id: string;
  /** "allergen" alerts are safety warnings and always shown; "info" alerts are optional. */
  kind: 'allergen' | 'info';
  text: string;
}

export const DEFAULT_ALERTS: AlertSettings = {
  highSugar: false,
  highSalt: false,
  highSatFat: false,
  sugarLimit: 22.5,
  saltLimit: 1.5,
  satFatLimit: 5,
  calorieTarget: false,
  budget: true,
  diet: true,
};

export function productAlerts(
  p: Product,
  prefs: Preferences,
  settings: AlertSettings,
  profile: Profile | null,
): Alert[] {
  const out: Alert[] = [];
  if (prefs.consentHealth) {
    const a = allergenAlerts(p, prefs.allergens);
    if (a.contains.length)
      out.push({ id: 'allergen', kind: 'allergen', text: `Contains ${a.contains.join(', ').toLowerCase()}, which you avoid.` });
    else if (a.mayContain.length)
      out.push({ id: 'traces', kind: 'allergen', text: `May contain ${a.mayContain.join(', ').toLowerCase()}.` });
  }

  // Drinks use half the food limit, as UK front-of-pack labels do.
  const f = p.isDrink ? 0.5 : 1;
  const per = p.isDrink ? '100ml' : '100g';
  const n = p.per100;
  if (settings.highSugar && n.sugars !== undefined && n.sugars > settings.sugarLimit * f)
    out.push({ id: 'sugar', kind: 'info', text: `High in sugar: ${fmtNum(n.sugars)}g per ${per}.` });
  if (settings.highSalt && n.salt !== undefined && n.salt > settings.saltLimit * f)
    out.push({ id: 'salt', kind: 'info', text: `High in salt: ${fmtNum(n.salt)}g per ${per}.` });
  if (settings.highSatFat && n.satFat !== undefined && n.satFat > settings.satFatLimit * f)
    out.push({ id: 'satfat', kind: 'info', text: `High in saturated fat: ${fmtNum(n.satFat)}g per ${per}.` });

  if (settings.calorieTarget && profile && n.kcal !== undefined && p.servingGrams) {
    const serving = (n.kcal * p.servingGrams) / 100;
    const share = serving / dailyTargets(profile).kcal;
    if (share >= 0.25)
      out.push({
        id: 'kcal',
        kind: 'info',
        text: `One ${p.servingGrams}${p.isDrink ? 'ml' : 'g'} serving is about ${Math.round(share * 100)}% of your daily calorie target.`,
      });
  }

  if (settings.diet && prefs.consentHealth) {
    const clash = dietChecks(p, prefs).filter((c) => c.status === 'unsuitable');
    if (clash.length)
      out.push({ id: 'diet', kind: 'info', text: `May not suit: ${clash.map((c) => c.label.toLowerCase()).join(', ')}.` });
  }
  return out;
}

export function budgetAlert(b: BudgetSummary, settings: AlertSettings): string | null {
  if (!settings.budget || b.budget === null) return null;
  if (b.level === 'over') return `You're ${fmtMoney(b.overBy)} over your ${fmtMoney(b.budget)} budget.`;
  if (b.level === 'reached') return `You've reached your ${fmtMoney(b.budget)} budget.`;
  if (b.level === 'warn') return `You've used ${Math.round((b.used ?? 0) * 100)}% of your budget. ${fmtMoney(b.remaining ?? 0)} left.`;
  return null;
}
