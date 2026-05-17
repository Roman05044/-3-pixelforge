import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ToolId, ShapeType, BrushOptions, TextOptions, ShapeOptions } from '../types/tools';

interface ToolState {
  activeTool: ToolId;
  previousTool: ToolId | null;
  activeShapeType: ShapeType;
  foregroundColor: string;
  backgroundColor: string;

  brush: BrushOptions;
  text: TextOptions;
  shape: ShapeOptions;

  setTool: (tool: ToolId) => void;
  setShapeType: (type: ShapeType) => void;
  swapColors: () => void;
  setForegroundColor: (color: string) => void;
  setBackgroundColor: (color: string) => void;
  setBrushOption: <K extends keyof BrushOptions>(key: K, value: BrushOptions[K]) => void;
  setTextOption: <K extends keyof TextOptions>(key: K, value: TextOptions[K]) => void;
  setShapeOption: <K extends keyof ShapeOptions>(key: K, value: ShapeOptions[K]) => void;
  resetTools: () => void;
}

export const useToolStore = create<ToolState>()(
  persist(
    (set) => ({
      activeTool: 'select',
  previousTool: null,
  activeShapeType: 'rectangle',
  foregroundColor: '#ffffff',
  backgroundColor: '#000000',

  brush: {
    size: 5,
    opacity: 1,
    hardness: 0.8,
    color: '#ffffff',
  },

  text: {
    fontFamily: 'Inter',
    fontSize: 24,
    fontWeight: 'normal',
    fontStyle: 'normal',
    textAlign: 'left',
    color: '#ffffff',
  },

  shape: {
    fill: '#6c5ce7',
    stroke: '#ffffff',
    strokeWidth: 2,
    opacity: 1,
    cornerRadius: 0,
  },

  setTool: (tool) => set((state) => ({
    activeTool: tool,
    previousTool: state.activeTool,
  })),

  setShapeType: (type) => set({ activeShapeType: type }),

  swapColors: () => set((state) => ({
    foregroundColor: state.backgroundColor,
    backgroundColor: state.foregroundColor,
  })),

  setForegroundColor: (color) => set({ foregroundColor: color }),
  setBackgroundColor: (color) => set({ backgroundColor: color }),

  setBrushOption: (key, value) => set((state) => ({
    brush: { ...state.brush, [key]: value },
  })),

  setTextOption: (key, value) => set((state) => ({
    text: { ...state.text, [key]: value },
  })),

  setShapeOption: (key, value) => set((state) => ({
    shape: { ...state.shape, [key]: value },
  })),

  resetTools: () => {
    localStorage.removeItem('pixelforge-tools');
    set({
      activeTool: 'select',
      previousTool: null,
      activeShapeType: 'rectangle',
      foregroundColor: '#ffffff',
      backgroundColor: '#000000',
      brush: {
        size: 5,
        opacity: 1,
        hardness: 0.8,
        color: '#ffffff',
      },
      text: {
        fontFamily: 'Inter',
        fontSize: 24,
        fontWeight: 'normal',
        fontStyle: 'normal',
        textAlign: 'left',
        color: '#ffffff',
      },
      shape: {
        fill: '#6c5ce7',
        stroke: '#ffffff',
        strokeWidth: 2,
        opacity: 1,
        cornerRadius: 0,
      }
    });
  },
    }),
    {
      name: 'pixelforge-tools',
      partialize: (state) => ({
        activeTool: state.activeTool,
        previousTool: state.previousTool,
        activeShapeType: state.activeShapeType,
        foregroundColor: state.foregroundColor,
        backgroundColor: state.backgroundColor,
        brush: state.brush,
        text: state.text,
        shape: state.shape,
      }),
    }
  )
);
