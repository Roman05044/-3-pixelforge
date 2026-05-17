/**
 * Глобальне Zustand-сховище для керування станом графічного полотна (Canvas).
 * 
 * Основні процеси у файлі:
 * 1. Збереження геометричних розмірів та фону активного проєкту.
 * 2. Робота з ієрархією шарів (додавання, видалення, групування, зміна прозорості, змішування та сортування).
 * 3. Логування історії дій користувача (Undo / Redo) з обмеженням розміру стеку (maxHistory).
 * 4. Автоматична серіалізація та синхронізація стану полотна в `localStorage` під ключем `pf_canvas_json`.
 * 5. Взаємодія з Fabric.js об'єктами через посилання на екземпляр `fabricCanvas`.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { LayerData, BlendMode, HistoryEntry } from '../types/canvas';

interface CanvasState {
  projectName: string;
  canvasWidth: number;
  canvasHeight: number;
  backgroundColor: string;
  zoom: number;

  layers: LayerData[];
  activeLayerId: string | null;
  selectedObjectIds: string[];

  history: HistoryEntry[];
  historyIndex: number;
  maxHistory: number;

  fabricCanvas: any | null;

  setProjectName: (name: string) => void;
  setCanvasSize: (width: number, height: number) => void;
  setBackgroundColor: (color: string) => void;
  setZoom: (zoom: number) => void;
  setFabricCanvas: (canvas: any) => void;

  addLayer: (layer: LayerData) => void;
  removeLayer: (id: string) => void;
  updateLayer: (id: string, updates: Partial<LayerData>) => void;
  setActiveLayer: (id: string | null) => void;
  reorderLayers: (fromIndex: number, toIndex: number) => void;
  toggleLayerVisibility: (id: string) => void;
  toggleLayerLock: (id: string) => void;
  setLayerOpacity: (id: string, opacity: number) => void;
  setLayerBlendMode: (id: string, mode: BlendMode) => void;
  groupLayers: (layerIds: string[], groupName: string) => void;
  ungroupLayer: (groupId: string) => void;
  flattenLayers: () => void;

  setSelectedObjects: (ids: string[]) => void;

  pushHistory: (label: string) => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  resetCanvas: (newSettings?: Partial<Pick<CanvasState, 'projectName' | 'canvasWidth' | 'canvasHeight' | 'backgroundColor' | 'zoom'>>) => void;
}

let layerCounter = 0;

export const createLayerId = () => `layer_${Date.now()}_${layerCounter++}`;

export const useCanvasStore = create<CanvasState>()(
  persist(
    (set, get) => ({
      projectName: 'Untitled',
      canvasWidth: 1200,
      canvasHeight: 800,
      backgroundColor: '#1a1a2e',
      zoom: 1,

      layers: [],
      activeLayerId: null,
      selectedObjectIds: [],

      history: [],
      historyIndex: -1,
      maxHistory: 50,

      fabricCanvas: null,

      setProjectName: (name) => set({ projectName: name }),

      setCanvasSize: (width, height) => set({ canvasWidth: width, canvasHeight: height }),

      setBackgroundColor: (color) => set({ backgroundColor: color }),

      setZoom: (zoom) => set({ zoom: Math.max(0.1, Math.min(10, zoom)) }),

      setFabricCanvas: (canvas) => set({ fabricCanvas: canvas }),

      addLayer: (layer) => set((state) => ({
        layers: [layer, ...state.layers],
        activeLayerId: layer.id,
      })),

      removeLayer: (id) => set((state) => {
        const newLayers = state.layers.filter(l => l.id !== id);
        return {
          layers: newLayers,
          activeLayerId: state.activeLayerId === id
            ? newLayers[0]?.id || null
            : state.activeLayerId,
        };
      }),

      updateLayer: (id, updates) => set((state) => ({
        layers: state.layers.map(l => l.id === id ? { ...l, ...updates } : l),
      })),

      setActiveLayer: (id) => set({ activeLayerId: id }),

      reorderLayers: (fromIndex, toIndex) => set((state) => {
        const newLayers = [...state.layers];
        const [moved] = newLayers.splice(fromIndex, 1);
        newLayers.splice(toIndex, 0, moved);
        return { layers: newLayers };
      }),

      toggleLayerVisibility: (id) => set((state) => ({
        layers: state.layers.map(l =>
          l.id === id ? { ...l, visible: !l.visible } : l
        ),
      })),

      toggleLayerLock: (id) => set((state) => ({
        layers: state.layers.map(l =>
          l.id === id ? { ...l, locked: !l.locked } : l
        ),
      })),

      setLayerOpacity: (id, opacity) => set((state) => ({
        layers: state.layers.map(l =>
          l.id === id ? { ...l, opacity: Math.max(0, Math.min(1, opacity)) } : l
        ),
      })),

      setLayerBlendMode: (id, mode) => set((state) => ({
        layers: state.layers.map(l =>
          l.id === id ? { ...l, blendMode: mode } : l
        ),
      })),

      groupLayers: (layerIds, groupName) => set((state) => {
        const layersToGroup = state.layers.filter(l => layerIds.includes(l.id));
        if (layersToGroup.length < 2) return state;

        const groupLayer: LayerData = {
          id: createLayerId(),
          name: groupName,
          type: 'group',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'source-over',
          objects: [],
          children: layersToGroup,
        };

        const insertIndex = Math.min(
          ...layerIds.map(id => state.layers.findIndex(l => l.id === id))
        );

        const remainingLayers = state.layers.filter(l => !layerIds.includes(l.id));
        remainingLayers.splice(insertIndex, 0, groupLayer);

        return {
          layers: remainingLayers,
          activeLayerId: groupLayer.id,
        };
      }),

      ungroupLayer: (groupId) => set((state) => {
        const groupIndex = state.layers.findIndex(l => l.id === groupId);
        if (groupIndex === -1) return state;

        const group = state.layers[groupIndex];
        if (group.type !== 'group' || !group.children) return state;

        const newLayers = [...state.layers];
        newLayers.splice(groupIndex, 1, ...group.children);

        return { layers: newLayers, activeLayerId: group.children[0]?.id || null };
      }),

      flattenLayers: () => set((state) => {
        const flatLayer: LayerData = {
          id: createLayerId(),
          name: 'Flattened',
          type: 'raster',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'source-over',
          objects: state.layers.flatMap(l => l.objects),
        };
        return { layers: [flatLayer], activeLayerId: flatLayer.id };
      }),

      setSelectedObjects: (ids) => set({ selectedObjectIds: ids }),

      pushHistory: (label) => {
        try {
          const state = get();
          const canvas = state.fabricCanvas;
          if (!canvas) return;

          const canvasJSONStr = JSON.stringify(canvas.toJSON(['id', 'selectable', 'evented']));
          const entry: HistoryEntry = {
            id: `hist_${Date.now()}`,
            timestamp: Date.now(),
            label,
            canvasJSON: canvasJSONStr,
            layers: JSON.parse(JSON.stringify(state.layers)),
          };

          const newHistory = state.history.slice(0, state.historyIndex + 1);
          newHistory.push(entry);

          if (newHistory.length > state.maxHistory) {
            newHistory.shift();
          }

          set({
            history: newHistory,
            historyIndex: newHistory.length - 1,
          });

          localStorage.setItem('pf_canvas_json', canvasJSONStr);
        } catch (err) {
          console.warn('pushHistory error:', err);
        }
      },

      undo: () => {
        try {
          const state = get();
          if (state.historyIndex <= 0) return;

          const newIndex = state.historyIndex - 1;
          const entry = state.history[newIndex];
          const canvas = state.fabricCanvas;

          if (canvas && entry) {
            canvas.isRestoring = true;
            canvas.loadFromJSON(JSON.parse(entry.canvasJSON)).then(() => {
              canvas.isRestoring = false;
              canvas.renderAll();
              localStorage.setItem('pf_canvas_json', entry.canvasJSON);
            }).catch((err: any) => {
              canvas.isRestoring = false;
              console.warn('undo load error:', err);
            });
            set({
              historyIndex: newIndex,
              layers: JSON.parse(JSON.stringify(entry.layers))
            });
          }
        } catch (err) {
          console.warn('undo error:', err);
        }
      },

      redo: () => {
        try {
          const state = get();
          if (state.historyIndex >= state.history.length - 1) return;

          const newIndex = state.historyIndex + 1;
          const entry = state.history[newIndex];
          const canvas = state.fabricCanvas;

          if (canvas && entry) {
            canvas.isRestoring = true;
            canvas.loadFromJSON(JSON.parse(entry.canvasJSON)).then(() => {
              canvas.isRestoring = false;
              canvas.renderAll();
              localStorage.setItem('pf_canvas_json', entry.canvasJSON);
            }).catch((err: any) => {
              canvas.isRestoring = false;
              console.warn('redo load error:', err);
            });
            set({
              historyIndex: newIndex,
              layers: JSON.parse(JSON.stringify(entry.layers))
            });
          }
        } catch (err) {
          console.warn('redo error:', err);
        }
      },

      canUndo: () => get().historyIndex > 0,
      canRedo: () => get().historyIndex < get().history.length - 1,

      resetCanvas: (newSettings) => {
        set({
          projectName: newSettings?.projectName ?? 'Untitled',
          canvasWidth: newSettings?.canvasWidth ?? 1200,
          canvasHeight: newSettings?.canvasHeight ?? 800,
          backgroundColor: newSettings?.backgroundColor ?? '#1a1a2e',
          zoom: newSettings?.zoom ?? 1,
          layers: [],
          activeLayerId: null,
          selectedObjectIds: [],
          history: [],
          historyIndex: -1,
        });
        localStorage.removeItem('pf_canvas_json');
      },
    }),
    {
      name: 'pixelforge-canvas',
      partialize: (state) => ({
        projectName: state.projectName,
        canvasWidth: state.canvasWidth,
        canvasHeight: state.canvasHeight,
        backgroundColor: state.backgroundColor,
        zoom: state.zoom,
        layers: state.layers,
        activeLayerId: state.activeLayerId,
        selectedObjectIds: state.selectedObjectIds,
      }),
    }
  )
);
