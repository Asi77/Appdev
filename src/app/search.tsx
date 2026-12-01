import Feather from '@expo/vector-icons/Feather';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavSpace } from '@/components/BottomNav';
import { BackButton, Empty, PrimaryButton } from '@/components/kit';
import { searchProducts } from '@/lib/openFoodFacts';
import { BAND_LABEL, productScore } from '@/lib/score';
import { fonts, ink, shadow } from '@/lib/theme';
import type { Product } from '@/lib/types';

type State = { state: 'idle' } | { state: 'loading' } | { state: 'error'; message: string } | { state: 'done'; items: Product[] };

export default function Search() {
  const params = useLocalSearchParams<{ q?: string }>();
  const insets = useSafeAreaInsets();
  const navSpace = useNavSpace();
  const [text, setText] = useState(params.q ?? '');
  const [query, setQuery] = useState(params.q ?? '');
  const [result, setResult] = useState<State>({ state: 'idle' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return setResult({ state: 'idle' });
    let live = true;
    setResult({ state: 'loading' });
    searchProducts(q)
      .then((items) => live && setResult({ state: 'done', items }))
      .catch((e) => live && setResult({ state: 'error', message: String(e?.message ?? e) }));
    return () => {
      live = false;
    };
  }, [query, attempt]);

  const submit = () => {
    const digits = text.replace(/\s/g, '');
    if (/^\d{8,14}$/.test(digits)) return router.replace({ pathname: '/product/[code]', params: { code: digits } });
    setQuery(text);
  };

  return (
    <View style={[s.screen, { paddingTop: insets.top + 8 }]}>
      <StatusBar style="dark" />
      <View style={s.top}>
        <BackButton />
        <View style={s.search}>
          <Feather name="search" size={18} color={ink.inkSoft} />
          <TextInput
            value={text}
            onChangeText={setText}
            autoFocus={!params.q}
            returnKeyType="search"
            onSubmitEditing={submit}
            placeholder="Product name or barcode"
            placeholderTextColor={ink.inkSoft}
            accessibilityLabel="Search products"
            style={s.input}
          />
        </View>
      </View>

      {result.state === 'idle' && (
        <View style={s.pad}>
          <Empty icon="search" title="Search Open Food Facts" body="Try a brand and product, such as “Heinz baked beans”. UK products are shown first." />
        </View>
      )}
      {result.state === 'loading' && (
        <View style={s.center}>
          <ActivityIndicator color={ink.ink} />
          <Text style={s.meta}>Searching</Text>
        </View>
      )}
      {result.state === 'error' && (
        <View style={s.pad}>
          <Empty icon="wifi-off" title="Search isn’t available" body={`${result.message}. Scanning a barcode or typing it may still work.`}>
            <PrimaryButton label="Try again" onPress={() => setAttempt((n) => n + 1)} />
          </Empty>
        </View>
      )}
      {result.state === 'done' && (
        <FlatList
          data={result.items}
          keyExtractor={(p) => p.code}
          contentContainerStyle={{ padding: 20, paddingBottom: navSpace + 24, gap: 10 }}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Empty icon="search" title="No matches" body="Try fewer words, or scan the barcode instead." />}
          renderItem={({ item }) => {
            const score = productScore(item);
            return (
              <Pressable
                onPress={() => router.push({ pathname: '/product/[code]', params: { code: item.code } })}
                accessibilityRole="button"
                accessibilityLabel={`${item.name}${item.brand ? `, ${item.brand}` : ''}`}
                style={({ pressed }) => [s.row, pressed && { opacity: 0.8 }]}
              >
                <View style={s.image}>
                  {item.imageUrl ? (
                    <Image source={{ uri: item.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="contain" />
                  ) : (
                    <Feather name="package" size={20} color={ink.inkSoft} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.name} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <Text style={s.meta} numberOfLines={1}>
                    {[item.brand, item.quantityText, score && `${score.total}/100 ${BAND_LABEL[score.band]}`].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <Feather name="chevron-right" size={20} color={ink.inkSoft} />
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink.page },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, borderRadius: 26, paddingHorizontal: 16, backgroundColor: ink.paper, ...shadow },
  input: { flex: 1, minWidth: 0, height: 48, fontFamily: fonts.body, fontSize: 16, color: ink.ink },
  pad: { padding: 20 },
  center: { alignItems: 'center', gap: 8, padding: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: ink.paper, borderRadius: 20, padding: 10, ...shadow },
  image: { width: 56, height: 56, borderRadius: 14, backgroundColor: ink.page, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.display, fontSize: 16, lineHeight: 21, color: ink.ink },
  meta: { fontFamily: fonts.body, fontSize: 13, color: ink.inkSoft, marginTop: 2 },
});
