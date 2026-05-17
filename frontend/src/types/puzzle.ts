/** Типи для пазл-віджетів */

export interface WidgetPosition {
  x: number;
  y: number;
}

export type WidgetId =
  | 'tools'
  | 'colors'
  | 'props'
  | 'layers'
  | 'actions'
  | 'filters'
  | 'collections';

export interface WidgetData {
  id: WidgetId;
  title: string;
  icon: string;
  position: WidgetPosition;
  isCollapsed: boolean;
  isVisible: boolean;
  snapParent: WidgetId | null;    // Батько до якого приєднаний
  snapSide: 'bottom' | 'right' | null; // З якого боку приєднаний
  width: number;
}

export interface DragState {
  isDragging: boolean;
  widgetId: WidgetId | null;
  startPos: WidgetPosition;
  currentPos: WidgetPosition;
  offsetX: number;
  offsetY: number;
  snapTarget: WidgetId | null;
  snapSide: 'bottom' | 'right' | 'left' | 'top' | null;
}

export const PUZZLE_SIZE = 48;
export const PUZZLE_SNAP_THRESHOLD = 35;
export const PUZZLE_TAB_SIZE = 10;
export const PUZZLE_TAB_WIDTH = 16;

export interface PuzzlePosition {
  x: number;
  y: number;
}

export interface PuzzlePieceData {
  id: string;
  toolId: string;
  position: PuzzlePosition;
  groupId: string | null;
  indexInGroup: number;
}

export interface PuzzleGroup {
  id: string;
  pieces: string[];
  position: PuzzlePosition;
  isVertical: boolean;
}

export interface PuzzleDragState {
  isDragging: boolean;
  draggedPieceId: string | null;
  draggedGroupPieces: string[];
  startPosition: PuzzlePosition;
  currentPosition: PuzzlePosition;
  snapTarget: string | null;
  snapSide: 'top' | 'bottom' | null;
}
