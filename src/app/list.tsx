import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavSpace } from '@/components/BottomNav';
import { Chip, Empty, Header, PrimaryButton, RoundButton, Segmented, Section } from '@/components/kit';
import { fmtMoney, parseMoney } from '@/lib/budget';
import { guessCategory } from '@/lib/categories';
import { confirm } from '@/lib/confirm';
import { getProduct } from '@/lib/openFoodFacts';
import { snapshot, useStore } from '@/lib/store';
import { fonts, ink, shadow } from '@/lib/theme';
import { CATEGORIES, type Category, type ListItem, type ShoppingList } from '@/lib/types';

type Mode = 'quick' | 'detailed';

export default function Lists() {
  const insets = useSafeAreaInsets();
  const navSpace = useNavSpace();
  const lists = useStore((s) => s.lists);
  const activeId = useStore((s) => s.activeListId);
  const { createList, setActiveList } = useStore.getState();
  const [mode, setMode] = useState<Mode>('quick');
  const list = lists.find((l) => l.id === activeId) ?? lists[0];

  return (
    <View style={s.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: navSpace + 32 }} keyboardShouldPersistTaps="handled">
        <Header
          title="Shopping lists"
          right={<RoundButton icon="plus" label="New list" onPress={() => createList(`List ${lists.length + 1}`)} />}
        />

        {!list ? (
          <View style={[s.pad, { marginTop: 12 }]}>
            <Empty icon="check-square" title="Plan before you shop" body="Make a list, tick things off in the shop and move them into your basket.">
              <PrimaryButton label="Create a list" icon="plus" onPress={() => createList('Weekly shop')} />
            </Empty>
          </View>
        ) : (
          <>
            {lists.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabs}>
                {lists.map((l) => (
                  <Chip key={l.id} label={l.name} selected={l.id === list.id} onPress={() => setActiveList(l.id)} />
                ))}
              </ScrollView>
            )}
            <ListView list={list} mode={mode} setMode={setMode} />
          </>
        )}
      </ScrollView>
    </View>
  );
}

function ListView({ list, mode, setMode }: { list: ShoppingList; mode: Mode; setMode: (m: Mode) => void }) {
  const st = useStore.getState();
  const favourites = useStore((s) => s.favourites);
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState<Category | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(list.name);
  const [moved, setMoved] = useState<number | null>(null);

  const done = list.items.filter((i) => i.done).length;
  const ready = list.items.filter((i) => i.done && !i.inBasket).length;
  const priced = list.items.filter((i) => i.price !== undefined);
  const estimate = priced.reduce((t, i) => t + Math.round(i.price! * 100) * i.qty, 0) / 100;

  const add = () => {
    if (!name.trim()) return;
    st.addListItem(list.id, {
      name,
      qty: mode === 'detailed' ? Math.max(1, parseInt(qty, 10) || 1) : 1,
      category: category ?? guessCategory(name),
      price: mode === 'detailed' ? parseMoney(price) : undefined,
    });
    setName('');
    setQty('1');
    setPrice('');
    setCategory(null);
  };

  const addFavourite = async (code: string, fallbackName: string) => {
    try {
      const p = await getProduct(code);
      if (p) return st.addListItem(list.id, { name: p.name, category: guessCategory(p.name), product: snapshot(p) });
    } catch {}
    st.addListItem(list.id, { name: fallbackName, category: guessCategory(fallbackName) });
  };

  const groups = mode === 'detailed'
    ? CATEGORIES.map((c) => ({ cat: c, items: list.items.filter((i) => i.category === c) })).filter((g) => g.items.length)
    : [{ cat: null, items: [...list.items.filter((i) => !i.done), ...list.items.filter((i) => i.done)] }];

  return (
    <>
      <View style={[s.pad, { marginTop: 8 }]}>
        <View style={s.card}>
          {renaming ? (
            <TextInput
              value={title}
              onChangeText={setTitle}
              autoFocus
              onBlur={() => (st.renameList(list.id, title), setRenaming(false))}
              onSubmitEditing={() => (st.renameList(list.id, title), setRenaming(false))}
              accessibilityLabel="List name"
              style={s.titleInput}
            />
          ) : (
            <Pressable onPress={() => (setTitle(list.name), setRenaming(true))} accessibilityRole="button" accessibilityHint="Rename list">
              <Text style={s.listName}>{list.name}</Text>
            </Pressable>
          )}
          <Text style={s.meta}>
            {done} of {list.items.length} ticked{priced.length ? ` · about ${fmtMoney(estimate)} for ${priced.length} priced` : ''}
          </Text>
          <View style={s.actions}>
            <RoundButton icon="copy" label="Duplicate list" onPress={() => st.duplicateList(list.id)} />
            <RoundButton
              icon="trash-2"
              label="Delete list"
              color={ink.avoid}
              onPress={() => confirm('Delete this list?', `“${list.name}” and its ${list.items.length} items will be removed.`, 'Delete', () => st.deleteList(list.id))}
            />
            <View style={{ flex: 1 }}>
              <Segmented
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'quick', label: 'Checklist' },
                  { value: 'detailed', label: 'Detailed' },
                ]}
              />
            </View>
          </View>
        </View>

        <View style={[s.card, { marginTop: 12 }]}>
          <View style={s.addRow}>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Add an item, e.g. semi-skimmed milk"
              placeholderTextColor={ink.inkSoft}
              accessibilityLabel="Item name"
              returnKeyType="done"
              onSubmitEditing={add}
              style={s.addInput}
            />
            <Pressable onPress={add} disabled={!name.trim()} accessibilityRole="button" accessibilityLabel="Add to list" style={[s.addBtn, !!name.trim() && { backgroundColor: ink.brand }]}>
              <Feather name="plus" size={20} color={name.trim() ? '#FFFFFF' : ink.inkSoft} />
            </Pressable>
          </View>
          {mode === 'detailed' && (
            <>
              <View style={s.detailRow}>
                <View style={s.smallField}>
                  <Text style={s.smallLabel}>Qty</Text>
                  <TextInput value={qty} onChangeText={setQty} keyboardType="number-pad" accessibilityLabel="Quantity" style={s.smallInput} />
                </View>
                <View style={s.smallField}>
                  <Text style={s.smallLabel}>Price each £</Text>
                  <TextInput value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="optional" placeholderTextColor={ink.inkSoft} accessibilityLabel="Estimated price each" style={s.smallInput} />
                </View>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 10 }}>
                {CATEGORIES.map((c) => (
                  <Chip key={c} label={c} selected={(category ?? (name ? guessCategory(name) : null)) === c} onPress={() => setCategory(c)} />
                ))}
              </ScrollView>
            </>
          )}
          {favourites.length > 0 && (
            <>
              <Text style={[s.smallLabel, { marginTop: 12 }]}>From favourites</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 6 }}>
                {favourites.slice(0, 12).map((f) => (
                  <Chip key={f.code} label={f.name} selected={false} onPress={() => addFavourite(f.code, f.name)} />
                ))}
              </ScrollView>
            </>
          )}
        </View>
      </View>

      {list.items.length === 0 ? (
        <Text style={[s.meta, { paddingHorizontal: 20, marginTop: 16 }]}>No items yet.</Text>
      ) : (
        groups.map((g) => (
          <Section key={g.cat ?? 'all'} title={g.cat ?? 'Items'}>
            {g.items.map((item) => (
              <Item key={item.id} listId={list.id} item={item} detailed={mode === 'detailed'} />
            ))}
          </Section>
        ))
      )}

      {list.items.length > 0 && (
        <View style={[s.pad, { marginTop: 20 }]}>
          <PrimaryButton
            label={ready ? `Move ${ready} ticked to basket` : 'Tick items to move them to your basket'}
            icon="shopping-bag"
            disabled={!ready}
            onPress={() => setMoved(st.moveDoneToBasket(list.id))}
          />
          {moved !== null && moved > 0 && (
            <Pressable onPress={() => router.navigate('/basket')} accessibilityRole="link" style={{ marginTop: 10 }}>
              <Text style={[s.meta, { textAlign: 'center', color: ink.brand, fontFamily: fonts.bodyBold }]}>
                {moved} moved. Open your basket
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </>
  );
}

function Item({ listId, item, detailed }: { listId: string; item: ListItem; detailed: boolean }) {
  const st = useStore.getState();
  return (
    <View style={[s.item, item.done && { opacity: 0.6 }]}>
      <Pressable
        onPress={() => st.toggleListItem(listId, item.id)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.done }}
        accessibilityLabel={`${item.name}${item.qty > 1 ? `, ${item.qty}` : ''}`}
        style={s.itemMain}
      >
        <View style={[s.check, item.done && s.checkOn]}>{item.done && <Feather name="check" size={14} color="#FFFFFF" />}</View>
        <View style={{ flex: 1 }}>
          <Text style={[s.itemName, item.done && { textDecorationLine: 'line-through' }]} numberOfLines={2}>
            {item.qty > 1 ? `${item.qty} × ` : ''}
            {item.name}
          </Text>
          {(detailed || item.inBasket || item.price !== undefined) && (
            <Text style={s.itemMeta}>
              {[detailed && item.category, item.price !== undefined && `${fmtMoney(item.price)} each`, item.inBasket && 'In basket'].filter(Boolean).join(' · ')}
            </Text>
          )}
        </View>
      </Pressable>
      {item.product?.code && (
        <RoundButton icon="info" label={`Open ${item.name}`} onPress={() => router.push({ pathname: '/product/[code]', params: { code: item.product!.code } })} style={{ backgroundColor: 'transparent', shadowOpacity: 0, elevation: 0 }} />
      )}
      <RoundButton icon="x" label={`Remove ${item.name}`} color={ink.inkSoft} onPress={() => st.removeListItem(listId, item.id)} style={{ backgroundColor: 'transparent', shadowOpacity: 0, elevation: 0 }} />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink.page },
  pad: { paddingHorizontal: 20 },
  tabs: { gap: 8, paddingHorizontal: 20, paddingVertical: 8 },
  card: { backgroundColor: ink.paper, borderRadius: 24, padding: 16, ...shadow },
  listName: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: ink.ink },
  titleInput: { fontFamily: fonts.display, fontSize: 22, color: ink.ink, borderBottomWidth: 1, borderColor: ink.ink, paddingVertical: 4 },
  meta: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: ink.inkSoft, marginTop: 2 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },

  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  addInput: { flex: 1, minWidth: 0, height: 48, fontFamily: fonts.body, fontSize: 16, color: ink.ink, borderWidth: 1, borderColor: ink.ink, borderRadius: 16, paddingHorizontal: 14 },
  addBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: ink.tint, alignItems: 'center', justifyContent: 'center' },
  detailRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  smallField: { flex: 1 },
  smallLabel: { fontFamily: fonts.bodyMedium, fontSize: 13, color: ink.inkSoft, marginBottom: 4 },
  smallInput: { height: 44, borderWidth: 1, borderColor: ink.ink, borderRadius: 14, paddingHorizontal: 12, fontFamily: fonts.body, fontSize: 16, color: ink.ink },

  item: { flexDirection: 'row', alignItems: 'center', backgroundColor: ink.paper, borderRadius: 20, paddingLeft: 14, marginBottom: 8, ...shadow },
  itemMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, minHeight: 56 },
  check: { width: 24, height: 24, borderRadius: 8, borderWidth: 2, borderColor: ink.control, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: ink.brand, borderColor: ink.brand },
  itemName: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22, color: ink.ink },
  itemMeta: { fontFamily: fonts.body, fontSize: 13, color: ink.inkSoft, marginTop: 2 },
});
