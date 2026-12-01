import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavSpace } from '@/components/BottomNav';
import { Empty, Header, RoundButton, Segmented, TextButton } from '@/components/kit';
import { budgetSummary, fmtMoney } from '@/lib/budget';
import { confirm } from '@/lib/confirm';
import { basketNutrition, fmtNum } from '@/lib/nutrition';
import { useStore } from '@/lib/store';
import { fonts, ink, shadow } from '@/lib/theme';
import type { ProductRef, Trip } from '@/lib/types';

type Tab = 'recent' | 'favourites' | 'trips';

export default function History() {
  const insets = useSafeAreaInsets();
  const navSpace = useNavSpace();
  const recents = useStore((s) => s.recents);
  const favourites = useStore((s) => s.favourites);
  const trips = useStore((s) => s.trips);
  const [tab, setTab] = useState<Tab>('recent');

  return (
    <View style={s.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: navSpace + 32 }}>
        <Header title="History" back />
        <View style={s.pad}>
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: 'recent', label: 'Recent' },
              { value: 'favourites', label: 'Favourites' },
              { value: 'trips', label: 'Past shops' },
            ]}
          />
        </View>

        <View style={[s.pad, { marginTop: 16, gap: 10 }]}>
          {tab === 'recent' &&
            (recents.length ? recents.map((r) => <ProductRow key={r.code} p={r} />) : <Empty icon="clock" title="No scans yet" body="Products you look at appear here." />)}
          {tab === 'favourites' &&
            (favourites.length ? (
              favourites.map((r) => <ProductRow key={r.code} p={r} />)
            ) : (
              <Empty icon="heart" title="No favourites" body="Tap the heart on a product to save it here and add it to lists quickly." />
            ))}
          {tab === 'trips' && (trips.length ? <Trips trips={trips} /> : <Empty icon="shopping-bag" title="No past shops" body="When you finish a shop in your basket, it’s saved here." />)}
        </View>

        {(recents.length > 0 || trips.length > 0) && (
          <View style={[s.pad, { alignItems: 'flex-start', marginTop: 16 }]}>
            <TextButton
              label="Clear recent scans and past shops"
              color={ink.avoid}
              onPress={() => confirm('Clear history?', 'Recent scans and past shops are deleted. Favourites stay.', 'Clear', () => useStore.getState().clearHistory())}
            />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function ProductRow({ p }: { p: ProductRef }) {
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/product/[code]', params: { code: p.code } })}
      accessibilityRole="button"
      accessibilityLabel={p.name}
      style={({ pressed }) => [s.row, pressed && { opacity: 0.8 }]}
    >
      <View style={s.image}>
        {p.imageUrl ? <Image source={{ uri: p.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="contain" /> : <Feather name="package" size={20} color={ink.inkSoft} />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.name} numberOfLines={2}>
          {p.name}
        </Text>
        <Text style={s.meta}>{[p.brand, new Date(p.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })].filter(Boolean).join(' · ')}</Text>
      </View>
      <Feather name="chevron-right" size={20} color={ink.inkSoft} />
    </Pressable>
  );
}

function Trips({ trips }: { trips: Trip[] }) {
  const basketCount = useStore((s) => s.basket.length);
  const st = useStore.getState();
  const max = Math.max(...trips.map((t) => basketNutrition(t.items).totals.kcal), 1);
  return (
    <>
      {trips.map((t) => {
        const money = budgetSummary(t.items, t.budget);
        const kcal = basketNutrition(t.items).totals.kcal;
        const packs = t.items.reduce((n, i) => n + i.qty, 0);
        return (
          <View key={t.id} style={s.trip}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{new Date(t.date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</Text>
                <Text style={s.meta}>
                  {packs} items · {money.pricedItems ? fmtMoney(money.spent) : 'no prices'}
                  {t.budget ? ` of ${fmtMoney(t.budget)}` : ''} · {fmtNum(kcal)} kcal
                </Text>
              </View>
              <RoundButton
                icon="trash-2"
                label="Delete this shop"
                color={ink.avoid}
                onPress={() => confirm('Delete this shop?', 'It will be removed from your history.', 'Delete', () => st.deleteTrip(t.id))}
                style={{ backgroundColor: 'transparent', shadowOpacity: 0, elevation: 0 }}
              />
            </View>
            {/* A simple trend: each shop's basket energy against the largest. */}
            <View style={s.trend}>
              <View style={[s.trendFill, { width: `${(kcal / max) * 100}%` }]} />
            </View>
            <TextButton
              label="Reopen as current basket"
              color={ink.brand}
              onPress={() => {
                const go = () => {
                  st.reopenTrip(t.id);
                  router.navigate('/basket');
                };
                basketCount ? confirm('Replace your basket?', `Your current basket has ${basketCount} products. Reopening replaces it.`, 'Replace', go) : go();
              }}
            />
          </View>
        );
      })}
    </>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink.page },
  pad: { paddingHorizontal: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: ink.paper, borderRadius: 20, padding: 10, ...shadow },
  image: { width: 52, height: 52, borderRadius: 14, backgroundColor: ink.page, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.display, fontSize: 16, lineHeight: 21, color: ink.ink },
  meta: { fontFamily: fonts.body, fontSize: 13, color: ink.inkSoft, marginTop: 2 },
  trip: { backgroundColor: ink.paper, borderRadius: 20, padding: 14, ...shadow },
  trend: { height: 6, borderRadius: 3, backgroundColor: ink.lightNone, marginTop: 10, overflow: 'hidden' },
  trendFill: { height: 6, borderRadius: 3, backgroundColor: ink.tintDeep },
});
