import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavSpace } from '@/components/BottomNav';
import { ChoiceRow, Field, Header, PrimaryButton, Section, TextButton, type IconName } from '@/components/kit';
import { dailyTargets } from '@/lib/analysis';
import { useStore } from '@/lib/store';
import { fonts, ink, shadow } from '@/lib/theme';
import type { Activity, Goal, Profile, Sex } from '@/lib/types';

const GOALS: { id: Goal; label: string; hint: string; icon: IconName }[] = [
  { id: 'lose', label: 'Lose weight', hint: 'A gentle deficit, never below a safe minimum.', icon: 'trending-down' },
  { id: 'maintain', label: 'Stay where I am', hint: 'Eat to your maintenance calories.', icon: 'minus' },
  { id: 'gain', label: 'Gain weight or build muscle', hint: 'A small surplus, with more protein.', icon: 'trending-up' },
];
const ACTIVITY: { id: Activity; label: string; hint: string }[] = [
  { id: 'sedentary', label: 'Mostly sitting', hint: 'Desk job, little exercise.' },
  { id: 'light', label: 'Lightly active', hint: 'Exercise 1 to 3 times a week.' },
  { id: 'moderate', label: 'Active', hint: 'Exercise 3 to 5 times a week.' },
  { id: 'very', label: 'Very active', hint: 'Hard exercise 6 or more times a week.' },
];

function range(value: string, min: number, max: number) {
  if (!value) return { n: NaN, error: undefined };
  const n = parseFloat(value);
  return Number.isFinite(n) && n >= min && n <= max ? { n, error: undefined } : { n: NaN, error: `Use ${min} to ${max}.` };
}

/** Optional personal calorie target, used for the calorie alert and goal-aware verdicts. */
export default function Targets() {
  const insets = useSafeAreaInsets();
  const navSpace = useNavSpace();
  const profile = useStore((s) => s.profile);
  const [goal, setGoal] = useState<Goal>(profile?.goal ?? 'maintain');
  const [sex, setSex] = useState<Sex>(profile?.sex ?? 'female');
  const [age, setAge] = useState(profile ? String(profile.age) : '');
  const [height, setHeight] = useState(profile ? String(profile.heightCm) : '');
  const [weight, setWeight] = useState(profile ? String(profile.weightKg) : '');
  const [activity, setActivity] = useState<Activity>(profile?.activity ?? 'light');
  const [consent, setConsent] = useState(!!profile);

  const a = range(age, 16, 100);
  const h = range(height, 120, 230);
  const w = range(weight, 35, 300);
  const valid = !Number.isNaN(a.n) && !Number.isNaN(h.n) && !Number.isNaN(w.n);
  const draft: Profile | null = valid ? { goal, sex, age: a.n, heightCm: h.n, weightKg: w.n, activity } : null;
  const target = draft ? dailyTargets(draft) : null;

  return (
    <View style={s.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: navSpace + 32 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Header title="Calorie target" back />
        <Text style={s.lead}>Optional. A general estimate from the Mifflin-St Jeor formula, not medical or dietary advice.</Text>

        <Section title="Your goal">
          {GOALS.map((g) => (
            <ChoiceRow key={g.id} icon={g.icon} label={g.label} hint={g.hint} selected={goal === g.id} onPress={() => setGoal(g.id)} />
          ))}
        </Section>

        <Section title="About you">
          <View style={s.row}>
            <View style={{ flex: 1 }}>
              <ChoiceRow label="Female" selected={sex === 'female'} onPress={() => setSex('female')} />
            </View>
            <View style={{ flex: 1 }}>
              <ChoiceRow label="Male" selected={sex === 'male'} onPress={() => setSex('male')} />
            </View>
          </View>
          <View style={[s.row, { marginTop: 8 }]}>
            <Field label="Age" suffix="yrs" value={age} onChangeText={setAge} keyboardType="number-pad" error={a.error} />
            <Field label="Height" suffix="cm" value={height} onChangeText={setHeight} keyboardType="decimal-pad" error={h.error} />
            <Field label="Weight" suffix="kg" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" error={w.error} />
          </View>
        </Section>

        <Section title="How active are you?">
          {ACTIVITY.map((x) => (
            <ChoiceRow key={x.id} label={x.label} hint={x.hint} selected={activity === x.id} onPress={() => setActivity(x.id)} />
          ))}
        </Section>

        <View style={[s.card, { marginHorizontal: 20, marginTop: 24 }]}>
          <Text style={s.target} accessibilityLiveRegion="polite">
            {target ? `About ${target.kcal.toLocaleString('en-GB')} kcal and ${target.protein}g protein a day` : 'Add your age, height and weight to see your target.'}
          </Text>
          <ChoiceRow
            kind="checkbox"
            label="Store these details on this phone"
            hint="Your measurements are health information. Delete them at any time."
            selected={consent}
            onPress={() => setConsent(!consent)}
          />
          <PrimaryButton
            label="Save target"
            disabled={!draft || !consent}
            onPress={() => {
              useStore.getState().setProfile(draft);
              router.back();
            }}
          />
          {profile && (
            <View style={{ alignItems: 'center', marginTop: 4 }}>
              <TextButton
                label="Remove my target"
                color={ink.avoid}
                onPress={() => {
                  useStore.getState().setProfile(null);
                  useStore.getState().setAlerts({ calorieTarget: false });
                  router.back();
                }}
              />
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink.page },
  lead: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: ink.inkSoft, paddingHorizontal: 20 },
  row: { flexDirection: 'row', gap: 10 },
  card: { backgroundColor: ink.paper, borderRadius: 24, padding: 16, gap: 8, ...shadow },
  target: { fontFamily: fonts.display, fontSize: 18, lineHeight: 24, color: ink.ink, marginBottom: 4 },
});
