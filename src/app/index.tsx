import Feather from '@expo/vector-icons/Feather';
import { Redirect, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavSpace } from '@/components/BottomNav';
import { ProgressBar, RoundButton, Section, type IconName } from '@/components/kit';
import { budgetSummary, fmtMoney } from '@/lib/budget';
import { basketNutrition, fmtNum } from '@/lib/nutrition';
import { useStore } from '@/lib/store';
import { fonts, ink, shadow } from '@/lib/theme';

export default function Home() {
  const insets = useSafeAreaInsets();
  const navSpace = useNavSpace();
  const onboarded = useStore((s) => s.onboarded);
  const basket = useStore((s) => s.basket);
  const budget = useStore((s) => s.budget);
  const lists = useStore((s) => s.lists);
  const activeListId = useStore((s) => s.activeListId);
  const recents = useStore((s) => s.recents);
  const [query, setQuery] = useState('');

  const money = useMemo(() => budgetSummary(basket, budget), [basket, budget]);
  const nutrition = useMemo(() => basketNutrition(basket), [basket]);
  const list = lists.find((l) => l.id === activeListId) ?? lists[0];
  const left = list ? list.items.filter((i) => !i.done).length : 0;
  const packs = basket.reduce((t, i) => t + i.qty, 0);

  if (!onboarded) return <Redirect href="/welcome" />;

  const submit = () => {
    const q = query.trim();
    if (!q) return;
    setQuery('');
    const digits = q.replace(/\s/g, '');
    if (/^\d{8,14}$/.test(digits)) router.push({ pathname: '/product/[code]', params: { code: digits } });
    else router.push({ pathname: '/search', params: { q } });
  };

  return (
    <View style={s.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: navSpace + 32 }} keyboardShouldPersistTaps="handled">
        <View style={s.topBar}>
          <View style={s.brand}>
            <Feather name="maximize" size={14} color={ink.ink} />
            <Text style={s.brandText}>Scan Buddy</Text>
          </View>
          <RoundButton icon="clock" label="History and favourites" onPress={() => router.push('/history')} />
        </View>

        <Text style={s.greeting} accessibilityRole="header">
          Scan. Shop. Track.{'\n'}
          <Text style={{ color: ink.inkSoft }}>Choose better.</Text>
        </Text>

        <Pressable
          onPress={() => router.push('/scan')}
          accessibilityRole="button"
          accessibilityLabel="Scan food"
          accessibilityHint="Opens the barcode camera"
          style={({ pressed }) => [s.scan, pressed && { opacity: 0.9 }]}
        >
          <View style={{ flex: 1 }}>
            <Text style={s.scanTitle}>Scan food</Text>
            <Text style={s.scanBody}>Point the camera at a barcode</Text>
          </View>
          <View style={s.scanIcon}>
            <Feather name="maximize" size={30} color={ink.ink} />
          </View>
        </Pressable>

        <View style={s.searchWrap}>
          <View style={s.search}>
            <Feather name="search" size={18} color={ink.inkSoft} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              returnKeyType="search"
              onSubmitEditing={submit}
              placeholder="Search products or type a barcode"
              placeholderTextColor={ink.inkSoft}
              accessibilityLabel="Search products or type a barcode"
              style={s.searchInput}
            />
            <Pressable
              onPress={submit}
              disabled={!query.trim()}
              accessibilityRole="button"
              accessibilityLabel="Search"
              style={[s.searchGo, !!query.trim() && { backgroundColor: ink.brand }]}
            >
              <Feather name="arrow-right" size={18} color={query.trim() ? '#FFFFFF' : ink.inkSoft} />
            </Pressable>
          </View>
        </View>

        <View style={s.quick}>
          <Quick
            icon="shopping-bag"
            title="My basket"
            value={packs ? `${packs} ${packs === 1 ? 'item' : 'items'}` : 'Empty'}
            sub={money.pricedItems ? fmtMoney(money.spent) : 'Start scanning'}
            onPress={() => router.navigate('/basket')}
          />
          <Quick
            icon="check-square"
            title="Shopping list"
            value={list ? `${left} to get` : 'No list yet'}
            sub={list ? list.name : 'Plan your shop'}
            onPress={() => router.navigate('/list')}
          />
        </View>

        {basket.length > 0 && (
          <Section title="This shop">
            <View style={s.card}>
              {money.budget !== null ? (
                <>
                  <View style={s.rowBetween}>
                    <Text style={s.cardLabel}>Budget</Text>
                    <Text style={s.cardValue}>
                      {fmtMoney(money.spent)} <Text style={s.cardSub}>of {fmtMoney(money.budget)}</Text>
                    </Text>
                  </View>
                  <View style={{ marginTop: 8 }}>
                    <ProgressBar
                      value={money.used ?? 0}
                      color={money.level === 'over' ? ink.barAvoid : money.level === 'ok' ? ink.tintDeep : ink.barWatch}
                    />
                  </View>
                  <Text style={[s.cardSub, { marginTop: 6 }]}>
                    {money.level === 'over' ? `${fmtMoney(money.overBy)} over budget` : `${fmtMoney(money.remaining ?? 0)} left`}
                    {money.unpricedItems ? ` · ${money.unpricedItems} without a price` : ''}
                  </Text>
                </>
              ) : (
                <View style={s.rowBetween}>
                  <Text style={s.cardLabel}>Estimated cost</Text>
                  <Text style={s.cardValue}>{fmtMoney(money.spent)}</Text>
                </View>
              )}
              <View style={s.divider} />
              <View style={s.rowBetween}>
                <Text style={s.cardLabel}>Basket energy</Text>
                <Text style={s.cardValue}>{fmtNum(nutrition.totals.kcal)} kcal</Text>
              </View>
              <Text style={s.cardSub}>
                Whole packs, {nutrition.counted} of {basket.length} products counted
              </Text>
            </View>
          </Section>
        )}

        {recents.length > 0 && (
          <Section title="Recent scans">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 20 }} style={{ marginRight: -20 }}>
              {recents.slice(0, 10).map((r) => (
                <Pressable
                  key={r.code}
                  onPress={() => router.push({ pathname: '/product/[code]', params: { code: r.code } })}
                  accessibilityRole="button"
                  accessibilityLabel={r.name}
                  style={({ pressed }) => [s.recent, pressed && { opacity: 0.8 }]}
                >
                  <View style={s.recentImage}>
                    {r.imageUrl ? (
                      <Image source={{ uri: r.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="contain" />
                    ) : (
                      <Feather name="package" size={22} color={ink.inkSoft} />
                    )}
                  </View>
                  <Text style={s.recentName} numberOfLines={2}>
                    {r.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </Section>
        )}
      </ScrollView>
    </View>
  );
}

function Quick({ icon, title, value, sub, onPress }: { icon: IconName; title: string; value: string; sub: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${value}. ${sub}`}
      style={({ pressed }) => [s.quickCard, pressed && { opacity: 0.85 }]}
    >
      <View style={s.quickIcon}>
        <Feather name={icon} size={20} color={ink.ink} />
      </View>
      <Text style={s.quickTitle}>{title}</Text>
      <Text style={s.quickValue} numberOfLines={1}>
        {value}
      </Text>
      <Text style={s.quickSub} numberOfLines={1}>
        {sub}
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink.page },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: ink.tint, paddingHorizontal: 14, height: 36, borderRadius: 18 },
  brandText: { fontFamily: fonts.bodyBold, fontSize: 15, color: ink.ink },
  greeting: { fontFamily: fonts.heavy, fontSize: 36, lineHeight: 38, color: ink.ink, paddingHorizontal: 20, marginTop: 20, letterSpacing: -0.4 },

  scan: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginTop: 20,
    padding: 20,
    borderRadius: 28,
    backgroundColor: ink.ink,
    minHeight: 120,
  },
  scanTitle: { fontFamily: fonts.heavy, fontSize: 30, lineHeight: 34, color: '#A8E6BC' },
  scanBody: { fontFamily: fonts.body, fontSize: 15, color: '#D9E3DB', marginTop: 4 },
  scanIcon: { width: 68, height: 68, borderRadius: 34, backgroundColor: '#A8E6BC', alignItems: 'center', justifyContent: 'center' },

  searchWrap: { paddingHorizontal: 20, marginTop: 14 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 56, borderRadius: 28, paddingLeft: 18, paddingRight: 6, backgroundColor: ink.paper, ...shadow },
  searchInput: { flex: 1, minWidth: 0, height: 52, fontFamily: fonts.body, fontSize: 16, color: ink.ink },
  searchGo: { width: 44, height: 44, borderRadius: 22, backgroundColor: ink.tint, alignItems: 'center', justifyContent: 'center' },

  quick: { flexDirection: 'row', gap: 12, paddingHorizontal: 20, marginTop: 16 },
  quickCard: { flex: 1, backgroundColor: ink.paper, borderRadius: 24, padding: 16, ...shadow },
  quickIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: ink.tint, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  quickTitle: { fontFamily: fonts.bodyMedium, fontSize: 14, color: ink.inkSoft },
  quickValue: { fontFamily: fonts.display, fontSize: 20, lineHeight: 26, color: ink.ink, marginTop: 2 },
  quickSub: { fontFamily: fonts.body, fontSize: 13, color: ink.inkSoft, marginTop: 2 },

  card: { backgroundColor: ink.paper, borderRadius: 24, padding: 16, ...shadow },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  cardLabel: { fontFamily: fonts.bodyMedium, fontSize: 15, color: ink.inkSoft },
  cardValue: { fontFamily: fonts.display, fontSize: 20, color: ink.ink },
  cardSub: { fontFamily: fonts.body, fontSize: 13, color: ink.inkSoft },
  divider: { height: 1, backgroundColor: ink.rule, marginVertical: 14 },

  recent: { width: 112, backgroundColor: ink.paper, borderRadius: 20, padding: 10, ...shadow },
  recentImage: { height: 80, borderRadius: 14, backgroundColor: ink.page, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  recentName: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18, color: ink.ink, marginTop: 8 },
});
