import AsyncStorage from '@react-native-async-storage/async-storage';
import { create, type StoreApi, type UseBoundStore } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { DEFAULT_ALERTS } from './alerts';
import { NO_DIET } from './diet';
import type {
  AlertSettings,
  BasketItem,
  Category,
  Household,
  ListItem,
  Preferences,
  Product,
  ProductRef,
  ProductSnapshot,
  Profile,
  ShoppingList,
  Trip,
} from './types';

// Kept from the app's earlier name so data already saved on phones still loads.
export const STORE_KEY = 'foodwise:store';
const MAX_RECENTS = 30;

export const DEFAULT_PREFS: Preferences = {
  allergens: [],
  diet: NO_DIET,
  avoid: [],
  consentHealth: false,
  consentHalal: false,
};

export const DEFAULT_HOUSEHOLD: Household = { adults: 1, children: 0, days: 7, coverage: 'all' };

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function snapshot(p: Product): ProductSnapshot {
  return {
    code: p.code,
    name: p.name,
    brand: p.brand,
    imageUrl: p.imageUrl,
    packageQuantity: p.packageQuantity,
    quantityText: p.quantityText,
    isDrink: p.isDrink,
    per100: p.per100,
  };
}

interface Data {
  onboarded: boolean;
  prefs: Preferences;
  profile: Profile | null;
  alerts: AlertSettings;
  /** Spending limit per shopping trip, in pounds. */
  budget: number | null;
  /** Null until the user fills it in; averages are only shown then. */
  household: Household | null;
  basket: BasketItem[];
  lists: ShoppingList[];
  activeListId: string | null;
  trips: Trip[];
  recents: ProductRef[];
  favourites: ProductRef[];
}

export interface AppState extends Data {
  hydrated: boolean;
  finishOnboarding: () => void;
  setPrefs: (p: Preferences) => void;
  setProfile: (p: Profile | null) => void;
  setAlerts: (a: Partial<AlertSettings>) => void;
  setBudget: (b: number | null) => void;
  setHousehold: (h: Household | null) => void;

  /** Adds packs of a product, merging with a line for the same barcode. Returns the line id. */
  addProduct: (p: ProductSnapshot, qty?: number, price?: number) => string;
  addManual: (name: string, qty?: number, price?: number) => string;
  setQty: (id: string, qty: number) => void;
  setPrice: (id: string, price: number | undefined) => void;
  removeItem: (id: string) => void;
  clearBasket: () => void;
  /** Saves the basket as a trip in history, then empties it. */
  finishTrip: () => void;
  reopenTrip: (id: string) => void;
  deleteTrip: (id: string) => void;

  createList: (name: string) => string;
  renameList: (id: string, name: string) => void;
  deleteList: (id: string) => void;
  duplicateList: (id: string) => string | null;
  setActiveList: (id: string) => void;
  addListItem: (listId: string, item: { name: string; qty?: number; category?: Category; price?: number; product?: ProductSnapshot }) => void;
  updateListItem: (listId: string, itemId: string, patch: Partial<Omit<ListItem, 'id'>>) => void;
  toggleListItem: (listId: string, itemId: string) => void;
  removeListItem: (listId: string, itemId: string) => void;
  /** Moves ticked items that aren't in the basket yet into it. Returns how many moved. */
  moveDoneToBasket: (listId: string) => number;

  noteScan: (p: Product) => void;
  toggleFavourite: (p: ProductRef) => void;
  clearHistory: () => void;
  deleteAllData: () => void;
}

const initial: Data = {
  onboarded: false,
  prefs: DEFAULT_PREFS,
  profile: null,
  alerts: DEFAULT_ALERTS,
  budget: null,
  household: null,
  basket: [],
  lists: [],
  activeListId: null,
  trips: [],
  recents: [],
  favourites: [],
};

const clampQty = (n: number) => Math.max(0, Math.min(99, Math.floor(n)));

export function createAppStore(storage: StateStorage = AsyncStorage): UseBoundStore<StoreApi<AppState>> {
  const store: UseBoundStore<StoreApi<AppState>> = create<AppState>()(
    persist(
      (set, get) => {
        const mapList = (id: string, fn: (l: ShoppingList) => ShoppingList) =>
          set({ lists: get().lists.map((l) => (l.id === id ? fn(l) : l)) });

        return {
          ...initial,
          hydrated: false,
          finishOnboarding: () => set({ onboarded: true }),
          setPrefs: (p) =>
            set({
              // Without consent nothing sensitive is kept; halal also needs its own consent.
              prefs: p.consentHealth
                ? { ...p, consentHalal: p.diet.halal && p.consentHalal, diet: { ...p.diet, halal: p.diet.halal && p.consentHalal } }
                : DEFAULT_PREFS,
            }),
          setProfile: (profile) => set({ profile }),
          setAlerts: (a) => set({ alerts: { ...get().alerts, ...a } }),
          setBudget: (b) => set({ budget: b !== null && b > 0 ? Math.round(b * 100) / 100 : null }),
          setHousehold: (household) => set({ household }),

          addProduct: (p, qty = 1, price) => {
            const basket = get().basket;
            const existing = basket.find((i) => i.code === p.code);
            if (existing) {
              set({
                basket: basket.map((i) =>
                  i.id === existing.id ? { ...i, qty: clampQty(i.qty + qty) || 1, price: price ?? i.price } : i,
                ),
              });
              return existing.id;
            }
            const id = uid();
            set({ basket: [...basket, { id, ...p, qty: clampQty(qty) || 1, price, addedAt: Date.now() }] });
            return id;
          },
          addManual: (name, qty = 1, price) => {
            const id = uid();
            set({ basket: [...get().basket, { id, name: name.trim(), qty: clampQty(qty) || 1, price, addedAt: Date.now() }] });
            return id;
          },
          setQty: (id, qty) => {
            const q = clampQty(qty);
            set({ basket: q === 0 ? get().basket.filter((i) => i.id !== id) : get().basket.map((i) => (i.id === id ? { ...i, qty: q } : i)) });
          },
          setPrice: (id, price) =>
            set({ basket: get().basket.map((i) => (i.id === id ? { ...i, price: price !== undefined && price >= 0 ? price : undefined } : i)) }),
          removeItem: (id) => set({ basket: get().basket.filter((i) => i.id !== id) }),
          clearBasket: () => set({ basket: [] }),
          finishTrip: () => {
            const { basket, budget, household, trips } = get();
            if (!basket.length) return;
            set({ trips: [{ id: uid(), date: Date.now(), items: basket, budget, household }, ...trips], basket: [] });
          },
          reopenTrip: (id) => {
            const trip = get().trips.find((t) => t.id === id);
            if (trip) set({ basket: trip.items.map((i) => ({ ...i, id: uid(), addedAt: Date.now() })) });
          },
          deleteTrip: (id) => set({ trips: get().trips.filter((t) => t.id !== id) }),

          createList: (name) => {
            const id = uid();
            set({ lists: [{ id, name: name.trim() || 'Shopping list', createdAt: Date.now(), items: [] }, ...get().lists], activeListId: id });
            return id;
          },
          renameList: (id, name) => mapList(id, (l) => ({ ...l, name: name.trim() || l.name })),
          deleteList: (id) => {
            const lists = get().lists.filter((l) => l.id !== id);
            set({ lists, activeListId: get().activeListId === id ? (lists[0]?.id ?? null) : get().activeListId });
          },
          duplicateList: (id) => {
            const src = get().lists.find((l) => l.id === id);
            if (!src) return null;
            const copy: ShoppingList = {
              id: uid(),
              name: `${src.name} (copy)`,
              createdAt: Date.now(),
              items: src.items.map((i) => ({ ...i, id: uid(), done: false, inBasket: false })),
            };
            set({ lists: [copy, ...get().lists], activeListId: copy.id });
            return copy.id;
          },
          setActiveList: (id) => set({ activeListId: id }),
          addListItem: (listId, item) =>
            mapList(listId, (l) => ({
              ...l,
              items: [
                ...l.items,
                {
                  id: uid(),
                  name: item.name.trim(),
                  qty: clampQty(item.qty ?? 1) || 1,
                  category: item.category ?? 'Other',
                  done: false,
                  price: item.price,
                  product: item.product,
                },
              ],
            })),
          updateListItem: (listId, itemId, patch) =>
            mapList(listId, (l) => ({ ...l, items: l.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)) })),
          toggleListItem: (listId, itemId) =>
            mapList(listId, (l) => ({ ...l, items: l.items.map((i) => (i.id === itemId ? { ...i, done: !i.done } : i)) })),
          removeListItem: (listId, itemId) => mapList(listId, (l) => ({ ...l, items: l.items.filter((i) => i.id !== itemId) })),
          moveDoneToBasket: (listId) => {
            const list = get().lists.find((l) => l.id === listId);
            if (!list) return 0;
            const moving = list.items.filter((i) => i.done && !i.inBasket);
            for (const i of moving) {
              if (i.product) get().addProduct(i.product, i.qty, i.price);
              else get().addManual(i.name, i.qty, i.price);
            }
            const ids = new Set(moving.map((i) => i.id));
            mapList(listId, (l) => ({ ...l, items: l.items.map((i) => (ids.has(i.id) ? { ...i, inBasket: true } : i)) }));
            return moving.length;
          },

          noteScan: (p) => {
            const ref: ProductRef = { code: p.code, name: p.name, brand: p.brand, imageUrl: p.imageUrl, at: Date.now() };
            set({ recents: [ref, ...get().recents.filter((r) => r.code !== p.code)].slice(0, MAX_RECENTS) });
          },
          toggleFavourite: (p) => {
            const favs = get().favourites;
            set({
              favourites: favs.some((f) => f.code === p.code)
                ? favs.filter((f) => f.code !== p.code)
                : [{ ...p, at: Date.now() }, ...favs],
            });
          },
          clearHistory: () => set({ recents: [], trips: [] }),
          deleteAllData: () => set({ ...initial, onboarded: true }),
        };
      },
      {
        name: STORE_KEY,
        version: 1,
        storage: createJSONStorage(() => storage),
        partialize: ({ hydrated, ...rest }) =>
          Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== 'function')) as unknown as Data,
        // Marks the store ready once saved data has loaded (or failed to). Deferred so `store` exists.
        onRehydrateStorage: () => () => queueMicrotask(() => store.setState({ hydrated: true })),
      },
    ),
  );
  return store;
}

export const useStore = createAppStore();
