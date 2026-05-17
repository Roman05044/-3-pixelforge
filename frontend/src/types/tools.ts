/** Типи для інструментів PixelForge */

export type ToolCategory = 'основні' | 'малювання' | 'фігури';

export type ToolId =
  | 'select'
  | 'brush'
  | 'text'
  | 'shape'
  | 'eyedropper'
  | 'fill';

export type ShapeType = 'rectangle' | 'ellipse' | 'line' | 'polygon' | 'triangle';

export interface ToolDefinition {
  id: ToolId;
  name: string;
  icon: string;
  category: ToolCategory;
  shortcut?: string;
}

export interface BrushOptions {
  size: number;
  opacity: number;
  hardness: number;
  color: string;
}

export interface TextOptions {
  fontFamily: string;
  fontSize: number;
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  textAlign: 'left' | 'center' | 'right';
  color: string;
}

export interface ShapeOptions {
  fill: string;
  stroke: string;
  strokeWidth: number;
  opacity: number;
  cornerRadius: number;
}

/** 7 основних інструментів */
export const TOOL_DEFINITIONS: ToolDefinition[] = [
  { id: 'select',     name: 'Виділення',  icon: '⬚', category: 'основні',    shortcut: 'V' },
  { id: 'brush',      name: 'Пензель',    icon: '🖌', category: 'малювання',  shortcut: 'B' },
  { id: 'text',       name: 'Текст',      icon: 'Т', category: 'основні',    shortcut: 'T' },
  { id: 'shape',      name: 'Фігура',     icon: '▭', category: 'фігури',     shortcut: 'U' },
  { id: 'eyedropper', name: 'Піпетка',    icon: '💧', category: 'основні',    shortcut: 'I' },
  { id: 'fill',       name: 'Заливка',    icon: '⬛', category: 'малювання',  shortcut: 'G' },
];

export const SHAPE_TYPES: { id: ShapeType; name: string; icon: string }[] = [
  { id: 'rectangle', name: 'Прямокутник', icon: '▭' },
  { id: 'ellipse',   name: 'Еліпс',      icon: '◯' },
  { id: 'line',      name: 'Лінія',       icon: '╱' },
  { id: 'triangle',  name: 'Трикутник',   icon: '△' },
  { id: 'polygon',   name: 'Полігон',     icon: '⬡' },
];

export const CATEGORY_COLORS: Record<ToolCategory, string> = {
  'основні':    '#4a90d9',
  'малювання':  '#27ae60',
  'фігури':     '#9b59b6',
};
