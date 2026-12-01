import Feather from '@expo/vector-icons/Feather';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavSpace } from '@/components/BottomNav';
import { BackButton, PrimaryButton, RoundButton, Section, SecondaryButton, Segmented, TextButton } from '@/components/kit';
import {
  classifyIngredients,
  rankSwaps,
  swapReason,
  trafficLights,
  verdict,
  type ClassifiedIngredient,
  type Light,
  type VerdictLevel,
} from '@/lib/analysis';
import { chompEnabled } from '@/lib/chomp';
import { getProduct, searchCategory, searchProducts } from '@/lib/openFoodFacts';
import { BAND_LABEL, productScore, RISK_LABEL, type Band, type ProductScore, type Risk } from '@/lib/score';
import { productAlerts } from '@/lib/alerts';
import { guessCategory, matchesListItem, sameProduct } from '@/lib/categories';
import { dietChecks, STATUS_LABEL, type Suitability } from '@/lib/diet';
import { basisAmount, fmtAmount, isComplete, missingData, NUTRIENTS, scale, type Basis, type Missing } from '@/lib/nutrition';
import { snapshot, useStore } from '@/lib/store';
import { ALLERGENS } from '@/lib/types';
import { fonts, ink, lift, shadow } from '@/lib/theme';
import type { Product } from '@/lib/types';

type Load<T> = { state: 'loading' } | { state: 'error'; message: string } | { state: 'done'; value: T };

// Verdict styling: a soft tint behind ink text, with a strong colour for the dot and the fit bar.
const LEVEL: Record<VerdictLevel, { soft: string; strong: string; icon: keyof typeof Feather.glyphMap }> = {
  good: { soft: ink.goodSoft, strong: ink.barGood, icon: 'check-circle' },
  ok: { soft: ink.okSoft, strong: ink.barOk, icon: 'info' },
  caution: { soft: ink.watchSoft, strong: ink.barWatch, icon: 'alert-circle' },
  avoid: { soft: ink.avoidSoft, strong: ink.barAvoid, icon: 'x-octagon' },
};
// Left to right on the fit bar, worst to best.
const SCALE: VerdictLevel[] = ['avoid', 'caution', 'ok', 'good'];

export default function ProductScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [result, setResult] = useState<Load<Product | null>>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setResult({ state: 'loading' });
    getProduct(code)
      .then((value) => live && setResult({ state: 'done', value }))
      .catch((e) => live && setResult({ state: 'error', message: String(e?.message ?? e) }));
    return () => {
      live = false;
    };
  }, [code, attempt]);

  if (result.state === 'loading')
    return (
      <Message>
        <ActivityIndicator color={ink.ink} size="large" />
        <Text style={s.messageBody}>Looking up barcode {code}</Text>
      </Message>
    );

  if (result.state === 'error')
    return (
      <Message title="Open Food Facts isn’t responding" body={`${result.message}. Check your connection, then try again.`}>
        <PrimaryButton label="Try again" onPress={() => setAttempt((n) => n + 1)} />
      </Message>
    );

  if (!result.value)
    return (
      <Message
        title="This product isn’t listed yet"
        body={`Barcode ${code} isn’t in Open Food Facts${chompEnabled() ? ' or Chomp' : ''}. You can add it there, and photographing the label is coming in version 2.`}
      >
        <PrimaryButton label="Scan another product" onPress={() => router.replace('/scan')} />
        <TextButton
          label="Add it to Open Food Facts"
          onPress={() => Linking.openURL(`https://world.openfoodfacts.org/cgi/product.pl?code=${code}`)}
        />
      </Message>
    );

  return <Result product={result.value} />;
}

// ---------------------------------------------------------------------------

function Result({ product }: { product: Product }) {
  const fromOff = !product.sources || product.sources.includes('off');
  const fromChomp = !!product.sources?.includes('chomp');
  const insets = useSafeAreaInsets();
  const navSpace = useNavSpace();
  const prefs = useStore((s) => s.prefs);
  const profile = useStore((s) => s.profile);
  const alertSettings = useStore((s) => s.alerts);
  const inBasket = useStore((s) => s.basket.find((i) => i.code === product.code)?.qty ?? 0);
  const favourite = useStore((s) => s.favourites.some((f) => f.code === product.code));
  const st = useStore.getState();

  const user = useMemo(
    () => ({
      allergens: prefs.consentHealth ? prefs.allergens : [],
      halal: prefs.diet.halal && prefs.consentHalal,
      goal: profile?.goal,
    }),
    [prefs, profile],
  );
  const v = useMemo(() => verdict(product, user), [product, user]);
  const ingredients = useMemo(() => classifyIngredients(product), [product]);
  const score = useMemo(() => productScore(product), [product]);
  const alerts = useMemo(() => productAlerts(product, prefs, alertSettings, profile), [product, prefs, alertSettings, profile]);
  const [hidden, setHidden] = useState<string[]>([]);
  const [listNote, setListNote] = useState<string | null>(null);
  const unit = product.isDrink ? 'ml' : 'g';
  const barHeight = navSpace + 64;

  useEffect(() => {
    st.noteScan(product);
    // Only on first view of this product.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.code]);

  const add = () => {
    st.addProduct(snapshot(product));
    AccessibilityInfo.announceForAccessibility?.('Added to basket');
  };

  const addToList = () => {
    let listId = st.activeListId ?? st.lists[0]?.id;
    if (!listId) listId = st.createList('Shopping list');
    st.addListItem(listId, { name: product.name, category: guessCategory(product.name), product: snapshot(product) });
    setListNote(`Added to “${useStore.getState().lists.find((l) => l.id === listId)?.name}”`);
  };

  return (
    <View style={s.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ paddingBottom: barHeight + 24 }}>
        <View style={[s.hero, { paddingTop: insets.top + 8, backgroundColor: LEVEL[v.level].soft }]}>
          <View style={s.heroBar}>
            <BackButton frost />
            <Text style={s.heroTitle}>Product details</Text>
            <RoundButton
              icon="heart"
              label={favourite ? 'Remove from favourites' : 'Save to favourites'}
              frost
              color={favourite ? ink.avoid : ink.ink}
              onPress={() => st.toggleFavourite({ code: product.code, name: product.name, brand: product.brand, imageUrl: product.imageUrl, at: Date.now() })}
            />
          </View>
          <View style={s.heroImage}>
            {product.imageUrl ? (
              <Image source={{ uri: product.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="contain" accessibilityIgnoresInvertColors />
            ) : (
              <Feather name="package" size={56} color={ink.inkSoft} />
            )}
          </View>
        </View>

        <View style={s.sheet}>
          <View style={s.pad}>
            <Text style={s.name} accessibilityRole="header">
              {product.name}
            </Text>
            {product.brand && <Text style={s.brand}>{product.brand}</Text>}
            <View style={s.pills}>
              {product.quantityText || product.packageQuantity ? (
                <View style={s.pill}>
                  <Feather name="package" size={14} color={ink.ink} />
                  <Text style={s.pillText}>{product.quantityText ?? `${product.packageQuantity}${unit}`}</Text>
                </View>
              ) : null}
              {product.per100.kcal !== undefined && (
                <View style={s.pill}>
                  <Feather name="zap" size={14} color={ink.ink} />
                  <Text style={s.pillText}>
                    {Math.round(product.per100.kcal)} kcal per 100{unit}
                  </Text>
                </View>
              )}
            </View>

            {alerts
              .filter((a) => !hidden.includes(a.id))
              .map((a) => (
                <View key={a.id} style={[s.notice, a.kind === 'allergen' && s.noticeStrong]} accessibilityRole="alert">
                  <Feather name={a.kind === 'allergen' ? 'alert-octagon' : 'info'} size={20} color={ink.ink} />
                  <Text style={s.noticeText}>
                    {a.text}
                    {a.kind === 'allergen' ? ' Always check the pack.' : ''}
                  </Text>
                  {a.kind === 'info' && (
                    <Pressable onPress={() => setHidden([...hidden, a.id])} accessibilityRole="button" accessibilityLabel="Dismiss" hitSlop={8}>
                      <Feather name="x" size={18} color={ink.inkSoft} />
                    </Pressable>
                  )}
                </View>
              ))}

            <ListMatch product={product} />
            <Incomplete product={product} />

            {/* An incomplete listing already explains itself; an empty score card would only repeat it. */}
            {isComplete(product) && (
              <>
                <ScoreCard score={score} />
                <FitCard level={v.level} headline={v.headline} reason={v.reason} detail={v.detail} />
              </>
            )}
          </View>

          <NutritionTable product={product} />
          <AllergenSection product={product} />
          <DietSection product={product} />

          <Section title="Ingredients">
            {product.ingredientsLang && (
              <Text style={[s.footnote, { marginTop: 0, marginBottom: 8 }]}>
                Only listed in {LANGS[product.ingredientsLang] ?? 'another language'} on Open Food Facts, so the checks may miss some ingredients.
              </Text>
            )}
            <Ingredients list={ingredients} />
          </Section>

          {product.labels.length > 0 && (
            <Section title="Labels and certifications">
              <View style={s.labels}>
                {product.labels.slice(0, 12).map((l) => (
                  <Text key={l} style={s.labelChip}>
                    {prettyTag(l)}
                  </Text>
                ))}
              </View>
              <Text style={s.footnote}>As listed in Open Food Facts. Check the pack for current certification.</Text>
            </Section>
          )}

          <Swaps product={product} />

          <View style={s.attribution}>
            {fromOff && (
              <Text style={s.footnote}>Source: Open Food Facts, under the Open Database Licence. Data is added by volunteers and may be incomplete.</Text>
            )}
            {fromChomp && (
              <Text style={s.footnote}>
                {fromOff ? 'Missing details filled in by Chomp. ' : 'Source: Chomp. '}Product photos are shared under CC BY-SA.
              </Text>
            )}
            <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
              {fromOff && (
                <TextButton label="View on Open Food Facts" color={ink.brand} onPress={() => Linking.openURL(`https://world.openfoodfacts.org/product/${product.code}`)} />
              )}
              {fromChomp && <TextButton label="Powered by Chomp" color={ink.brand} onPress={() => Linking.openURL('https://chompthis.com/api/')} />}
              {fromOff && (
                <TextButton label="Report wrong information" color={ink.brand} onPress={() => Linking.openURL(`https://world.openfoodfacts.org/cgi/product.pl?type=edit&code=${product.code}`)} />
              )}
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={[s.bar, { bottom: navSpace + 10 }]} pointerEvents="box-none">
        {listNote && <Text style={s.toast}>{listNote}</Text>}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <SecondaryButton label="List" icon="check-square" onPress={addToList} style={lift} />
          <PrimaryButton
            label={inBasket ? `Add another (${inBasket} in basket)` : 'Add to basket'}
            icon="plus"
            onPress={add}
            style={[{ flex: 1 }, lift]}
          />
        </View>
      </View>
    </View>
  );
}

const LANGS: Record<string, string> = {
  de: 'German',
  fr: 'French',
  es: 'Spanish',
  it: 'Italian',
  nl: 'Dutch',
  pl: 'Polish',
  pt: 'Portuguese',
  sv: 'Swedish',
  da: 'Danish',
};

const MISSING_WORD: Record<Missing, string> = {
  nutrition: 'nutrition values',
  ingredients: 'ingredients',
  score: 'a Nutri-Score',
  'pack size': 'a pack size',
};

/**
 * Open Food Facts sometimes has a barcode with only a name. Say exactly what's missing,
 * offer fuller listings of the same product, and a way to add the data. Never guess.
 */
function Incomplete({ product }: { product: Product }) {
  const missing = missingData(product).filter((m) => m !== 'pack size' || isComplete(product));
  const thin = !isComplete(product);
  const [others, setOthers] = useState<Product[] | 'loading' | 'error'>('loading');

  useEffect(() => {
    if (!thin) return;
    let live = true;
    searchProducts([product.brand, product.name].filter(Boolean).join(' '))
      .then((list) =>
        live &&
        setOthers(list.filter((p) => p.code !== product.code && isComplete(p) && sameProduct(product.name, product.brand, p.name, p.brand)).slice(0, 3)),
      )
      .catch(() => live && setOthers('error'));
    return () => {
      live = false;
    };
  }, [product, thin]);

  if (!missing.length) return null;
  const list = missing.map((m) => MISSING_WORD[m]);
  const phrase = list.length > 1 ? `${list.slice(0, -1).join(', ')} or ${list[list.length - 1]}` : list[0];

  if (!thin)
    return <Text style={[s.footnote, { marginTop: 12 }]}>This listing has no {phrase}, so some figures can’t be shown.</Text>;

  return (
    <View style={s.incomplete} accessibilityRole="alert">
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Feather name="file-minus" size={20} color={ink.ink} />
        <View style={{ flex: 1 }}>
          <Text style={s.incTitle}>This listing is incomplete</Text>
          <Text style={s.incBody}>
            Open Food Facts has this barcode but no {phrase} for it yet. Scan Buddy never guesses, so there’s no score. Check the pack.
          </Text>
        </View>
      </View>

      {Array.isArray(others) && others.length > 0 && (
        <>
          <Text style={s.incSub}>Fuller listings of the same product</Text>
          {others.map((o) => {
            const sc = productScore(o);
            return (
              <Pressable
                key={o.code}
                onPress={() => router.push({ pathname: '/product/[code]', params: { code: o.code } })}
                accessibilityRole="button"
                accessibilityLabel={`${o.name}, ${o.quantityText ?? ''}`}
                style={({ pressed }) => [s.incRow, pressed && { opacity: 0.8 }]}
              >
                <View style={s.incImage}>
                  {o.imageUrl ? <Image source={{ uri: o.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="contain" /> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.incName} numberOfLines={2}>
                    {o.name}
                  </Text>
                  <Text style={s.incMeta}>
                    {[o.quantityText, sc ? `${sc.total}/100 ${BAND_LABEL[sc.band]}` : null].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <Feather name="chevron-right" size={18} color={ink.inkSoft} />
              </Pressable>
            );
          })}
          <Text style={s.incMeta}>Different barcodes can mean a different size, country or recipe. Compare with your can.</Text>
        </>
      )}
      {others === 'loading' && <Text style={s.incMeta}>Looking for fuller listings…</Text>}

      <Pressable
        onPress={() => Linking.openURL(`https://world.openfoodfacts.org/cgi/product.pl?type=edit&code=${product.code}`)}
        accessibilityRole="link"
        style={s.incBtn}
      >
        <Feather name="camera" size={16} color="#FFFFFF" />
        <Text style={s.incBtnText}>Add the missing details</Text>
      </Pressable>
      <Text style={s.incMeta}>Photos of the ingredients and nutrition label on Open Food Facts fix it for everyone.</Text>
    </View>
  );
}

const prettyTag = (t: string) => {
  const w = t.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ');
  return w.charAt(0).toUpperCase() + w.slice(1);
};

/** When the scanned product looks like something on the active list, offer to tick it off. */
function ListMatch({ product }: { product: Product }) {
  const lists = useStore((s) => s.lists);
  const activeId = useStore((s) => s.activeListId);
  const [done, setDone] = useState(false);
  const list = lists.find((l) => l.id === activeId) ?? lists[0];
  const item = list?.items.find((i) => !i.done && (i.product?.code === product.code || matchesListItem(product.name, i.name)));
  if (done) return <Text style={[s.footnote, { marginTop: 12 }]}>Ticked off your list and added to your basket.</Text>;
  if (!list || !item) return null;
  return (
    <View style={s.match}>
      <Feather name="check-square" size={20} color={ink.ink} />
      <View style={{ flex: 1 }}>
        <Text style={s.matchText}>
          Is this “{item.name}” on {list.name}?
        </Text>
        <Pressable
          onPress={() => {
            const st = useStore.getState();
            st.addProduct(snapshot(product), item.qty, item.price);
            st.updateListItem(list.id, item.id, { done: true, inBasket: true, product: snapshot(product) });
            setDone(true);
          }}
          accessibilityRole="button"
          style={s.matchBtn}
        >
          <Text style={s.matchBtnText}>Tick off and add to basket</Text>
        </Pressable>
      </View>
    </View>
  );
}

function NutritionTable({ product }: { product: Product }) {
  const [basis, setBasis] = useState<Basis>('100');
  const unit = product.isDrink ? 'ml' : 'g';
  const amount = basisAmount(basis, product) ?? 100;
  const values = scale(product.per100, amount);
  const lights = Object.fromEntries(trafficLights(product).map((l) => [l.key, l.light]));
  const missingAll = NUTRIENTS.every((n) => product.per100[n.key] === undefined);
  return (
    <Section title="Nutrition">
      <Segmented
        value={basis}
        onChange={setBasis}
        options={[
          { value: '100', label: `Per 100${unit}` },
          { value: 'serving', label: product.servingGrams ? `Serving ${num(product.servingGrams)}${unit}` : 'Serving', disabled: !product.servingGrams },
          { value: 'pack', label: product.packageQuantity ? `Pack ${num(product.packageQuantity)}${unit}` : 'Pack', disabled: !product.packageQuantity },
        ]}
      />
      {missingAll ? (
        <Text style={[s.body, { marginTop: 12 }]}>No nutrition information is available for this product. Check the pack.</Text>
      ) : (
        <View style={s.table}>
          {NUTRIENTS.map((n) => {
            const v = values[n.key];
            const light = lights[n.key] as Light | undefined;
            return (
              <View key={n.key} style={s.tRow} accessible accessibilityLabel={`${n.label}: ${v === undefined ? 'unavailable' : fmtAmount(v, n.unit)}${light ? `, ${LIGHT[light].word.toLowerCase()}` : ''}`}>
                <Text style={[s.tLabel, (n.key === 'satFat' || n.key === 'sugars') && { paddingLeft: 12 }]}>{n.key === 'satFat' ? 'of which saturates' : n.key === 'sugars' ? 'of which sugars' : n.label}</Text>
                {light && (
                  <View style={s.tileWord}>
                    <View style={[s.dot, { backgroundColor: LIGHT[light].color }]} />
                    <Text style={s.tileWordText}>{LIGHT[light].word}</Text>
                  </View>
                )}
                <Text style={[s.tValue, v === undefined && { color: ink.inkSoft, fontFamily: fonts.body }]}>
                  {v === undefined ? 'Unavailable' : fmtAmount(v, n.unit)}
                </Text>
              </View>
            );
          })}
        </View>
      )}
      <Text style={s.footnote}>Low, medium and high use UK front-of-pack limits per 100{unit}.</Text>
    </Section>
  );
}

function AllergenSection({ product }: { product: Product }) {
  const name = (t: string) => ALLERGENS.find((a) => (a.tags as readonly string[]).includes(t))?.label ?? prettyTag(t);
  const none = product.allergens.length === 0 && product.traces.length === 0;
  return (
    <Section title="Allergens">
      {product.allergens.length > 0 && (
        <Text style={s.body}>
          <Text style={s.bodyStrong}>Contains: </Text>
          {product.allergens.map(name).join(', ')}
        </Text>
      )}
      {product.traces.length > 0 && (
        <Text style={[s.body, { marginTop: 4 }]}>
          <Text style={s.bodyStrong}>May contain: </Text>
          {product.traces.map(name).join(', ')}
        </Text>
      )}
      {none && <Text style={s.body}>No allergens are listed. That doesn’t mean the product is free from them.</Text>}
      <Text style={s.footnote}>
        From the label data in Open Food Facts. The product score says nothing about allergy safety. Always read the pack.
      </Text>
    </Section>
  );
}

const SUIT: Record<Suitability, { icon: keyof typeof Feather.glyphMap; color: string; soft: string }> = {
  suitable: { icon: 'check-circle', color: ink.fits, soft: ink.goodSoft },
  unsuitable: { icon: 'alert-triangle', color: ink.avoid, soft: ink.avoidSoft },
  unknown: { icon: 'help-circle', color: ink.inkSoft, soft: ink.page },
};

function DietSection({ product }: { product: Product }) {
  const prefs = useStore((s) => s.prefs);
  const checks = useMemo(() => (prefs.consentHealth ? dietChecks(product, prefs) : []), [product, prefs]);
  return (
    <Section title="Dietary suitability">
      {checks.length === 0 ? (
        <Pressable onPress={() => router.push('/profile')} accessibilityRole="button" style={s.dietEmpty}>
          <Text style={s.body}>Set dietary preferences such as vegan, gluten-free or halal to check products here.</Text>
          <Feather name="chevron-right" size={20} color={ink.inkSoft} />
        </Pressable>
      ) : (
        checks.map((c) => (
          <View key={c.id} style={[s.diet, { backgroundColor: SUIT[c.status].soft }]} accessible accessibilityLabel={`${c.label}: ${STATUS_LABEL[c.status]}. ${c.reason}`}>
            <Feather name={SUIT[c.status].icon} size={20} color={SUIT[c.status].color} />
            <View style={{ flex: 1 }}>
              <Text style={s.dietTitle}>
                {c.label} <Text style={s.partSub}>· {STATUS_LABEL[c.status]}</Text>
              </Text>
              <Text style={s.dietReason}>{c.reason}</Text>
            </View>
          </View>
        ))
      )}
      {checks.length > 0 && <Text style={s.footnote}>Based on available ingredient and label data. Not a guarantee or certification.</Text>}
    </Section>
  );
}

// ---------------------------------------------------------------------------
// Product score: the same for everyone. Nutrition 60, additives 30, organic 10.

const BAND_COLOR: Record<Band, string> = {
  excellent: ink.barGood,
  good: '#9BCB5A',
  poor: ink.barWatch,
  bad: ink.barAvoid,
};
const RISK_COLOR: Record<Risk, string> = { limited: '#F2C94C', moderate: ink.barWatch, high: ink.barAvoid };

function ScoreCard({ score }: { score: ProductScore | null }) {
  const [open, setOpen] = useState(false);
  if (!score)
    return (
      <View style={[s.score, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
        <View style={[s.ring, { borderColor: ink.lightNone }]}>
          <Text style={s.ringNum}>?</Text>
        </View>
        <Text style={[s.body, { flex: 1 }]}>No product score yet. Open Food Facts has no Nutri-Score for this product.</Text>
      </View>
    );
  const color = BAND_COLOR[score.band];
  const rows = [
    { label: 'Nutrition', sub: `Nutri-Score ${score.nutrition.grade}`, points: score.nutrition.points, max: 60 },
    {
      label: 'Additives',
      sub: score.additives.list.length
        ? `${score.additives.list.length} with a known risk`
        : score.additives.others
          ? 'None with a known risk'
          : 'No additives listed',
      points: score.additives.points,
      max: 30,
    },
    { label: 'Organic', sub: score.organic.yes ? 'Organic label' : 'Not organic', points: score.organic.points, max: 10 },
  ];
  return (
    <View style={s.score}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`Product score ${score.total} out of 100, ${BAND_LABEL[score.band]}. ${open ? 'Hide' : 'Show'} how it is scored`}
        style={s.scoreHead}
      >
        <View style={[s.ring, { borderColor: color }]}>
          <Text style={s.ringNum}>{score.total}</Text>
          <Text style={s.ringOf}>/100</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.scoreKicker}>Product score</Text>
          <View style={s.bandRow}>
            <View style={[s.dot, { backgroundColor: color, width: 10, height: 10, borderRadius: 5 }]} />
            <Text style={s.bandText}>{BAND_LABEL[score.band]}</Text>
          </View>
          {score.capped && <Text style={s.capped}>{score.capped}</Text>}
        </View>
        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={20} color={ink.inkSoft} />
      </Pressable>

      {open && (
        <View style={{ marginTop: 14 }}>
          {rows.map((r) => (
            <View key={r.label} style={s.part}>
              <View style={s.partHead}>
                <Text style={s.partLabel}>
                  {r.label} <Text style={s.partSub}>· {r.sub}</Text>
                </Text>
                <Text style={s.partPts}>
                  {r.points}/{r.max}
                </Text>
              </View>
              <View style={s.track}>
                <View
                  style={[s.fill, { width: `${Math.max(0, r.points / r.max) * 100}%`, backgroundColor: ink.tintDeep }]}
                />
              </View>
            </View>
          ))}
          {score.additives.list.map((a) => (
            <View key={a.code} style={s.additive}>
              <View style={[s.dot, { backgroundColor: RISK_COLOR[a.risk], marginTop: 6 }]} />
              <View style={{ flex: 1 }}>
                <Text style={s.addName}>
                  {a.code} {a.name} <Text style={s.partSub}>· {RISK_LABEL[a.risk]}</Text>
                </Text>
                <Text style={s.addNote}>{a.note}</Text>
              </View>
            </View>
          ))}
          <Text style={s.footnote}>
            Nutrition counts for 60 points, additives 30 and an organic label 10. Each additive with a known risk
            takes off 6, 15 or 30 points. A Nutri-Score of D or E, or a high-risk additive, holds the score at 49 or
            below. Additive ratings are Scan Buddy’s own, based on EFSA, IARC and UK guidance.
          </Text>
        </View>
      )}
    </View>
  );
}

function ScoreChip({ score }: { score: ProductScore }) {
  return (
    <View style={s.chip}>
      <View style={[s.dot, { backgroundColor: BAND_COLOR[score.band] }]} />
      <Text style={s.chipText}>
        {score.total}/100 · {BAND_LABEL[score.band]}
      </Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// The verdict card: tint, headline and a four-step "fit" bar with a marker.

function FitCard({ level, headline, reason, detail }: { level: VerdictLevel; headline: string; reason: string; detail: string }) {
  const L = LEVEL[level];
  const reveal = useRef(new Animated.Value(0)).current;
  const at = SCALE.indexOf(level);

  // One entrance, once. Skipped when Reduce Motion is on.
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) reveal.setValue(1);
      else Animated.timing(reveal, { toValue: 1, duration: 280, useNativeDriver: true }).start();
    });
  }, [reveal]);

  return (
    <Animated.View
      accessible
      accessibilityRole="header"
      accessibilityLabel={`${headline}. ${reason}. ${detail}`}
      style={[
        s.fit,
        { backgroundColor: L.soft },
        { opacity: reveal, transform: [{ translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] },
      ]}
    >
      <View style={s.fitChip}>
        <Feather name={L.icon} size={16} color={ink.ink} />
        <Text style={s.fitChipText}>{headline}</Text>
      </View>
      <Text style={s.fitReason} maxFontSizeMultiplier={1.5}>
        {reason}
      </Text>
      <Text style={s.fitDetail}>{detail}</Text>

      <View style={s.scaleHead}>
        <Text style={s.scaleLabel}>Fit for you</Text>
      </View>
      <View style={s.scale}>
        {SCALE.map((lv, i) => (
          <View key={lv} style={[s.scaleSeg, { backgroundColor: LEVEL[lv].strong, opacity: i === at ? 1 : 0.35 }]}>
            {i === at && <View style={s.scaleMark} />}
          </View>
        ))}
      </View>
      <View style={s.scaleEnds}>
        <Text style={s.scaleEnd}>Not for you</Text>
        <Text style={s.scaleEnd}>Fits your goal</Text>
      </View>
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------
// Nutrition tiles. Colours follow the UK front-of-pack traffic lights.

const LIGHT: Record<Light, { color: string; word: string; fill: number }> = {
  green: { color: ink.lightGreen, word: 'Low', fill: 0.33 },
  amber: { color: ink.lightAmber, word: 'Medium', fill: 0.66 },
  red: { color: ink.lightRed, word: 'High', fill: 1 },
};

// ---------------------------------------------------------------------------

const MARK: Record<ClassifiedIngredient['level'], { color: string; word: string }> = {
  red: { color: ink.barAvoid, word: 'Avoid' },
  amber: { color: ink.barWatch, word: 'Limit' },
  neutral: { color: ink.rule, word: '' },
};

function Ingredients({ list }: { list: ClassifiedIngredient[] }) {
  if (!list.length) return <Text style={s.body}>No ingredients are listed for this product. Check the pack.</Text>;
  const flat = (l: ClassifiedIngredient[]): ClassifiedIngredient[] => l.flatMap((i) => [i, ...flat(i.sub)]);
  const all = flat(list);
  const red = all.filter((i) => i.level === 'red').length;
  const amber = all.filter((i) => i.level === 'amber').length;
  const summary =
    red || amber
      ? `${[red && `${red} to avoid`, amber && `${amber} to have in moderation`].filter(Boolean).join(' and ')}.`
      : 'Nothing flagged.';
  return (
    <>
      <Text style={s.body}>{summary} Tap an ingredient to see why.</Text>
      <View style={s.ingList}>
        {list.map((ing, i) => (
          <IngredientRow key={`${ing.text}-${i}`} ing={ing} depth={0} />
        ))}
      </View>
    </>
  );
}

function IngredientRow({ ing, depth }: { ing: ClassifiedIngredient; depth: number }) {
  const [open, setOpen] = useState(false);
  const mark = MARK[ing.level];
  return (
    <>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${ing.text}${mark.word ? `, ${mark.word.toLowerCase()}` : ''}`}
        android_ripple={{ color: ink.rule }}
        style={({ pressed }) => [s.ingRow, pressed && { backgroundColor: ink.page }]}
      >
        <View style={[s.ingMark, { backgroundColor: mark.color, marginLeft: depth * 16 }]} />
        <Text style={[s.ingText, ing.level === 'red' && s.bodyStrong]}>{ing.text}</Text>
        {mark.word ? (
          <Text style={[s.ingWord, { backgroundColor: ing.level === 'red' ? ink.avoidSoft : ink.watchSoft }]}>{mark.word}</Text>
        ) : null}
        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={18} color={ink.inkSoft} />
      </Pressable>
      {open && <Text style={[s.ingNote, { marginLeft: depth * 16 + 20 }]}>{ing.note}</Text>}
      {ing.sub.map((sub, i) => (
        <IngredientRow key={`${sub.text}-${i}`} ing={sub} depth={depth + 1} />
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------

function Swaps({ product }: { product: Product }) {
  const prefs = useStore((s) => s.prefs);
  const goal = useStore((s) => s.profile?.goal);
  const user = useMemo(
    () => ({ allergens: prefs.consentHealth ? prefs.allergens : [], halal: prefs.diet.halal && prefs.consentHalal, goal }),
    [prefs, goal],
  );
  const [swaps, setSwaps] = useState<Load<Product[]>>({ state: 'loading' });

  useEffect(() => {
    let live = true;
    (async () => {
      // categories_tags runs general to specific; try the most specific, then widen once.
      const cats = product.categories.slice(-2).reverse();
      let found: Product[] = [];
      for (const cat of cats) {
        try {
          found = rankSwaps(await searchCategory(cat), product, user);
        } catch (e) {
          if (cat === cats[cats.length - 1] && !found.length) throw e;
          continue;
        }
        if (found.length >= 2) break;
      }
      if (live) setSwaps({ state: 'done', value: found });
    })().catch((e) => live && setSwaps({ state: 'error', message: String(e?.message ?? e) }));
    return () => {
      live = false;
    };
  }, [product, user]);

  if (!product.categories.length) return null;

  return (
    <Section title="Better swaps for you">
      {swaps.state === 'loading' && (
        <View style={s.inline}>
          <ActivityIndicator color={ink.inkSoft} />
          <Text style={s.body}>Finding similar products</Text>
        </View>
      )}
      {swaps.state === 'error' && <Text style={s.body}>Swaps couldn’t load. Open Food Facts search is busy, so try again later.</Text>}
      {swaps.state === 'done' && swaps.value.length === 0 && (
        <Text style={s.body}>No clearly better option in this category. This one is a reasonable pick.</Text>
      )}
      {swaps.state === 'done' &&
        swaps.value.map((alt) => (
          <Pressable
            key={alt.code}
            onPress={() => router.push({ pathname: '/product/[code]', params: { code: alt.code } })}
            accessibilityRole="button"
            accessibilityLabel={`${alt.name}. ${swapReason(alt, product, goal)}. ${alt.stores ? `Listed shops: ${alt.stores}` : 'Shop not listed'}`}
            android_ripple={{ color: ink.rule }}
            style={({ pressed }) => [s.swap, pressed && { opacity: 0.8 }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={s.swapName} numberOfLines={2}>
                {alt.name}
              </Text>
              <Text style={s.swapReason}>{swapReason(alt, product, goal)}</Text>
              {productScore(alt) && <ScoreChip score={productScore(alt)!} />}
              <Pressable
                onPress={() => router.push({ pathname: '/compare', params: { a: product.code, b: alt.code } })}
                accessibilityRole="button"
                accessibilityLabel={`Compare with ${alt.name}`}
                hitSlop={6}
                style={s.compare}
              >
                <Feather name="columns" size={14} color={ink.brand} />
                <Text style={s.compareText}>Compare</Text>
              </Pressable>
              <Text style={s.swapShop} numberOfLines={1}>
                {alt.stores ? `Listed shops: ${alt.stores}` : 'Shop not listed'}
              </Text>
            </View>
            <View style={s.swapImage}>
              {alt.imageUrl ? (
                <Image source={{ uri: alt.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="contain" />
              ) : (
                <Feather name="package" size={20} color={ink.inkSoft} />
              )}
            </View>
          </Pressable>
        ))}
    </Section>
  );
}

// ---------------------------------------------------------------------------
// Small pieces

function Message({ title, body, children }: { title?: string; body?: string; children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.message, { paddingTop: insets.top + 8 }]}>
      <StatusBar style="dark" />
      <BackButton />
      <View style={s.messageInner}>
        {title && <Text style={s.messageTitle}>{title}</Text>}
        {body && <Text style={s.messageBody}>{body}</Text>}
        <View style={{ gap: 12, marginTop: 8, alignSelf: 'stretch' }}>{children}</View>
      </View>
    </View>
  );
}

const num = (n: number) => (n >= 10 ? String(Math.round(n)) : n.toFixed(1).replace(/\.0$/, ''));

// ---------------------------------------------------------------------------

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink.paper },

  hero: { paddingHorizontal: 20, paddingBottom: 56 },
  heroBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroTitle: { fontFamily: fonts.bodyMedium, fontSize: 16, color: ink.ink },
  heroImage: {
    height: 220,
    marginTop: 12,
    marginHorizontal: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },

  sheet: {
    marginTop: -32,
    backgroundColor: ink.paper,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingTop: 24,
  },
  pad: { paddingHorizontal: 20 },
  name: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, color: ink.ink },
  brand: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: ink.inkSoft, marginTop: 2 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: ink.page,
  },
  pillText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: ink.ink },

  score: { borderRadius: 24, padding: 16, marginTop: 18, backgroundColor: ink.paper, borderWidth: 1, borderColor: ink.rule },
  scoreHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  ring: { width: 72, height: 72, borderRadius: 36, borderWidth: 6, alignItems: 'center', justifyContent: 'center' },
  ringNum: { fontFamily: fonts.display, fontSize: 24, lineHeight: 26, color: ink.ink },
  ringOf: { fontFamily: fonts.body, fontSize: 11, color: ink.inkSoft },
  scoreKicker: { fontFamily: fonts.bodyMedium, fontSize: 13, color: ink.inkSoft },
  bandRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  bandText: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: ink.ink },
  capped: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: ink.inkSoft, marginTop: 2 },
  part: { marginBottom: 12 },
  partHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  partLabel: { fontFamily: fonts.bodyBold, fontSize: 15, color: ink.ink, flexShrink: 1 },
  partSub: { fontFamily: fonts.body, fontSize: 14, color: ink.inkSoft },
  partPts: { fontFamily: fonts.bodyBold, fontSize: 15, color: ink.ink },
  additive: { flexDirection: 'row', gap: 10, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderColor: ink.rule },
  addName: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 21, color: ink.ink },
  addNote: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: ink.inkSoft },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  chipText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: ink.ink },
  fit: { borderRadius: 24, padding: 18, marginTop: 12 },
  fitChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: ink.paper,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  fitChipText: { fontFamily: fonts.bodyBold, fontSize: 14, color: ink.ink },
  fitReason: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: ink.ink, marginTop: 12 },
  fitDetail: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: ink.ink, marginTop: 6, opacity: 0.85 },
  scaleHead: { marginTop: 16 },
  scaleLabel: { fontFamily: fonts.bodyBold, fontSize: 14, color: ink.ink },
  scale: { flexDirection: 'row', gap: 4, marginTop: 8, height: 8 },
  scaleSeg: { flex: 1, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  scaleMark: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: ink.paper,
    borderWidth: 4,
    borderColor: ink.ink,
  },
  scaleEnds: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  scaleEnd: { fontFamily: fonts.body, fontSize: 12, color: ink.ink, opacity: 0.8 },

  noticeStrong: { backgroundColor: ink.avoidSoft },
  incomplete: { backgroundColor: ink.page, borderRadius: 20, padding: 16, marginTop: 14, gap: 10, borderWidth: 1, borderColor: ink.rule },
  incTitle: { fontFamily: fonts.display, fontSize: 18, lineHeight: 24, color: ink.ink },
  incBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: ink.ink, marginTop: 2 },
  incSub: { fontFamily: fonts.bodyBold, fontSize: 14, color: ink.ink, marginTop: 4 },
  incRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: ink.paper, borderRadius: 16, padding: 8 },
  incImage: { width: 44, height: 44, borderRadius: 10, backgroundColor: ink.page, overflow: 'hidden' },
  incName: { fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 19, color: ink.ink },
  incMeta: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: ink.inkSoft },
  incBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 24, backgroundColor: ink.brand, marginTop: 4 },
  incBtnText: { fontFamily: fonts.bodyBold, fontSize: 15, color: '#FFFFFF' },
  match: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 18, backgroundColor: ink.tint, marginTop: 12 },
  matchText: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 21, color: ink.ink },
  matchBtn: { alignSelf: 'flex-start', marginTop: 8, backgroundColor: ink.brand, borderRadius: 18, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  matchBtnText: { fontFamily: fonts.bodyBold, fontSize: 14, color: '#FFFFFF' },
  table: { marginTop: 12, backgroundColor: ink.page, borderRadius: 20, paddingHorizontal: 14 },
  tRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: ink.rule },
  tLabel: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: ink.ink },
  tValue: { fontFamily: fonts.bodyBold, fontSize: 15, color: ink.ink, minWidth: 84, textAlign: 'right' },
  labels: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  labelChip: { fontFamily: fonts.bodyMedium, fontSize: 13, color: ink.ink, backgroundColor: ink.page, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, overflow: 'hidden' },
  dietEmpty: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: ink.page, borderRadius: 18, padding: 14 },
  diet: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 18, marginBottom: 8 },
  dietTitle: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 21, color: ink.ink },
  dietReason: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: ink.ink, marginTop: 2 },
  compare: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6, minHeight: 32 },
  compareText: { fontFamily: fonts.bodyBold, fontSize: 13, color: ink.brand },
  toast: { alignSelf: 'center', fontFamily: fonts.bodyMedium, fontSize: 14, color: '#FFFFFF', backgroundColor: ink.ink, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, overflow: 'hidden', marginBottom: 8 },
  notice: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
    padding: 14,
    borderRadius: 18,
    backgroundColor: ink.watchSoft,
    marginTop: 12,
  },
  noticeText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 22, color: ink.ink },

  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: ink.inkSoft },
  bodyStrong: { fontFamily: fonts.bodyBold, color: ink.ink },
  after: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: ink.inkSoft, marginTop: 12 },
  footnote: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: ink.inkSoft, marginTop: 8 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 10 },

  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexBasis: '47%', flexGrow: 1, backgroundColor: ink.page, borderRadius: 20, padding: 14 },
  tileHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  tileLabel: { fontFamily: fonts.bodyMedium, fontSize: 14, color: ink.inkSoft },
  tileWord: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tileWordText: { fontFamily: fonts.bodyBold, fontSize: 12, color: ink.ink },
  dot: { width: 8, height: 8, borderRadius: 4 },
  tileValue: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: ink.ink, marginTop: 4 },
  track: { height: 6, borderRadius: 3, backgroundColor: ink.lightNone, marginTop: 10, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },

  ingList: { marginTop: 12 },
  ingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: ink.rule,
  },
  ingMark: { width: 6, alignSelf: 'stretch', borderRadius: 3 },
  ingText: { flex: 1, fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: ink.ink },
  ingWord: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    color: ink.ink,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: 'hidden',
  },
  ingNote: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: ink.inkSoft, paddingVertical: 10, paddingRight: 8 },

  swap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 24,
    backgroundColor: ink.paper,
    marginBottom: 10,
    ...shadow,
  },
  swapImage: {
    width: 72,
    height: 72,
    borderRadius: 18,
    backgroundColor: ink.page,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swapName: { fontFamily: fonts.display, fontSize: 16, lineHeight: 21, color: ink.ink },
  swapReason: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, color: ink.fits, marginTop: 4 },
  swapShop: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: ink.inkSoft, marginTop: 2 },

  attribution: { paddingHorizontal: 20, paddingTop: 32 },

  bar: { position: 'absolute', left: 20, right: 20 },

  message: { flex: 1, backgroundColor: ink.page, paddingHorizontal: 20 },
  messageInner: { flex: 1, justifyContent: 'center', alignItems: 'flex-start', gap: 12, paddingBottom: 80 },
  messageTitle: { fontFamily: fonts.heavy, fontSize: 32, lineHeight: 36, color: ink.ink },
  messageBody: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: ink.inkSoft },
});
