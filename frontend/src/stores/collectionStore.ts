import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CollectionItem } from '../types/collection';

interface CollectionState {
  collections: CollectionItem[];
  isLoading: boolean;
  isPanelOpen: boolean;
  searchQuery: string;
  selectedTag: string | null;

  setCollections: (collections: CollectionItem[]) => void;
  addCollection: (collection: CollectionItem) => void;
  removeCollection: (id: string) => void;
  updateCollection: (id: string, updates: Partial<CollectionItem>) => void;
  setLoading: (loading: boolean) => void;
  togglePanel: () => void;
  setSearchQuery: (query: string) => void;
  setSelectedTag: (tag: string | null) => void;
}

export const useCollectionStore = create<CollectionState>()(
  persist(
    (set) => ({
      collections: [],
      isLoading: false,
      isPanelOpen: false,
      searchQuery: '',
      selectedTag: null,

      setCollections: (collections) => set({ collections }),

      addCollection: (collection) => set((state) => ({
        collections: [collection, ...state.collections],
      })),

      removeCollection: (id) => set((state) => ({
        collections: state.collections.filter(c => c._id !== id),
      })),

      updateCollection: (id, updates) => set((state) => ({
        collections: state.collections.map(c =>
          c._id === id ? { ...c, ...updates } : c
        ),
      })),

      setLoading: (isLoading) => set({ isLoading }),
      togglePanel: () => set((state) => ({ isPanelOpen: !state.isPanelOpen })),
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      setSelectedTag: (selectedTag) => set({ selectedTag }),
    }),
    {
      name: 'pixelforge-collections',
      partialize: (state) => ({
        collections: state.collections,
      }),
    }
  )
);
