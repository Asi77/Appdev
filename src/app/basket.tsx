import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavSpace } from '@/components/BottomNav';
import { Empty, Header, PrimaryButton, ProgressBar, Section, SecondaryButton, Stepper, TextButton } from '@/components/kit';
import { budgetAlert } from '@/lib/alerts';
import { budgetSummary, fmtMoney, parseMoney } from '@/lib/budget';
import { confirm } from '@/lib/confirm';
import { basketNutrition, fmtAmount, householdAverages, itemNutrition, NUTRIENTS } from '@/lib/nutrition';
import { useStore } from '@/lib/store';
import { fonts, ink, shadow } from '@/lib/theme';
import type { BasketItem } from '@/lib/types';

export default function Basket() {
  const insets = useSafeAreaInsets();
  const navSpace = useNavSpace();
  const basket = useStore((s) => s.basket);
  const budget = useStore((s) => s.budget);
  const household = useStore((s) => s.household);
  const alerts = useStore((s) => s.alerts);
  const { setBudget, clearBasket, finishTrip, addManual } = useStore.getState();
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [manual, setManual] = useState('');

  const money = useMemo(() => budgetSummary(basket, budget), [basket, budget]);
  const nutrition = useMemo(() => basketNutrition(basket), [basket]);
  const avg = householdAverages(nutrition.totals, household);
  const alertText = budgetAlert(money, alerts);
  const packs = basket.reduce((t, i) => t + i.qty, 0);

  return (
    <View style={s.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: navSpace + 32 }} keyboardShouldPersistTaps="handled">
        <Header
          title="Basket"
          right={
            basket.length > 0 ? (
              <Text style={s.count}>
                {packs} {packs === 1 ? 'item' : 'items'}
              </Text>
            ) : undefined
          }
        />

        <View style={s.pad}>
          <BudgetCard summary={money} onSet={setBudget} />
          {alertText && dismissed !== alertText && (
            <View style={[s.alert, money.level === 'over' && { backgroundColor: ink.avoidSoft }]} accessibilityRole="alert">
              <Feather name="info" size={18} color={ink.ink} />
              <Text style={s.alertText}>{alertText}</Text>
              <Pressable onPress={() => setDismissed(alertText)} accessibilityRole="button" accessibilityLabel="Dismiss" hitSlop={8} style={s.dismiss}>
                <Feather name="x" size={18} color={ink.inkSoft} />
              </Pressable>
            </View>
          )}
        </View>

        {basket.length === 0 ? (
          <View style={[s.pad, { marginTop: 16 }]}>
            <Empty icon="shopping-bag" title="Your basket is empty" body="Scan products as you shop. Totals for nutrition and cost update as you go.">
              <PrimaryButton label="Scan a product" icon="maximize" onPress={() => router.push('/scan')} />
            </Empty>
          </View>
        ) : (
          <>
            <Section
              title="Basket nutrition"
              action={<TextButton label="Details" onPress={() => router.push('/nutrition')} color={ink.brand} />}
            >
              <View style={s.card}>
                <View style={s.grid}>
                  {NUTRIENTS.map((n) => (
                    <View key={n.key} style={s.cell} accessible accessibilityLabel={`${n.label} ${fmtAmount(nutrition.totals[n.key], n.unit)}`}>
                      <Text style={s.cellLabel}>{n.label}</Text>
                      <Text style={s.cellValue}>
                        {fmtAmount(nutrition.totals[n.key], n.unit)}
                        {nutrition.gaps[n.key] > 0 ? '+' : ''}
                      </Text>
                    </View>
                  ))}
                </View>
                <Text style={s.note}>
                  Whole packs. {nutrition.counted} of {basket.length} products counted
                  {nutrition.excluded.length ? `; ${nutrition.excluded.length} left out with no pack size or nutrition data` : ''}.
                  {Object.values(nutrition.gaps).some((g) => g > 0) ? ' “+” means some products don’t list that nutrient.' : ''}
                </Text>
                {avg ? (
                  <View style={s.avg}>
                    <Text style={s.avgLabel}>Illustrative average per person per day</Text>
                    <Text style={s.avgValue}>
                      {fmtAmount(avg.perPersonPerDay.kcal, 'kcal')} · {fmtAmount(avg.perPersonPerDay.sugars, 'g')} sugars ·{' '}
                      {fmtAmount(avg.perPersonPerDay.salt, 'g')} salt
                    </Text>
                    <Text style={s.note}>
                      {avg.people} {avg.people === 1 ? 'person' : 'people'} over {avg.days} {avg.days === 1 ? 'day' : 'days'}, assuming
                      everything is eaten and shared equally. Not a measure of what anyone actually eats.
                    </Text>
                  </View>
                ) : (
                  <TextButton label="Add household size for averages" onPress={() => router.push('/profile')} color={ink.brand} />
                )}
              </View>
            </Section>

            <Section title="Items">
              {basket.map((item) => (
                <Row key={item.id} item={item} />
              ))}
              <View style={s.addRow}>
                <TextInput
                  value={manual}
                  onChangeText={setManual}
                  placeholder="Add an item without a barcode"
                  placeholderTextColor={ink.inkSoft}
                  accessibilityLabel="Item name"
                  returnKeyType="done"
                  onSubmitEditing={() => {
                    if (manual.trim()) addManual(manual);
                    setManual('');
                  }}
                  style={s.addInput}
                />
                <Pressable
                  onPress={() => {
                    if (manual.trim()) addManual(manual);
                    setManual('');
                  }}
                  disabled={!manual.trim()}
                  accessibilityRole="button"
                  accessibilityLabel="Add item"
                  style={[s.addBtn, !!manual.trim() && { backgroundColor: ink.brand }]}
                >
                  <Feather name="plus" size={20} color={manual.trim() ? '#FFFFFF' : ink.inkSoft} />
                </Pressable>
              </View>
            </Section>

            <View style={[s.pad, { gap: 10, marginTop: 24 }]}>
              <PrimaryButton
                label="Finish and save this shop"
                icon="check"
                onPress={() =>
                  confirm('Finish this shop?', 'The basket is saved to your history and emptied.', 'Finish', finishTrip)
                }
              />
              <SecondaryButton
                label="Clear basket"
                onPress={() => confirm('Clear your basket?', `This removes all ${basket.length} products.`, 'Clear', clearBasket)}
              />
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function BudgetCard({ summary, onSet }: { summary: ReturnType<typeof budgetSummary>; onSet: (b: number | null) => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(summary.budget ? String(summary.budget) : '');
  const parsed = parseMoney(text);
  const save = () => {
    onSet(parsed ?? null);
    setEditing(false);
  };

  if (editing)
    return (
      <View style={s.card}>
        <Text style={s.cardLabel}>Budget for this shop</Text>
        <View style={s.moneyRow}>
          <Text style={s.pound}>£</Text>
          <TextInput
            value={text}
            onChangeText={setText}
            keyboardType="decimal-pad"
            autoFocus
            placeholder="60.00"
            placeholderTextColor={ink.inkSoft}
            accessibilityLabel="Budget in pounds"
            onSubmitEditing={save}
            style={s.moneyInput}
          />
        </View>
        {text.length > 0 && parsed === undefined && <Text style={s.error}>Enter an amount like 60 or 45.50.</Text>}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
          <SecondaryButton label={summary.budget ? 'Remove' : 'Cancel'} onPress={() => (summary.budget ? (onSet(null), setEditing(false)) : setEditing(false))} style={{ flex: 1 }} />
          <PrimaryButton label="Save" onPress={save} disabled={text.length > 0 && parsed === undefined} style={{ flex: 1 }} />
        </View>
      </View>
    );

  const barColor = summary.level === 'over' ? ink.barAvoid : summary.level === 'ok' ? ink.tintDeep : ink.barWatch;
  return (
    <Pressable onPress={() => setEditing(true)} accessibilityRole="button" accessibilityLabel="Edit budget" style={s.card}>
      <View style={s.rowBetween}>
        <View>
          <Text style={s.cardLabel}>{summary.budget !== null ? 'Spent so far' : 'Estimated cost'}</Text>
          <Text style={s.big}>{fmtMoney(summary.spent)}</Text>
        </View>
        {summary.budget !== null ? (
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={s.cardLabel}>{summary.level === 'over' ? 'Over by' : 'Left'}</Text>
            <Text style={[s.big, summary.level === 'over' && { color: ink.avoid }]}>
              {fmtMoney(summary.level === 'over' ? summary.overBy : (summary.remaining ?? 0))}
            </Text>
          </View>
        ) : (
          <View style={s.setBudget}>
            <Feather name="plus" size={16} color={ink.ink} />
            <Text style={s.setBudgetText}>Set budget</Text>
          </View>
        )}
      </View>
      {summary.budget !== null && (
        <>
          <View style={{ marginTop: 12 }}>
            <ProgressBar value={summary.used ?? 0} color={barColor} height={10} />
          </View>
          <View style={[s.rowBetween, { marginTop: 6 }]}>
            <Text style={s.note}>{Math.round((summary.used ?? 0) * 100)}% of {fmtMoney(summary.budget)}</Text>
            <Text style={s.note}>Tap to edit</Text>
          </View>
        </>
      )}
      {summary.unpricedItems > 0 && (
        <Text style={[s.note, { marginTop: 6 }]}>
          {summary.unpricedItems} {summary.unpricedItems === 1 ? 'product has' : 'products have'} no price yet. Prices are what you enter, not live shop
          prices.
        </Text>
      )}
    </Pressable>
  );
}

function Row({ item }: { item: BasketItem }) {
  const { setQty, setPrice } = useStore.getState();
  const [priceText, setPriceText] = useState(item.price !== undefined ? item.price.toFixed(2) : '');
  const n = itemNutrition(item);
  const commitPrice = () => {
    const p = parseMoney(priceText);
    setPrice(item.id, p);
    setPriceText(p !== undefined ? p.toFixed(2) : '');
  };

  return (
    <View style={s.item}>
      <Pressable
        onPress={() => item.code && router.push({ pathname: '/product/[code]', params: { code: item.code } })}
        disabled={!item.code}
        accessibilityRole={item.code ? 'button' : undefined}
        style={s.itemTop}
      >
        <View style={s.itemImage}>
          {item.imageUrl ? (
            <Image source={{ uri: item.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="contain" />
          ) : (
            <Feather name={item.code ? 'package' : 'edit-3'} size={20} color={ink.inkSoft} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.itemName} numberOfLines={2}>
            {item.name}
          </Text>
          <Text style={s.itemMeta} numberOfLines={1}>
            {[item.quantityText ?? (item.packageQuantity ? `${item.packageQuantity}${item.isDrink ? 'ml' : 'g'}` : null), n?.kcal !== undefined ? `${fmtAmount(n.kcal, 'kcal')} in total` : item.code ? 'Pack size unknown' : 'No nutrition data']
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
      </Pressable>
      <View style={s.itemBottom}>
        <Stepper value={item.qty} onChange={(q) => setQty(item.id, q)} label={item.name} />
        <View style={s.priceBox}>
          <Text style={s.pound}>£</Text>
          <TextInput
            value={priceText}
            onChangeText={setPriceText}
            onBlur={commitPrice}
            onSubmitEditing={commitPrice}
            keyboardType="decimal-pad"
            placeholder="Price"
            placeholderTextColor={ink.inkSoft}
            accessibilityLabel={`Price for one ${item.name}`}
            style={s.priceInput}
          />
          <Text style={s.each}>each</Text>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink.page },
  pad: { paddingHorizontal: 20 },
  count: { fontFamily: fonts.bodyMedium, fontSize: 15, color: ink.inkSoft },
  card: { backgroundColor: ink.paper, borderRadius: 24, padding: 16, marginTop: 8, ...shadow },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardLabel: { fontFamily: fonts.bodyMedium, fontSize: 14, color: ink.inkSoft },
  big: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, color: ink.ink },
  note: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: ink.inkSoft, marginTop: 8 },
  error: { fontFamily: fonts.bodyMedium, fontSize: 13, color: ink.avoid, marginTop: 4 },
  setBudget: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: ink.tint, paddingHorizontal: 14, height: 40, borderRadius: 20 },
  setBudgetText: { fontFamily: fonts.bodyBold, fontSize: 14, color: ink.ink },
  moneyRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, borderWidth: 1, borderColor: ink.ink, borderRadius: 16, paddingHorizontal: 14 },
  moneyInput: { flex: 1, minWidth: 0, height: 52, fontFamily: fonts.display, fontSize: 24, color: ink.ink },
  pound: { fontFamily: fonts.bodyBold, fontSize: 16, color: ink.ink },

  alert: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: ink.watchSoft, borderRadius: 18, paddingLeft: 14, marginTop: 10 },
  alertText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, color: ink.ink, paddingVertical: 12 },
  dismiss: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  cell: { width: '50%' },
  cellLabel: { fontFamily: fonts.body, fontSize: 13, color: ink.inkSoft },
  cellValue: { fontFamily: fonts.display, fontSize: 18, color: ink.ink, marginTop: 2 },
  avg: { marginTop: 12, padding: 12, borderRadius: 16, backgroundColor: ink.page },
  avgLabel: { fontFamily: fonts.bodyMedium, fontSize: 13, color: ink.inkSoft },
  avgValue: { fontFamily: fonts.bodyBold, fontSize: 15, color: ink.ink, marginTop: 2 },

  item: { backgroundColor: ink.paper, borderRadius: 24, padding: 12, marginBottom: 10, ...shadow },
  itemTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  itemImage: { width: 56, height: 56, borderRadius: 16, backgroundColor: ink.page, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  itemName: { fontFamily: fonts.display, fontSize: 16, lineHeight: 21, color: ink.ink },
  itemMeta: { fontFamily: fonts.body, fontSize: 13, color: ink.inkSoft, marginTop: 2 },
  itemBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, gap: 10 },
  priceBox: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: ink.ink, borderRadius: 14, paddingHorizontal: 12, height: 44 },
  priceInput: { width: 64, height: 40, fontFamily: fonts.bodyBold, fontSize: 16, color: ink.ink },
  each: { fontFamily: fonts.body, fontSize: 13, color: ink.inkSoft },

  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: ink.paper, borderRadius: 24, paddingLeft: 16, paddingRight: 6, height: 56 },
  addInput: { flex: 1, minWidth: 0, height: 52, fontFamily: fonts.body, fontSize: 16, color: ink.ink },
  addBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: ink.tint, alignItems: 'center', justifyContent: 'center' },
});
