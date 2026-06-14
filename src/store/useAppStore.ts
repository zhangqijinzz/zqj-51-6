import { create } from 'zustand';
import type { AppState, StallItem, Product, DiscountRule, Scene, SimulationResult, ActiveTab } from '@/types';
import { defaultProducts } from '@/data/products';
import { defaultDiscountRules, defaultStallItems } from '@/data/materials';
import { scenes } from '@/data/scenes';
import type { ShareSnapshot } from '@/services/ShareService';

const STORAGE_KEY = 'stall-simulator-state';

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    const state = data.state || data;
    const scene = scenes.find((s) => s.id === state.selectedSceneId) || scenes[0];
    return {
      stallItems: state.stallItems || defaultStallItems,
      products: state.products || defaultProducts,
      discountRules: state.discountRules || defaultDiscountRules,
      selectedScene: scene,
      simulationHours: state.simulationHours ?? 4,
    };
  } catch (e) {
    console.error('Failed to load persisted state', e);
    return null;
  }
}

const persisted = loadPersistedState();

let saveTimeout: number | null = null;

function debouncedSave(state: AppState) {
  if (saveTimeout) {
    clearTimeout(saveTimeout);
  }
  saveTimeout = window.setTimeout(() => {
    const data = {
      stallItems: state.stallItems,
      products: state.products,
      discountRules: state.discountRules,
      selectedSceneId: state.selectedScene?.id,
      simulationHours: state.simulationHours,
    };
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        state: data,
        timestamp: Date.now(),
        version: 1,
      })
    );
  }, 100);
}

export const useAppStore = create<AppState>()((set, get) => ({
  activeTab: 'setup',
  stallItems: persisted?.stallItems || defaultStallItems,
  products: persisted?.products || defaultProducts,
  discountRules: persisted?.discountRules || defaultDiscountRules,
  selectedScene: persisted?.selectedScene || scenes[0],
  simulationResults: [],
  isSimulating: false,
  simulationHours: persisted?.simulationHours ?? 4,
  selectedItemId: null,
  isReadOnly: false,
  sharedSnapshot: null,

  setActiveTab: (tab: ActiveTab) => set({ activeTab: tab }),
  setSelectedItemId: (id: string | null) => set({ selectedItemId: id }),

  addStallItem: (item: StallItem) =>
    set((state) => ({
      stallItems: [...state.stallItems, item],
      selectedItemId: item.id,
    })),

  updateStallItem: (id: string, updates: Partial<StallItem>) =>
    set((state) => ({
      stallItems: state.stallItems.map((item) =>
        item.id === id ? { ...item, ...updates } : item
      ),
    })),

  removeStallItem: (id: string) =>
    set((state) => ({
      stallItems: state.stallItems.filter((item) => item.id !== id),
      selectedItemId: state.selectedItemId === id ? null : state.selectedItemId,
    })),

  clearStallItems: () => set({ stallItems: [], selectedItemId: null }),

  updateProduct: (id: string, updates: Partial<Product>) =>
    set((state) => ({
      products: state.products.map((p) =>
        p.id === id ? { ...p, ...updates } : p
      ),
    })),

  addDiscountRule: (rule: DiscountRule) =>
    set((state) => ({
      discountRules: [...state.discountRules, rule],
    })),

  updateDiscountRule: (id: string, updates: Partial<DiscountRule>) =>
    set((state) => ({
      discountRules: state.discountRules.map((r) =>
        r.id === id ? { ...r, ...updates } : r
      ),
    })),

  removeDiscountRule: (id: string) =>
    set((state) => ({
      discountRules: state.discountRules.filter((r) => r.id !== id),
    })),

  setSelectedScene: (scene: Scene | null) => set({ selectedScene: scene }),

  setSimulationHours: (hours: number) => set({ simulationHours: hours }),

  setSimulating: (val: boolean) => set({ isSimulating: val }),

  addSimulationResult: (result: SimulationResult) =>
    set((state) => ({
      simulationResults: [...state.simulationResults, result],
    })),

  clearSimulationResults: () => set({ simulationResults: [] }),

  resetAll: () => {
    localStorage.removeItem(STORAGE_KEY);
    if (saveTimeout) {
      clearTimeout(saveTimeout);
      saveTimeout = null;
    }
    set({
      stallItems: defaultStallItems,
      products: defaultProducts,
      discountRules: defaultDiscountRules,
      selectedScene: scenes[0],
      simulationResults: [],
      isSimulating: false,
      simulationHours: 4,
      selectedItemId: null,
      activeTab: 'setup',
    });
  },

  saveToLocalStorage: () => {
    const state = get();
    const data = {
      stallItems: state.stallItems,
      products: state.products,
      discountRules: state.discountRules,
      selectedSceneId: state.selectedScene?.id,
      simulationHours: state.simulationHours,
    };
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        state: data,
        timestamp: Date.now(),
        version: 1,
      })
    );
  },

  loadFromLocalStorage: () => {
    const loaded = loadPersistedState();
    if (loaded) {
      set(loaded);
    }
  },

  setReadOnly: (val: boolean) => set({ isReadOnly: val }),

  setSharedSnapshot: (snapshot: ShareSnapshot | null) => set({ sharedSnapshot: snapshot }),

  loadFromSnapshot: (snapshot: ShareSnapshot) => {
    const scene = scenes.find((s) => s.id === snapshot.selectedSceneId) || scenes[0];
    set({
      stallItems: snapshot.stallItems,
      products: snapshot.products,
      discountRules: snapshot.discountRules,
      selectedScene: scene,
      simulationHours: snapshot.simulationHours,
      simulationResults: [],
      isSimulating: false,
      selectedItemId: null,
      activeTab: 'setup',
      sharedSnapshot: snapshot,
    });
  },

  copySnapshotAsOwn: () => {
    const state = get();
    const snapshot = state.sharedSnapshot;
    if (!snapshot) return;

    const regenerateId = (id: string) => `${id}-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;

    const newStallItems = snapshot.stallItems.map((item) => ({
      ...item,
      id: regenerateId(item.id),
    }));

    const productIdMap: Record<string, string> = {};
    const newProducts = snapshot.products.map((product) => {
      const newId = regenerateId(product.id);
      productIdMap[product.id] = newId;
      return { ...product, id: newId };
    });

    const updatedStallItems = newStallItems.map((item) => {
      if (item.productId && productIdMap[item.productId]) {
        return { ...item, productId: productIdMap[item.productId] };
      }
      return item;
    });

    const newDiscountRules = snapshot.discountRules.map((rule) => ({
      ...rule,
      id: regenerateId(rule.id),
    }));

    const scene = scenes.find((s) => s.id === snapshot.selectedSceneId) || scenes[0];

    set({
      stallItems: updatedStallItems,
      products: newProducts,
      discountRules: newDiscountRules,
      selectedScene: scene,
      simulationHours: snapshot.simulationHours,
      simulationResults: [],
      isSimulating: false,
      selectedItemId: null,
      activeTab: 'setup',
      isReadOnly: false,
      sharedSnapshot: null,
    });

    setTimeout(() => {
      const currentState = get();
      const data = {
        stallItems: currentState.stallItems,
        products: currentState.products,
        discountRules: currentState.discountRules,
        selectedSceneId: currentState.selectedScene?.id,
        simulationHours: currentState.simulationHours,
      };
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          state: data,
          timestamp: Date.now(),
          version: 1,
        })
      );
    }, 200);
  },
}));

useAppStore.subscribe((state) => {
  debouncedSave(state);
});

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    if (saveTimeout) {
      clearTimeout(saveTimeout);
    }
    const state = useAppStore.getState();
    const data = {
      stallItems: state.stallItems,
      products: state.products,
      discountRules: state.discountRules,
      selectedSceneId: state.selectedScene?.id,
      simulationHours: state.simulationHours,
    };
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        state: data,
        timestamp: Date.now(),
        version: 1,
      })
    );
  });
}
