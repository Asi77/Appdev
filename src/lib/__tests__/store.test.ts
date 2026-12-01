import type { StateStorage } from 'zustand/middleware';
import { createAppStore, DEFAULT_PREFS, STORE_KEY } from '../store';
import type { ProductSnapshot } from '../types';

function memoryStorage(): StateStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

const pasta: ProductSnapshot = { code: '111', name: 'Pasta', packageQuantity: 500, per100: { kcal: 350 } };

describe('basket', () => {
  it('merges the same barcode into one line', () => {
    const s = createAppStore(memoryStorage());
    s.getState().addProduct(pasta);
    s.getState().addProduct(pasta, 2);
    expect(s.getState().basket).toHaveLength(1);
    expect(s.getState().basket[0].qty).toBe(3);
  });

  it('removes a line when quantity reaches zero', () => {
    const s = createAppStore(memoryStorage());
    const id = s.getState().addProduct(pasta);
    s.getState().setQty(id, 0);
    expect(s.getState().basket).toHaveLength(0);
  });

  it('caps quantity at 99 and ignores negative prices', () => {
    const s = createAppStore(memoryStorage());
    const id = s.getState().addProduct(pasta);
    s.getState().setQty(id, 500);
    s.getState().setPrice(id, -1);
    expect(s.getState().basket[0].qty).toBe(99);
    expect(s.getState().basket[0].price).toBeUndefined();
  });

  it('saves a trip and empties the basket', () => {
    const s = createAppStore(memoryStorage());
    s.getState().setBudget(60);
    s.getState().addProduct(pasta, 1, 1.2);
    s.getState().finishTrip();
    expect(s.getState().basket).toHaveLength(0);
    expect(s.getState().trips).toHaveLength(1);
    expect(s.getState().trips[0].budget).toBe(60);
    s.getState().reopenTrip(s.getState().trips[0].id);
    expect(s.getState().basket[0].name).toBe('Pasta');
  });
});

describe('shopping lists', () => {
  it('moves ticked items into the basket once', () => {
    const s = createAppStore(memoryStorage());
    const listId = s.getState().createList('Weekly');
    s.getState().addListItem(listId, { name: 'Milk', qty: 2, category: 'Dairy & eggs', price: 1.45 });
    s.getState().addListItem(listId, { name: 'Pasta', product: pasta });
    s.getState().addListItem(listId, { name: 'Bread' });
    const [milk, pastaItem] = s.getState().lists[0].items;
    s.getState().toggleListItem(listId, milk.id);
    s.getState().toggleListItem(listId, pastaItem.id);

    expect(s.getState().moveDoneToBasket(listId)).toBe(2);
    expect(s.getState().moveDoneToBasket(listId)).toBe(0);
    const basket = s.getState().basket;
    expect(basket.map((b) => b.name).sort()).toEqual(['Milk', 'Pasta']);
    expect(basket.find((b) => b.name === 'Milk')).toMatchObject({ qty: 2, price: 1.45 });
    expect(basket.find((b) => b.name === 'Pasta')?.packageQuantity).toBe(500);
  });

  it('duplicates a list with items unticked', () => {
    const s = createAppStore(memoryStorage());
    const id = s.getState().createList('Weekly');
    s.getState().addListItem(id, { name: 'Eggs' });
    s.getState().toggleListItem(id, s.getState().lists[0].items[0].id);
    const copyId = s.getState().duplicateList(id)!;
    const copy = s.getState().lists.find((l) => l.id === copyId)!;
    expect(copy.items[0]).toMatchObject({ name: 'Eggs', done: false });
    expect(s.getState().activeListId).toBe(copyId);
  });
});

describe('preferences', () => {
  it('keeps nothing sensitive without consent', () => {
    const s = createAppStore(memoryStorage());
    s.getState().setPrefs({ ...DEFAULT_PREFS, allergens: ['milk'], consentHealth: false });
    expect(s.getState().prefs.allergens).toEqual([]);
  });

  it('drops halal without its own consent', () => {
    const s = createAppStore(memoryStorage());
    s.getState().setPrefs({
      ...DEFAULT_PREFS,
      consentHealth: true,
      diet: { ...DEFAULT_PREFS.diet, halal: true, vegan: true },
      consentHalal: false,
    });
    expect(s.getState().prefs.diet).toMatchObject({ halal: false, vegan: true });
  });
});

describe('persistence', () => {
  it('saves to storage and loads back in a new session', async () => {
    const storage = memoryStorage();
    const first = createAppStore(storage);
    await flush();
    first.getState().addProduct(pasta, 2, 0.85);
    first.getState().setBudget(45);
    first.getState().createList('Party');
    await flush();

    expect(storage.data.get(STORE_KEY)).toContain('Pasta');

    const second = createAppStore(storage);
    await flush();
    expect(second.getState().hydrated).toBe(true);
    expect(second.getState().basket[0]).toMatchObject({ name: 'Pasta', qty: 2, price: 0.85 });
    expect(second.getState().budget).toBe(45);
    expect(second.getState().lists[0].name).toBe('Party');
  });

  it('does not store functions or the loading flag', async () => {
    const storage = memoryStorage();
    const s = createAppStore(storage);
    s.getState().setBudget(10);
    await flush();
    const saved = JSON.parse(storage.data.get(STORE_KEY)!).state;
    expect(saved.hydrated).toBeUndefined();
    expect(saved.addProduct).toBeUndefined();
    expect(saved.budget).toBe(10);
  });

  it('deleting all data clears it from storage too', async () => {
    const storage = memoryStorage();
    const s = createAppStore(storage);
    s.getState().addProduct(pasta);
    s.getState().deleteAllData();
    await flush();
    const saved = JSON.parse(storage.data.get(STORE_KEY)!).state;
    expect(saved.basket).toEqual([]);
  });
});
