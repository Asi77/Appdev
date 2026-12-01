import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavSpace } from '@/components/BottomNav';
import { Chip, Empty, Header, PrimaryButton, ProgressBar, Section, TextButton } from '@/components/kit';
import { basketNutrition, fmtAmount, householdAverages, itemNutrition, NUTRIENTS, type NutrientKey } from '@/lib/nutrition';
import { useStore } from '@/lib/store';
import { fonts, ink, shadow } from '@/lib/theme';

export default function NutritionDashboard() {
  const insets = useSafeAreaInsets();
  const navSpace = useNavSpace();
  const basket = useStore((s) => s.basket);
  const household = useStore((s) => s.household);
  const [key, setKey] = useState<NutrientKey>('kcal');
  const n = useMemo(() => basketNutrition(basket), [basket]);
  const avg = householdAverages(n.totals, household);
  const meta = NUTRIENTS.find((x) => x.key === key)!;

  // Each product's share of the selected nutrient, biggest first.
  const shares = basket
    .map((item) => ({ item, value: itemNutrition(item)?.[key] }))
    .filter((x): x is { item: (typeof basket)[number]; value: number } => x.value !== undefined && x.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = n.totals[key];

  return (
    <View style={s.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: navSpace + 32 }}>
        <Header title="Basket nutrition" back />
        {basket.length === 0 ? (
          <View style={s.pad}>
            <Empty icon="bar-chart-2" title="Nothing to show yet" body="Add products to your basket to see their combined nutrition.">
              <PrimaryButton label="Scan a product" onPress={() => router.push('/scan')} />
            </Empty>
          </View>
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
              {NUTRIENTS.map((x) => (
                <Chip key={x.key} label={x.label} selected={key === x.key} onPress={() => setKey(x.key)} />
              ))}
            </ScrollView>

            <View style={s.pad}>
              <View style={s.card}>
                <Text style={s.label}>Basket total, whole packs</Text>
                <Text style={s.big}>
                  {fmtAmount(total, meta.unit)}
                  {n.gaps[key] ? '+' : ''}
                </Text>
                <Text style={s.note}>
                  {n.counted} of {basket.length} products counted.
                  {n.gaps[key] ? ` ${n.gaps[key]} don’t list ${meta.label.toLowerCase()}, so the real total is higher.` : ''}
                </Text>
              </View>
            </View>

            <Section title="Where it comes from">
              {shares.length === 0 ? (
                <Text style={s.body}>No product lists {meta.label.toLowerCase()} with a pack size.</Text>
              ) : (
                <View style={s.card}>
                  {shares.map(({ item, value }) => (
                    <View key={item.id} style={s.share} accessible accessibilityLabel={`${item.name}: ${fmtAmount(value, meta.unit)}, ${Math.round((value / total) * 100)}%`}>
                      <View style={s.shareHead}>
                        <Text style={s.shareName} numberOfLines={1}>
                          {item.qty > 1 ? `${item.qty} × ` : ''}
                          {item.name}
                        </Text>
                        <Text style={s.shareValue}>{fmtAmount(value, meta.unit)}</Text>
                      </View>
                      <ProgressBar value={value / total} />
                    </View>
                  ))}
                </View>
              )}
              {n.excluded.length > 0 && (
                <Text style={s.note}>
                  Not counted: {n.excluded.map((e) => e.item.name).join(', ')} (no pack size or nutrition data).
                </Text>
              )}
            </Section>

            <Section title="Household averages">
              {avg ? (
                <View style={s.card}>
                  <View style={[s.tRow, { borderTopWidth: 0 }]}>
                    <Text style={[s.tLabel, s.tHead]}>Nutrient</Text>
                    <Text style={[s.tCell, s.tHead]}>Per person</Text>
                    <Text style={[s.tCell, s.tHead]}>Per person per day</Text>
                  </View>
                  {NUTRIENTS.map((x) => (
                    <View key={x.key} style={s.tRow}>
                      <Text style={s.tLabel}>{x.label}</Text>
                      <Text style={s.tCell}>{fmtAmount(avg.perPerson[x.key], x.unit)}</Text>
                      <Text style={s.tCell}>{fmtAmount(avg.perPersonPerDay[x.key], x.unit)}</Text>
                    </View>
                  ))}
                  <Text style={s.note}>
                    Illustrative only: {avg.people} {avg.people === 1 ? 'person' : 'people'} over {avg.days} {avg.days === 1 ? 'day' : 'days'}, assuming every
                    item is eaten and shared equally.
                    {household?.coverage === 'part' ? ' You said this shop covers only part of your food, so real intake includes other food too.' : ''} Children count as one
                    person each. This isn’t a measure of anyone’s diet or a recommendation.
                  </Text>
                </View>
              ) : (
                <View style={s.card}>
                  <Text style={s.body}>Add your household size and how many days this shop covers to see averages.</Text>
                  <View style={{ alignItems: 'flex-start' }}>
                    <TextButton label="Add household details" color={ink.brand} onPress={() => router.push('/profile')} />
                  </View>
                </View>
              )}
            </Section>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink.page },
  pad: { paddingHorizontal: 20, marginTop: 8 },
  chips: { gap: 8, paddingHorizontal: 20, paddingVertical: 8 },
  card: { backgroundColor: ink.paper, borderRadius: 24, padding: 16, ...shadow },
  label: { fontFamily: fonts.bodyMedium, fontSize: 14, color: ink.inkSoft },
  big: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40, color: ink.ink, marginTop: 4 },
  note: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: ink.inkSoft, marginTop: 8 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: ink.inkSoft },
  share: { marginBottom: 12, gap: 6 },
  shareHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  shareName: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 14, color: ink.ink },
  shareValue: { fontFamily: fonts.bodyBold, fontSize: 14, color: ink.ink },
  tRow: { flexDirection: 'row', alignItems: 'center', minHeight: 40, borderTopWidth: StyleSheet.hairlineWidth, borderColor: ink.rule, gap: 6 },
  tHead: { fontFamily: fonts.bodyBold, fontSize: 12, color: ink.inkSoft },
  tLabel: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: ink.ink },
  tCell: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 14, color: ink.ink, textAlign: 'right' },
});
