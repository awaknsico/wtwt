import { create } from 'zustand';
import type { CatalogFilters } from '@/api/catalog';

type FilterKey = keyof Omit<CatalogFilters, 'page' | 'limit'>;

interface CatalogState {
  filters: CatalogFilters;
  setFilter: (key: FilterKey, value: string | undefined) => void;
  setFilters: (filters: Partial<CatalogFilters>) => void;
  resetFilters: () => void;
}

const initialFilters: CatalogFilters = {
  search: '',
  format: undefined,
  genre: undefined,
  mood: undefined,
  country: undefined,
  language: undefined,
  era: undefined,
};

export const useCatalogStore = create<CatalogState>((set) => ({
  filters: initialFilters,

  setFilter: (key, value) =>
    set((state) => ({
      filters: {
        ...state.filters,
        [key]: value || undefined,
      },
    })),

  setFilters: (next) =>
    set((state) => ({
      filters: {
        ...state.filters,
        ...next,
      },
    })),

  resetFilters: () => set({ filters: initialFilters }),
}));
