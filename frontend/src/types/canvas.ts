/** Типи для Canvas / Layers */

export interface LayerData {
  id: string;
  name: string;
  type: 'raster' | 'vector' | 'text' | 'group' | 'image';
  visible: boolean;
  locked: boolean;
  opacity: number;
  blendMode: BlendMode;
  objects: any[]; // Fabric.js serialized objects
  children?: LayerData[]; // Для груп
  parentId?: string;
}

export type BlendMode =
  | 'source-over'    // Normal
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion';

export interface CanvasProject {
  id?: string;
  name: string;
  width: number;
  height: number;
  layers: LayerData[];
  activeLayerId: string | null;
  backgroundColor: string;
  zoom: number;
  panX: number;
  panY: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface HistoryEntry {
  id: string;
  timestamp: number;
  label: string;
  canvasJSON: string;
  layers: LayerData[];
}

export interface Dimensions {
  width: number;
  height: number;
}
