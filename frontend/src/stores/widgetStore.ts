import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { WidgetId, WidgetData, DragState, WidgetPosition } from '../types/puzzle';
import { PUZZLE_SIZE, PUZZLE_SNAP_THRESHOLD } from '../types/puzzle';


/** Clamping — не дати пазлу вийти за екран */
function clampPos(x: number, y: number): WidgetPosition {
  const maxX = window.innerWidth - 60;
  const maxY = window.innerHeight - 40;
  return { x: Math.max(0, Math.min(x, maxX)), y: Math.max(40, Math.min(y, maxY)) };
}

interface WidgetState {
  widgets: Record<WidgetId, WidgetData>;
  /** Порядок z-index — останній = найвищий */
  zOrder: WidgetId[];
  dragState: DragState & { hasDetached?: boolean };

  toggleCollapse: (id: WidgetId) => void;
  toggleVisibility: (id: WidgetId) => void;
  startDrag: (id: WidgetId, mouseX: number, mouseY: number) => void;
  updateDrag: (mouseX: number, mouseY: number) => void;
  endDrag: () => void;
  setWidgetPosition: (id: WidgetId, pos: WidgetPosition) => void;
  bringToFront: (id: WidgetId) => void;
  /** Отримати всі ID, приєднані до поточного (рекурсивно) */
  getAllDescendants: (id: WidgetId) => WidgetId[];
  /** Отримати кореневий віджет цієї башти */
  getRoot: (id: WidgetId) => WidgetId;
  resetWidgets: () => void;
}

const getInitialWidgets = (): Record<WidgetId, WidgetData> => {
  const isClient = typeof window !== 'undefined';
  const screenW = isClient ? window.innerWidth : 1200;
  const screenH = isClient ? window.innerHeight : 800;
  const centerX = screenW / 2;
  const centerY = screenH / 2;

  return {
    tools: {
      id: 'tools', title: 'Інструменти', icon: '🖌',
      position: { x: centerX - 310, y: centerY - 90 },
      isCollapsed: true, isVisible: true,
      snapParent: null, snapSide: null,
      width: 200,
    },
    colors: {
      id: 'colors', title: 'Кольори', icon: '🎨',
      position: { x: centerX - 100, y: centerY - 90 },
      isCollapsed: true, isVisible: true,
      snapParent: null, snapSide: null,
      width: 200,
    },
    props: {
      id: 'props', title: 'Властивості', icon: '⚙',
      position: { x: centerX + 110, y: centerY - 90 },
      isCollapsed: true, isVisible: true,
      snapParent: null, snapSide: null,
      width: 200,
    },
    layers: {
      id: 'layers', title: 'Шари', icon: '📋',
      position: { x: centerX - 310, y: centerY + 40 },
      isCollapsed: true, isVisible: true,
      snapParent: null, snapSide: null,
      width: 210,
    },
    actions: {
      id: 'actions', title: 'Дії', icon: '🔧',
      position: { x: centerX - 100, y: centerY + 40 },
      isCollapsed: true, isVisible: true,
      snapParent: null, snapSide: null,
      width: 210,
    },
    filters: {
      id: 'filters', title: 'Фільтри', icon: '🎛',
      position: { x: centerX + 110, y: centerY + 40 },
      isCollapsed: true, isVisible: true,
      snapParent: null, snapSide: null,
      width: 210,
    },
    collections: {
      id: 'collections', title: 'Колекції', icon: '📦',
      position: { x: centerX - 100, y: centerY + 170 },
      isCollapsed: true, isVisible: true,
      snapParent: null, snapSide: null,
      width: 210,
    },
  };
};

const DEFAULT_WIDGETS = getInitialWidgets();

export const useWidgetStore = create<WidgetState>()(
  persist(
    (set, get) => ({
      widgets: { ...DEFAULT_WIDGETS },
      zOrder: ['tools', 'colors', 'props', 'layers', 'actions', 'filters', 'collections'],
      dragState: {
        isDragging: false, widgetId: null,
        startPos: { x: 0, y: 0 }, currentPos: { x: 0, y: 0 },
        offsetX: 0, offsetY: 0,
        snapTarget: null, snapSide: null,
        hasDetached: false,
      },

  getRoot: (id) => {
    let currentId = id;
    let widgets = get().widgets;
    while (widgets[currentId]?.snapParent) {
      currentId = widgets[currentId].snapParent as WidgetId;
    }
    return currentId;
  },

  getAllDescendants: (id) => {
    const widgets = get().widgets;
    const result: WidgetId[] = [];
    for (const w of Object.values(widgets)) {
      if (w.snapParent === id) {
        result.push(w.id);
        result.push(...get().getAllDescendants(w.id));
      }
    }
    return result;
  },

  toggleCollapse: (id) => {
    const state = get();
    const widget = state.widgets[id];
    if (!widget) return;
    const wasCollapsed = widget.isCollapsed;
    const newCollapsed = !wasCollapsed;

    // Оновити цей віджет
    const updated = { ...state.widgets };
    updated[id] = { ...widget, isCollapsed: newCollapsed };

    // Якщо розгортаємо — зсунути дітей нижче; якщо згортаємо — підтягнути
    // Дізнатись різницю висот через setTimeout (DOM)
    set({ widgets: updated });

    // Після рендеру зсунути дітей
    requestAnimationFrame(() => {
      const w = get().widgets;
      const updW = { ...w };
      
      function updatePosRec(parentId: WidgetId) {
        const parent = updW[parentId];
        const children = Object.values(updW).filter(cw => cw.snapParent === parentId);
        const pEl = document.querySelector(`[data-widget-id="${parentId}"]`);
        const pH = pEl?.getBoundingClientRect().height || PUZZLE_SIZE;
        const pW = pEl?.getBoundingClientRect().width || parent.width || 200;

        for (const child of children) {
          if (child.snapSide === 'bottom') {
            const snapPos = clampPos(parent.position.x, parent.position.y + pH - 2);
            updW[child.id] = { ...child, position: snapPos };
          } else if (child.snapSide === 'right') {
            const snapPos = clampPos(parent.position.x + pW + 4, parent.position.y);
            updW[child.id] = { ...child, position: snapPos };
          }
          updatePosRec(child.id);
        }
      }

      updatePosRec(id);
      set({ widgets: updW });
    });
  },

  toggleVisibility: (id) => set((s) => ({
    widgets: { ...s.widgets, [id]: { ...s.widgets[id], isVisible: !s.widgets[id].isVisible } },
  })),

  startDrag: (id, mouseX, mouseY) => {
    const state = get();
    const widget = state.widgets[id];
    if (!widget) return;

    // Не від'єднуємо відразу! Чекаємо переміщення (Threshold)
    set({
      dragState: {
        isDragging: true, widgetId: id,
        startPos: { ...widget.position },
        currentPos: { x: mouseX, y: mouseY },
        offsetX: mouseX - widget.position.x,
        offsetY: mouseY - widget.position.y,
        snapTarget: null, snapSide: null,
        hasDetached: false,
      },
    });
  },

  updateDrag: (mouseX, mouseY) => {
    const state = get();
    if (!state.dragState.isDragging || !state.dragState.widgetId) return;

    const draggedId = state.dragState.widgetId;
    let hasDetached = state.dragState.hasDetached;
    let updated = { ...state.widgets };

    const rawX = mouseX - state.dragState.offsetX;
    const rawY = mouseY - state.dragState.offsetY;
    const pos = clampPos(rawX, rawY);
    
    // Перевірка threshold
    if (!hasDetached) {
      const dxInit = mouseX - state.dragState.currentPos.x;
      const dyInit = mouseY - state.dragState.currentPos.y;
      if (Math.sqrt(dxInit * dxInit + dyInit * dyInit) > 5) {
        hasDetached = true;
        if (updated[draggedId].snapParent) {
          updated[draggedId] = { ...updated[draggedId], snapParent: null, snapSide: null };
        }
      } else {
        return; // Ще не тягнемо по-справжньому
      }
    }

    const dx = pos.x - updated[draggedId].position.x;
    const dy = pos.y - updated[draggedId].position.y;

    // Рухати також всіх дітей (башту)
    const allMoving = [draggedId, ...state.getAllDescendants(draggedId)];

    for (const id of allMoving) {
      const cp = updated[id].position;
      updated[id] = { ...updated[id], position: clampPos(cp.x + dx, cp.y + dy) };
    }

    // Snap detection
    let snapTarget: WidgetId | null = null;
    let snapSide: 'bottom' | 'right' | 'top' | 'left' | null = null;
    let minDist = PUZZLE_SNAP_THRESHOLD;

    for (const w of Object.values(updated)) {
      if (allMoving.includes(w.id) || !w.isVisible) continue;

      const hasBottomChild = Object.values(updated).some(cw => cw.snapParent === w.id && cw.snapSide === 'bottom');
      const hasRightChild = Object.values(updated).some(cw => cw.snapParent === w.id && cw.snapSide === 'right');
      
      const tEl = document.querySelector(`[data-widget-id="${w.id}"]`);
      if (!tEl) continue;
      const tH = tEl.getBoundingClientRect().height;
      const tW = tEl.getBoundingClientRect().width;
      
      const dEl = document.querySelector(`[data-widget-id="${draggedId}"]`);
      const dH = dEl?.getBoundingClientRect().height || PUZZLE_SIZE;
      const dW = dEl?.getBoundingClientRect().width || 200;

      // Приєднання А до Б знизу (А під Б)
      if (!hasBottomChild) {
        const bDist = Math.sqrt(Math.pow(pos.x - w.position.x, 2) + Math.pow(pos.y - (w.position.y + tH), 2));
        if (bDist < minDist) { minDist = bDist; snapTarget = w.id; snapSide = 'bottom'; }
      }

      // Приєднання А до Б справа (А збоку Б)
      if (!hasRightChild) {
        const rDist = Math.sqrt(Math.pow(pos.x - (w.position.x + tW + 4), 2) + Math.pow(pos.y - w.position.y, 2));
        if (rDist < minDist) { minDist = rDist; snapTarget = w.id; snapSide = 'right'; }
      }
      
      // Приєднання А до Б ЗВЕРХУ (Б під А, тобто Б стає дитиною А)
      // Тільки якщо в А (драгнутого) немає нижньої дитини!
      const draggedHasBottomChild = Object.values(updated).some(cw => cw.snapParent === draggedId && cw.snapSide === 'bottom');
      if (!draggedHasBottomChild && !w.snapParent) {
        // Відстань від низу А до верху Б
        const topDist = Math.sqrt(Math.pow(pos.x - w.position.x, 2) + Math.pow((pos.y + dH) - w.position.y, 2));
        if (topDist < minDist) { minDist = topDist; snapTarget = w.id; snapSide = 'top'; }
      }
      
      // Приєднання А до Б ЗЛІВА (Б збоку від А, тобто Б стає правою дитиною А)
      const draggedHasRightChild = Object.values(updated).some(cw => cw.snapParent === draggedId && cw.snapSide === 'right');
      if (!draggedHasRightChild && !w.snapParent) {
        const leftDist = Math.sqrt(Math.pow((pos.x + dW + 4) - w.position.x, 2) + Math.pow(pos.y - w.position.y, 2));
        if (leftDist < minDist) { minDist = leftDist; snapTarget = w.id; snapSide = 'left'; }
      }
    }

    set({
      widgets: updated,
      dragState: { ...state.dragState, currentPos: { x: mouseX, y: mouseY }, snapTarget, snapSide, hasDetached },
    });
  },

  endDrag: () => {
    const state = get();
    const { dragState } = state;
    if (!dragState.isDragging || !dragState.widgetId) {
      set({ dragState: { ...state.dragState, isDragging: false, widgetId: null, hasDetached: false } });
      return;
    }

    const draggedId = dragState.widgetId;
    const updated = { ...state.widgets };

    // Якщо ми так і не відірвали віджет (клік або даблклік), нічого не змінюємо в дереві
    if (dragState.hasDetached && dragState.snapTarget && dragState.snapSide) {
      const targetId = dragState.snapTarget;
      const target = updated[targetId];
      if (target) {
        const tEl = document.querySelector(`[data-widget-id="${targetId}"]`);
        const tH = tEl?.getBoundingClientRect().height || PUZZLE_SIZE;
        const tW = tEl?.getBoundingClientRect().width || target.width || 200;
        
        const dEl = document.querySelector(`[data-widget-id="${draggedId}"]`);
        const dH = dEl?.getBoundingClientRect().height || PUZZLE_SIZE;
        const dW = dEl?.getBoundingClientRect().width || updated[draggedId].width || 200;

        if (dragState.snapSide === 'bottom') {
          const snapPos = clampPos(target.position.x, target.position.y + tH - 2);
          updated[draggedId] = { ...updated[draggedId], position: snapPos, snapParent: targetId, snapSide: 'bottom' };
        } else if (dragState.snapSide === 'right') {
          const snapPos = clampPos(target.position.x + tW + 4, target.position.y);
          updated[draggedId] = { ...updated[draggedId], position: snapPos, snapParent: targetId, snapSide: 'right' };
        } else if (dragState.snapSide === 'top') {
          // Ціль стає дитиною перетягуваного
          const snapPos = clampPos(updated[draggedId].position.x, updated[draggedId].position.y + dH - 2);
          updated[targetId] = { ...updated[targetId], position: snapPos, snapParent: draggedId, snapSide: 'bottom' };
        } else if (dragState.snapSide === 'left') {
          // Ціль стає дитиною перетягуваного справа
          const snapPos = clampPos(updated[draggedId].position.x + dW + 4, updated[draggedId].position.y);
          updated[targetId] = { ...updated[targetId], position: snapPos, snapParent: draggedId, snapSide: 'right' };
        }

        // Перераховуємо позиції всього дерева після зміни
        const rootId = get().getRoot((dragState.snapSide as any) === 'top' || (dragState.snapSide as any) === 'left' ? draggedId : targetId);
        function updatePosRec(parentId: WidgetId) {
          const parent = updated[parentId];
          const children = Object.values(updated).filter(cw => cw.snapParent === parentId);
          const pEl = document.querySelector(`[data-widget-id="${parentId}"]`);
          const pH = pEl?.getBoundingClientRect().height || PUZZLE_SIZE;
          const pW = pEl?.getBoundingClientRect().width || parent.width || 200;

          for (const child of children) {
            if (child.snapSide === 'bottom') {
              const sp = clampPos(parent.position.x, parent.position.y + pH - 2);
              updated[child.id] = { ...child, position: sp };
            } else if (child.snapSide === 'right') {
              const sp = clampPos(parent.position.x + pW + 4, parent.position.y);
              updated[child.id] = { ...child, position: sp };
            }
            updatePosRec(child.id);
          }
        }
        updatePosRec(rootId);
      }
    }

    set({
      widgets: updated,
      dragState: {
        isDragging: false, widgetId: null,
        startPos: { x: 0, y: 0 }, currentPos: { x: 0, y: 0 },
        offsetX: 0, offsetY: 0, snapTarget: null, snapSide: null,
      },
    });
  },

  setWidgetPosition: (id, pos) => set((s) => ({
    widgets: { ...s.widgets, [id]: { ...s.widgets[id], position: clampPos(pos.x, pos.y) } },
  })),
  bringToFront: (id) => {
    const rootId = get().getRoot(id);
    const tower = [rootId, ...get().getAllDescendants(rootId)];
    set((s) => {
      const newZOrder = s.zOrder.filter(w => !tower.includes(w));
      return { zOrder: [...newZOrder, ...tower] };
    });
  },
  resetWidgets: () => {
    localStorage.removeItem('pixelforge-widgets');
    set({
      widgets: getInitialWidgets(),
      zOrder: ['tools', 'colors', 'props', 'layers', 'actions', 'filters', 'collections'],
      dragState: {
        isDragging: false, widgetId: null,
        startPos: { x: 0, y: 0 }, currentPos: { x: 0, y: 0 },
        offsetX: 0, offsetY: 0,
        snapTarget: null, snapSide: null,
        hasDetached: false,
      }
    });
  },
  }),
  {
    name: 'pixelforge-widgets',
    partialize: (state) => ({
      widgets: state.widgets,
      zOrder: state.zOrder,
    }),
  }
 )
);
