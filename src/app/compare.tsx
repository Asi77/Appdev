import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavSpace } from '@/components/BottomNav';
import { Empty, Header, PrimaryButton, Segmented } from '@/components/kit';
import { fmtMoney } from '@/lib/budget';
import { dietChecks, STATUS_LABEL } from '@/lib/diet';
import { basisAmount, fmtAmount, NUTRIENTS, scale, type Basis, type NutrientKey } from '@/lib/nutrition';
import { getProduct } from '@/lib/openFoodFacts';
import { BAND_LABEL, productScore } from '@/lib/score';
import { useStore } from '@/lib/store';
import { fonts, ink, shadow } from '@/lib/theme';
import type { Product } from '@/lib/types';

// Lower is better for these; higher is better for protein and fibre.
const LOWER_BETTER: NutrientKey[] = ['kcal', 'fat', 'satFat', 'sugars', 'salt'];
const HIGHER_BETTER: NutrientKey[] = ['protein', 'fibre'];

export default function Compare() {
  const { a, b } = useLocalSearchParams<{ a: string; b: string }>();
  const insets = useSafeAreaInsets();
  const navSpace = useNavSpace();
  const prefs = useStore((s) => s.prefs);
  const basket = useStore((s) => s.basket);
  const [products, setProducts] = useState<(Product | null)[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [basis, setBasis] = useState<'100' | 'pack'>('100');

  useEffect(() => {
    const codes = [a, b].filter(Boolean) as string[];
    Promise.all(codes.map((c) => getProduct(c)))
      .then(setProducts)
      .catch((e) => setError(String(e?.message ?? e)));
  }, [a, b]);

  const ready = products?.filter((p): p is Product => !!p) ?? [];
  const sameUnit = ready.length === 2 && ready[0].isDrink === ready[1].isDrink;
  const canPack = ready.every((p) => p.packageQuantity);

  const values = useMemo(
    () => ready.map((p) => scale(p.per100, basisAmount(basis as Basis, p) ?? 100)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [products, basis],
  );

  const best = (key: NutrientKey): number | null => {
    if (ready.length !== 2) return null;
    const [x, y] = values.map((v) => v[key]);
    if (x === undefined || y === undefined || x === y) return null;
    if (LOWER_BETTER.includes(key)) return x < y ? 0 : 1;
    if (HIGHER_BETTER.includes(key)) return x > y ? 0 : 1;
    return null;
  };

  return (
    <View style={s.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: navSpace + 32 }}>
        <Header title="Compare" back />
        {error ? (
          <View style={s.pad}>
            <Empty icon="wifi-off" title="Couldn’t load products" body={error}>
              <PrimaryButton label="Go back" onPress={() => router.back()} />
            </Empty>
          </View>
        ) : !products ? (
          <ActivityIndicator style={{ marginTop: 40 }} color={ink.ink} />
        ) : ready.length < 2 ? (
          <View style={s.pad}>
            <Empty icon="columns" title="Not enough to compare" body="One of these products isn’t in Open Food Facts." />
          </View>
        ) : (
          <View style={s.pad}>
            <View style={s.heads}>
              {ready.map((p) => {
                const score = productScore(p);
                const price = basket.find((i) => i.code === p.code)?.price;
                return (
                  <Pressable key={p.code} onPress={() => router.push({ pathname: '/product/[code]', params: { code: p.code } })} style={s.head} accessibilityRole="button">
                    <View style={s.image}>{p.imageUrl && <Image source={{ uri: p.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="contain" />}</View>
                    <Text style={s.name} numberOfLines={3}>
                      {p.name}
                    </Text>
                    <Text style={s.meta}>{p.quantityText ?? 'Pack size unknown'}</Text>
                    <Text style={s.score}>{score ? `${score.total}/100 · ${BAND_LABEL[score.band]}` : 'No score'}</Text>
                    <Text style={s.meta}>{price !== undefined ? `${fmtMoney(price)} (your price)` : 'No price entered'}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={{ marginTop: 16 }}>
              <Segmented
                value={basis}
                onChange={setBasis}
                options={[
                  { value: '100', label: `Per 100${ready[0].isDrink ? 'ml' : 'g'}` },
                  { value: 'pack', label: 'Per pack', disabled: !canPack },
                ]}
              />
            </View>
            {!sameUnit && <Text style={s.note}>One is a drink and one is a food, so per-100 values aren’t directly comparable.</Text>}

            <View style={s.table}>
              {NUTRIENTS.map((n) => {
                const win = best(n.key);
                return (
                  <View key={n.key} style={s.row}>
                    <Text style={s.label}>{n.label}</Text>
                    {values.map((v, i) => (
                      <Text key={i} style={[s.cell, win === i && s.win]}>
                        {v[n.key] === undefined ? '–' : fmtAmount(v[n.key]!, n.unit)}
                      </Text>
                    ))}
                  </View>
                );
              })}
            </View>
            <Text style={s.note}>Highlighted: less energy, fat, saturates, sugar or salt; more protein or fibre. “–” means not listed.</Text>

            {prefs.consentHealth && dietChecks(ready[0], prefs).length > 0 && (
              <View style={s.table}>
                {dietChecks(ready[0], prefs).map((c, idx) => {
                  const other = dietChecks(ready[1], prefs)[idx];
                  return (
                    <View key={c.id} style={s.row}>
                      <Text style={s.label}>{c.label}</Text>
                      <Text style={s.cell}>{STATUS_LABEL[c.status]}</Text>
                      <Text style={s.cell}>{STATUS_LABEL[other.status]}</Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink.page },
  pad: { paddingHorizontal: 20, marginTop: 8 },
  heads: { flexDirection: 'row', gap: 12 },
  head: { flex: 1, backgroundColor: ink.paper, borderRadius: 20, padding: 12, ...shadow },
  image: { height: 90, borderRadius: 14, backgroundColor: ink.page, overflow: 'hidden', marginBottom: 8 },
  name: { fontFamily: fonts.display, fontSize: 15, lineHeight: 20, color: ink.ink },
  meta: { fontFamily: fonts.body, fontSize: 12, color: ink.inkSoft, marginTop: 2 },
  score: { fontFamily: fonts.bodyBold, fontSize: 13, color: ink.ink, marginTop: 6 },
  table: { backgroundColor: ink.paper, borderRadius: 20, paddingHorizontal: 12, marginTop: 12, ...shadow },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: ink.rule, gap: 6 },
  label: { flex: 1.1, fontFamily: fonts.bodyMedium, fontSize: 14, color: ink.ink },
  cell: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: ink.ink, textAlign: 'right', paddingVertical: 4, paddingHorizontal: 6, borderRadius: 8, overflow: 'hidden' },
  win: { backgroundColor: ink.goodSoft, fontFamily: fonts.bodyBold },
  note: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: ink.inkSoft, marginTop: 8 },
});
