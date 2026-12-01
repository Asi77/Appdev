import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavSpace } from '@/components/BottomNav';
import { Chip, ChoiceRow, Field, Header, PrimaryButton, Section, Segmented, SwitchRow, TextButton, type IconName } from '@/components/kit';
import { dailyTargets } from '@/lib/analysis';
import { fmtMoney, parseMoney } from '@/lib/budget';
import { confirm } from '@/lib/confirm';
import { DEFAULT_HOUSEHOLD, useStore } from '@/lib/store';
import { fonts, ink, shadow } from '@/lib/theme';
import { ALLERGENS, type AllergenId, type Diet, type Household, type Preferences } from '@/lib/types';

const DIETS: { key: keyof Diet; label: string }[] = [
  { key: 'vegetarian', label: 'Vegetarian' },
  { key: 'vegan', label: 'Vegan' },
  { key: 'glutenFree', label: 'Gluten-free' },
  { key: 'dairyFree', label: 'Dairy-free' },
  { key: 'nutFree', label: 'Nut avoidance' },
];

export default function Profile() {
  const insets = useSafeAreaInsets();
  const navSpace = useNavSpace();
  const profile = useStore((s) => s.profile);

  return (
    <View style={s.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: navSpace + 32 }} keyboardShouldPersistTaps="handled">
        <Header title="Profile" />
        <Text style={s.lead}>Everything here is optional and stays on this phone.</Text>

        <DietCard />
        <AlertsCard />
        <BudgetCard />
        <HouseholdCard />

        <Section title="More">
          <LinkRow
            icon="target"
            label="Personal calorie target"
            value={profile ? `${dailyTargets(profile).kcal.toLocaleString('en-GB')} kcal a day` : 'Not set'}
            onPress={() => router.push('/targets')}
          />
          <LinkRow icon="clock" label="History and favourites" onPress={() => router.push('/history')} />
        </Section>

        <Section title="Your data">
          <Text style={s.body}>
            Scan Buddy has no account and sends nothing about you anywhere. Product lookups send the barcode only, to Open Food Facts and, when it has no details, to Chomp.
          </Text>
          <View style={{ alignItems: 'flex-start', marginTop: 4 }}>
            <TextButton
              label="Delete all my data"
              color={ink.avoid}
              onPress={() =>
                confirm(
                  'Delete all your data?',
                  'Preferences, basket, lists, history and favourites are removed from this phone. This can’t be undone.',
                  'Delete everything',
                  () => useStore.getState().deleteAllData(),
                )
              }
            />
          </View>
        </Section>
      </ScrollView>
    </View>
  );
}

function LinkRow({ icon, label, value, onPress }: { icon: IconName; label: string; value?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.link, pressed && { opacity: 0.8 }]}>
      <View style={s.linkIcon}>
        <Feather name={icon} size={18} color={ink.ink} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.linkLabel}>{label}</Text>
        {value && <Text style={s.linkValue}>{value}</Text>}
      </View>
      <Feather name="chevron-right" size={20} color={ink.inkSoft} />
    </Pressable>
  );
}

function DietCard() {
  const saved = useStore((s) => s.prefs);
  const [d, setD] = useState<Preferences>(saved);
  const [avoidText, setAvoidText] = useState(saved.avoid.join(', '));
  const [note, setNote] = useState<string | null>(null);
  const dirty = JSON.stringify({ ...d, avoid: avoidText }) !== JSON.stringify({ ...saved, avoid: saved.avoid.join(', ') });
  const toggleAllergen = (id: AllergenId) =>
    setD({ ...d, allergens: d.allergens.includes(id) ? d.allergens.filter((x) => x !== id) : [...d.allergens, id] });
  const setDiet = (key: keyof Diet, v: boolean) => setD({ ...d, diet: { ...d.diet, [key]: v } });

  const save = () => {
    const avoid = avoidText.split(',').map((w) => w.trim()).filter(Boolean);
    useStore.getState().setPrefs({ ...d, avoid });
    const now = useStore.getState().prefs;
    setD(now);
    setAvoidText(now.avoid.join(', '));
    setNote(d.consentHealth ? 'Saved.' : 'Saved. Without consent, no allergies or diets are kept.');
  };

  return (
    <Section title="Diet and allergies" hint="Used to check each product. Results are never a guarantee: always read the pack.">
      <View style={s.card}>
        <ChoiceRow
          kind="checkbox"
          label="Store my allergies and dietary needs"
          hint="This is health information. It stays on this phone and you can delete it at any time."
          selected={d.consentHealth}
          onPress={() => setD({ ...d, consentHealth: !d.consentHealth })}
        />
        <View style={!d.consentHealth && { opacity: 0.45 }} pointerEvents={d.consentHealth ? 'auto' : 'none'}>
          <Text style={s.sub}>Allergies</Text>
          <View style={s.chips}>
            {ALLERGENS.map((a) => (
              <Chip key={a.id} label={a.label} selected={d.allergens.includes(a.id)} onPress={() => toggleAllergen(a.id)} />
            ))}
          </View>
          <Text style={s.sub}>Diet</Text>
          {DIETS.map((x) => (
            <SwitchRow key={x.key} label={x.label} value={d.diet[x.key]} onChange={(v) => setDiet(x.key, v)} />
          ))}
          <SwitchRow
            label="Halal"
            hint="Flags pork, alcohol and uncertain ingredients. Never claims a product is certified."
            value={d.diet.halal}
            onChange={(v) => setDiet('halal', v)}
          />
          {d.diet.halal && (
            <ChoiceRow
              kind="checkbox"
              label="Store my halal preference"
              hint="This can reveal religious belief, which is special category data under UK GDPR. You can turn it off at any time."
              selected={d.consentHalal}
              onPress={() => setD({ ...d, consentHalal: !d.consentHalal })}
            />
          )}
          <Text style={s.sub}>Other ingredients to avoid</Text>
          <TextInput
            value={avoidText}
            onChangeText={setAvoidText}
            placeholder="e.g. palm oil, aspartame"
            placeholderTextColor={ink.inkSoft}
            accessibilityLabel="Other ingredients to avoid, separated by commas"
            style={s.input}
          />
        </View>
        {d.diet.halal && !d.consentHalal && d.consentHealth && <Text style={s.warn}>Tick the halal consent box, or the halal check won’t be saved.</Text>}
        <PrimaryButton label="Save preferences" onPress={save} disabled={!dirty} style={{ marginTop: 14 }} />
        {note && !dirty && <Text style={s.saved}>{note}</Text>}
      </View>
    </Section>
  );
}

type LimitKey = 'sugarLimit' | 'saltLimit' | 'satFatLimit';

function Limit({ k, label }: { k: LimitKey; label: string }) {
  const value = useStore((st) => st.alerts[k]);
  const [t, setT] = useState(String(value));
  return (
    <View style={s.limit}>
      <Text style={s.limitLabel}>{label}</Text>
      <TextInput
        value={t}
        onChangeText={setT}
        onBlur={() => {
          const n = parseFloat(t.replace(',', '.'));
          if (Number.isFinite(n) && n > 0) useStore.getState().setAlerts({ [k]: n });
          else setT(String(value));
        }}
        keyboardType="decimal-pad"
        accessibilityLabel={`${label} limit, grams per 100 grams`}
        style={s.limitInput}
      />
      <Text style={s.limitUnit}>g per 100g</Text>
    </View>
  );
}

function AlertsCard() {
  const a = useStore((s) => s.alerts);
  const hasProfile = useStore((s) => !!s.profile);
  const set = useStore.getState().setAlerts;
  return (
    <Section title="Alerts" hint="All optional. Allergy warnings always show once you’ve saved allergies.">
      <View style={s.card}>
        <SwitchRow label="High sugar" value={a.highSugar} onChange={(v) => set({ highSugar: v })} />
        {a.highSugar && <Limit k="sugarLimit" label="Sugar above" />}
        <SwitchRow label="High salt" value={a.highSalt} onChange={(v) => set({ highSalt: v })} />
        {a.highSalt && <Limit k="saltLimit" label="Salt above" />}
        <SwitchRow label="High saturated fat" value={a.highSatFat} onChange={(v) => set({ highSatFat: v })} />
        {a.highSatFat && <Limit k="satFatLimit" label="Saturates above" />}
        <SwitchRow
          label="Large share of my calorie target"
          hint={hasProfile ? 'When one serving is a quarter or more of your daily target.' : 'Set a personal calorie target first.'}
          value={a.calorieTarget && hasProfile}
          disabled={!hasProfile}
          onChange={(v) => set({ calorieTarget: v })}
        />
        <SwitchRow label="Budget" hint="At 80%, at 100% and when you go over." value={a.budget} onChange={(v) => set({ budget: v })} />
        <SwitchRow label="Conflicts with my diet" value={a.diet} onChange={(v) => set({ diet: v })} />
        <Text style={s.note}>Drinks use half the food limit, as UK labels do. Defaults are the UK “high” limits.</Text>
      </View>
    </Section>
  );
}

function BudgetCard() {
  const budget = useStore((s) => s.budget);
  const [t, setT] = useState(budget ? String(budget) : '');
  const parsed = parseMoney(t);
  const bad = t.length > 0 && parsed === undefined;
  return (
    <Section title="Shopping budget" hint="A spending limit for each shop. Prices are the ones you enter.">
      <View style={s.card}>
        <Field label="Budget per shop" suffix="£" value={t} onChangeText={setT} keyboardType="decimal-pad" placeholder="e.g. 60" error={bad ? 'Enter an amount like 60 or 45.50.' : undefined} />
        <PrimaryButton
          label={budget ? `Update (now ${fmtMoney(budget)})` : 'Save budget'}
          disabled={bad || (parsed ?? null) === budget}
          onPress={() => useStore.getState().setBudget(parsed ?? null)}
          style={{ marginTop: 12 }}
        />
      </View>
    </Section>
  );
}

function HouseholdCard() {
  const saved = useStore((s) => s.household);
  const [h, setH] = useState<Household>(saved ?? DEFAULT_HOUSEHOLD);
  const [text, setText] = useState({ adults: String(h.adults), children: String(h.children), days: String(h.days) });
  const n = (v: string) => (v.trim() === '' ? NaN : Number(v));
  const adults = n(text.adults);
  const children = n(text.children);
  const days = n(text.days);
  const ok =
    Number.isInteger(adults) && Number.isInteger(children) && Number.isInteger(days) && adults >= 0 && children >= 0 && adults + children >= 1 && adults + children <= 20 && days >= 1 && days <= 31;

  return (
    <Section title="Household and shopping length" hint="Turns basket totals into illustrative averages per person per day. They assume everything is eaten and shared equally.">
      <View style={s.card}>
        <View style={s.row}>
          <Field label="Adults" value={text.adults} onChangeText={(v) => setText({ ...text, adults: v })} keyboardType="number-pad" />
          <Field label="Children" value={text.children} onChangeText={(v) => setText({ ...text, children: v })} keyboardType="number-pad" />
          <Field label="Days" value={text.days} onChangeText={(v) => setText({ ...text, days: v })} keyboardType="number-pad" />
        </View>
        {!ok && <Text style={s.warn}>Use 1 to 20 people and 1 to 31 days.</Text>}
        <Text style={s.sub}>This shop covers</Text>
        <Segmented
          value={h.coverage}
          onChange={(coverage) => setH({ ...h, coverage })}
          options={[
            { value: 'all', label: 'All our food' },
            { value: 'part', label: 'Only part of it' },
          ]}
        />
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          {saved && (
            <TextButton label="Turn off" color={ink.avoid} onPress={() => useStore.getState().setHousehold(null)} />
          )}
          <PrimaryButton
            label={saved ? 'Update' : 'Save'}
            disabled={!ok}
            onPress={() => useStore.getState().setHousehold({ adults, children, days, coverage: h.coverage })}
            style={{ flex: 1 }}
          />
        </View>
        {saved && (
          <Text style={s.saved}>
            Saved: {saved.adults + saved.children} {saved.adults + saved.children === 1 ? 'person' : 'people'} over {saved.days} days.
          </Text>
        )}
      </View>
    </Section>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink.page },
  lead: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: ink.inkSoft, paddingHorizontal: 20 },
  card: { backgroundColor: ink.paper, borderRadius: 24, padding: 16, ...shadow },
  sub: { fontFamily: fonts.bodyBold, fontSize: 15, color: ink.ink, marginTop: 16, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { height: 48, borderWidth: 1, borderColor: ink.ink, borderRadius: 16, paddingHorizontal: 14, fontFamily: fonts.body, fontSize: 16, color: ink.ink },
  warn: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18, color: ink.avoid, marginTop: 8 },
  saved: { fontFamily: fonts.bodyMedium, fontSize: 13, color: ink.fits, marginTop: 8 },
  note: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: ink.inkSoft, marginTop: 8 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: ink.inkSoft },
  row: { flexDirection: 'row', gap: 10 },
  limit: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 12, marginBottom: 4 },
  limitLabel: { fontFamily: fonts.body, fontSize: 14, color: ink.inkSoft },
  limitInput: { width: 64, height: 40, borderWidth: 1, borderColor: ink.ink, borderRadius: 12, paddingHorizontal: 10, fontFamily: fonts.bodyBold, fontSize: 15, color: ink.ink },
  limitUnit: { fontFamily: fonts.body, fontSize: 13, color: ink.inkSoft },
  link: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: ink.paper, borderRadius: 20, padding: 14, marginBottom: 10, ...shadow },
  linkIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: ink.tint, alignItems: 'center', justifyContent: 'center' },
  linkLabel: { fontFamily: fonts.bodyBold, fontSize: 16, color: ink.ink },
  linkValue: { fontFamily: fonts.body, fontSize: 13, color: ink.inkSoft, marginTop: 2 },
});
