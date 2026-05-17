import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PuzzlePieceData, PuzzleGroup, PuzzleDragState, PuzzlePosition } from '../types/puzzle';
import { TOOL_DEFINITIONS } from '../types/tools';
import { PUZZLE_SIZE, PUZZLE_SNAP_THRESHOLD } from '../types/puzzle';

interface PuzzleState {
  pieces: PuzzlePieceData[];
  groups: PuzzleGroup[];
  dragState: PuzzleDragState;

  // Actions
  initializePuzzles: () => void;
  startDrag: (pieceId: string, fromBottom: boolean) => void;
  updateDragPosition: (position: PuzzlePosition) => void;
  endDrag: () => void;
  movePiece: (pieceId: string, position: PuzzlePosition) => void;
  snapPieces: (targetId: string, draggedIds: string[], side: 'top' | 'bottom') => void;
  detachPiece: (pieceId: string, fromBottom: boolean) => void;
  resetPuzzles: () => void;
}

const INITIAL_OFFSET_X = 8;
const INITIAL_OFFSET_Y = 8;

export const usePuzzleStore = create<PuzzleState>()(
  persist(
    (set, get) => ({
      pieces: [],
  groups: [],
  dragState: {
    isDragging: false,
    draggedPieceId: null,
    draggedGroupPieces: [],
    startPosition: { x: 0, y: 0 },
    currentPosition: { x: 0, y: 0 },
    snapTarget: null,
    snapSide: null,
  },

  initializePuzzles: () => {
    if (get().pieces.length > 0) return;

    // Створити пазли з усіх інструментів, згруповані за категоріями
    const categories = [...new Set(TOOL_DEFINITIONS.map(t => t.category))];
    const pieces: PuzzlePieceData[] = [];
    const groups: PuzzleGroup[] = [];

    let categoryX = INITIAL_OFFSET_X;

    categories.forEach((category) => {
      const tools = TOOL_DEFINITIONS.filter(t => t.category === category);
      const groupId = `group_${category}`;
      const groupPieceIds: string[] = [];

      tools.forEach((tool, i) => {
        const piece: PuzzlePieceData = {
          id: `puzzle_${tool.id}`,
          toolId: tool.id,
          position: {
            x: categoryX,
            y: INITIAL_OFFSET_Y + i * PUZZLE_SIZE,
          },
          groupId,
          indexInGroup: i,
        };
        pieces.push(piece);
        groupPieceIds.push(piece.id);
      });

      groups.push({
        id: groupId,
        pieces: groupPieceIds,
        position: { x: categoryX, y: INITIAL_OFFSET_Y },
        isVertical: true,
      });

      categoryX += PUZZLE_SIZE + 16;
    });

    set({ pieces, groups });
  },

  startDrag: (pieceId, fromBottom) => {
    const state = get();
    const piece = state.pieces.find(p => p.id === pieceId);
    if (!piece) return;

    let draggedPieces: string[] = [];

    if (piece.groupId) {
      const group = state.groups.find(g => g.id === piece.groupId);
      if (group) {
        const pieceIndex = group.pieces.indexOf(pieceId);
        if (fromBottom) {
          // Від'єднати тільки один пазл (знизу)
          draggedPieces = [pieceId];
        } else {
          // Від'єднати цей та всі під ним (зверху)
          draggedPieces = group.pieces.slice(pieceIndex);
        }
      }
    } else {
      draggedPieces = [pieceId];
    }

    set({
      dragState: {
        isDragging: true,
        draggedPieceId: pieceId,
        draggedGroupPieces: draggedPieces,
        startPosition: { ...piece.position },
        currentPosition: { ...piece.position },
        snapTarget: null,
        snapSide: null,
      },
    });
  },

  updateDragPosition: (position) => {
    const state = get();
    if (!state.dragState.isDragging) return;

    // Знайти найближчий пазл для snap
    let snapTarget: string | null = null;
    let snapSide: 'top' | 'bottom' | null = null;
    let minDistance = PUZZLE_SNAP_THRESHOLD;

    state.pieces.forEach(p => {
      if (state.dragState.draggedGroupPieces.includes(p.id)) return;

      // Перевірити snap знизу цільового пазла
      const bottomSnapDist = Math.sqrt(
        Math.pow(position.x - p.position.x, 2) +
        Math.pow(position.y - (p.position.y + PUZZLE_SIZE), 2)
      );

      if (bottomSnapDist < minDistance) {
        minDistance = bottomSnapDist;
        snapTarget = p.id;
        snapSide = 'bottom';
      }

      // Перевірити snap зверху цільового пазла
      const topSnapDist = Math.sqrt(
        Math.pow(position.x - p.position.x, 2) +
        Math.pow(position.y + PUZZLE_SIZE - p.position.y, 2)
      );

      if (topSnapDist < minDistance) {
        minDistance = topSnapDist;
        snapTarget = p.id;
        snapSide = 'top';
      }
    });

    set({
      dragState: {
        ...state.dragState,
        currentPosition: position,
        snapTarget,
        snapSide,
      },
    });
  },

  endDrag: () => {
    const state = get();
    const { dragState } = state;

    if (!dragState.isDragging) return;

    if (dragState.snapTarget && dragState.snapSide) {
      get().snapPieces(dragState.snapTarget, dragState.draggedGroupPieces, dragState.snapSide);
    } else {
      // Перемістити до поточної позиції
      const dx = dragState.currentPosition.x - dragState.startPosition.x;
      const dy = dragState.currentPosition.y - dragState.startPosition.y;

      set((state) => ({
        pieces: state.pieces.map(p => {
          if (dragState.draggedGroupPieces.includes(p.id)) {
            return {
              ...p,
              position: {
                x: p.position.x + dx,
                y: p.position.y + dy,
              },
              groupId: dragState.draggedGroupPieces.length > 1 ? p.groupId : null,
              indexInGroup: 0,
            };
          }
          return p;
        }),
        // Видалити від'єднані пазли з оригінальної групи
        groups: state.groups.map(g => ({
          ...g,
          pieces: g.pieces.filter((pid: string) => !dragState.draggedGroupPieces.includes(pid)),
        })).filter(g => g.pieces.length > 0),
      }));
    }

    set({
      dragState: {
        isDragging: false,
        draggedPieceId: null,
        draggedGroupPieces: [],
        startPosition: { x: 0, y: 0 },
        currentPosition: { x: 0, y: 0 },
        snapTarget: null,
        snapSide: null,
      },
    });
  },

  movePiece: (pieceId, position) => {
    set((state) => ({
      pieces: state.pieces.map(p =>
        p.id === pieceId ? { ...p, position } : p
      ),
    }));
  },

  snapPieces: (targetId, draggedIds, side) => {
    set((state) => {
      const targetPiece = state.pieces.find(p => p.id === targetId);
      if (!targetPiece) return state;

      let targetGroupId = targetPiece.groupId;
      let targetGroup = targetGroupId
        ? state.groups.find(g => g.id === targetGroupId)
        : null;

      // Якщо ціль не в групі, створити нову
      if (!targetGroup) {
        targetGroupId = `group_${Date.now()}`;
        targetGroup = {
          id: targetGroupId,
          pieces: [targetId],
          position: { ...targetPiece.position },
          isVertical: true,
        };
      }

      const targetIndex = targetGroup.pieces.indexOf(targetId);
      const insertIndex = side === 'bottom' ? targetIndex + 1 : targetIndex;

      // Вставити пазли
      const newGroupPieces = [...targetGroup.pieces];
      newGroupPieces.splice(insertIndex, 0, ...draggedIds);

      // Оновити позиції пазлів у групі
      const baseX = targetGroup.position.x;
      const baseY = targetGroup.position.y;

      const updatedPieces = state.pieces.map(p => {
        const newIndex = newGroupPieces.indexOf(p.id);
        if (newIndex !== -1) {
          return {
            ...p,
            groupId: targetGroupId!,
            indexInGroup: newIndex,
            position: {
              x: baseX,
              y: baseY + newIndex * PUZZLE_SIZE,
            },
          };
        }
        return p;
      });

      // Видалити від'єднані пазли з їхніх старих груп
      const updatedGroups = state.groups
        .map(g => {
          if (g.id === targetGroupId || g.id === targetGroup!.id) {
            return { ...g, pieces: newGroupPieces, position: { x: baseX, y: baseY } };
          }
          return {
            ...g,
            pieces: g.pieces.filter((pid: string) => !draggedIds.includes(pid)),
          };
        })
        .filter(g => g.pieces.length > 0);

      // Додати нову групу якщо її ще не було
      if (!state.groups.find(g => g.id === targetGroupId)) {
        updatedGroups.push({
          id: targetGroupId!,
          pieces: newGroupPieces,
          position: { x: baseX, y: baseY },
          isVertical: true,
        });
      }

      return {
        pieces: updatedPieces,
        groups: updatedGroups,
      };
    });
  },

  detachPiece: (pieceId, fromBottom) => {
    const state = get();
    state.startDrag(pieceId, fromBottom);
  },
  resetPuzzles: () => {
    localStorage.removeItem('pixelforge-puzzles');
    set({ pieces: [], groups: [] });
    get().initializePuzzles();
  },
    }),
    {
      name: 'pixelforge-puzzles',
      partialize: (state) => ({
        pieces: state.pieces,
        groups: state.groups,
      }),
    }
  )
);
