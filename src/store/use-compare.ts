import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface CompareItem {
  id: string;
  name: string;
  slug: string;
  price: number;
  image: string;
  brand?: string | null;
}

export const MAX_COMPARE_ITEMS = 3;

interface CompareState {
  items: CompareItem[];
  toggle: (item: CompareItem) => "added" | "removed" | "full";
  remove: (id: string) => void;
  clear: () => void;
  isSelected: (id: string) => boolean;
}

export const useCompare = create<CompareState>()(
  persist(
    (set, get) => ({
      items: [],
      toggle: (item) => {
        const current = get().items;
        const exists = current.some((existing) => existing.id === item.id);
        if (exists) {
          set({ items: current.filter((existing) => existing.id !== item.id) });
          return "removed";
        }
        if (current.length >= MAX_COMPARE_ITEMS) {
          return "full";
        }
        set({ items: [...current, item] });
        return "added";
      },
      remove: (id) => set({ items: get().items.filter((item) => item.id !== id) }),
      clear: () => set({ items: [] }),
      isSelected: (id) => get().items.some((item) => item.id === id),
    }),
    {
      name: "shopora-compare",
      partialize: (state) => ({ items: state.items }),
    }
  )
);
