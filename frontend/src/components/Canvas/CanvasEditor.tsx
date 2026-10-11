import { useEffect, useRef, useCallback, useState } from 'react';
import * as fabric from 'fabric';
import { useCanvasStore } from '../../stores/canvasStore';
import { useToolStore } from '../../stores/toolStore';
import { samplePixelGrid, triggerNativeEyeDropper } from '../../utils/colorUtils';
import { calculateSnapping, drawSnapGuidelines, type SnapGuide, type SnapMarker } from '../../utils/snappingUtils';
import type { LayerData } from '../../types/canvas';
import './CanvasEditor.css';

/**
 * Configure global interactive object styling & controls.
 * Moves resizing handles outside the object perimeter (padding: 10)
 * and provides an intuitive, dedicated center anchor for moving.
 */
const configureFabricDefaults = () => {
  fabric.InteractiveFabricObject.ownDefaults.padding = 10;
  fabric.InteractiveFabricObject.ownDefaults.cornerSize = 8;
  fabric.InteractiveFabricObject.ownDefaults.touchCornerSize = 14;
  fabric.InteractiveFabricObject.ownDefaults.transparentCorners = false;
  fabric.InteractiveFabricObject.ownDefaults.cornerColor = '#ffffff';
  fabric.InteractiveFabricObject.ownDefaults.cornerStrokeColor = '#3b82f6';
  fabric.InteractiveFabricObject.ownDefaults.borderColor = '#3b82f6';
  fabric.InteractiveFabricObject.ownDefaults.borderDashArray = [4, 4];
  fabric.InteractiveFabricObject.ownDefaults.borderScaleFactor = 1.5;
  fabric.InteractiveFabricObject.ownDefaults.hoverCursor = 'move';

  const defaultControls = fabric.InteractiveFabricObject.ownDefaults.controls as any;

  // Add a dedicated center move anchor control
  if (defaultControls && !defaultControls.centerMove) {
    defaultControls.centerMove = new fabric.Control({
      x: 0,
      y: 0,
      cursorStyle: 'move',
      actionHandler: fabric.controlsUtils.dragHandler,
      actionName: 'drag',
      render: (ctx: CanvasRenderingContext2D, left: number, top: number) => {
        ctx.save();
        ctx.translate(left, top);

        // Circular background badge
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(59, 130, 246, 0.95)';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        // White 4-way crosshair in the center
        ctx.beginPath();
        ctx.moveTo(-3.5, 0); ctx.lineTo(3.5, 0);
        ctx.moveTo(0, -3.5); ctx.lineTo(0, 3.5);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.restore();
      },
    });
  }

  // Hide side edge handles on small objects (< 45px) so the object interior remains completely open for moving
  ['ml', 'mr', 'mt', 'mb'].forEach(k => {
    if (defaultControls && defaultControls[k]) {
      const origGetVis = defaultControls[k].getVisibility;
      defaultControls[k].getVisibility = function(fabricObject: any, controlKey: any) {
        const w = (fabricObject.width || 0) * (fabricObject.scaleX || 1);
        const h = (fabricObject.height || 0) * (fabricObject.scaleY || 1);
        if (w < 45 || h < 45) return false;
        return origGetVis ? origGetVis.call(this, fabricObject, controlKey) : true;
      };
    }
  });
};

/**
 * Reconciles the Zustand layers store state directly with the actual objects on the Fabric.js canvas,
 * making the canvas the single source of truth and completely eliminating phantom/duplicate layers.
 */
const reconcileLayersWithCanvas = (canvas: fabric.Canvas) => {
  if ((canvas as any).isRestoring) return;

  const canvasObjects = canvas.getObjects().filter((obj: any) => obj.id !== 'preview_shape' && obj.id !== 'preview_ghost');
  const store = useCanvasStore.getState();
  const currentLayers = store.layers;

  // Create lookup map of existing layers to preserve user-customized names, blendModes, etc.
  const layerMap = new Map(currentLayers.map(l => [l.id, l]));

  const nameMap: Record<string, string> = {
    rect: 'Прямокутник',
    circle: 'Коло',
    ellipse: 'Еліпс',
    line: 'Лінія',
    triangle: 'Трикутник',
    polygon: 'Полігон',
    itext: 'Текст',
    path: 'Малювання',
    group: 'Група',
    image: 'Зображення'
  };

  const getLayerType = (type: string): 'raster' | 'vector' | 'text' | 'group' | 'image' => {
    if (type === 'path') return 'raster';
    if (type === 'itext') return 'text';
    if (type === 'image') return 'image';
    if (type === 'group') return 'group';
    return 'vector';
  };

  const newLayers: LayerData[] = canvasObjects.slice().reverse().map((obj: any) => {
    if (!obj.id) {
      obj.id = `layer_${Date.now()}_${Math.random()}`;
    }

    const existing = layerMap.get(obj.id);
    const layerName = obj.customName || (existing ? existing.name : (nameMap[obj.type] || obj.type || 'Об\'єкт'));

    return {
      id: obj.id,
      name: layerName,
      type: getLayerType(obj.type || ''),
      visible: obj.visible ?? true,
      locked: !obj.selectable,
      opacity: obj.opacity ?? 1,
      blendMode: existing ? existing.blendMode : 'source-over',
      objects: []
    };
  });

  const activeObjs = canvas.getActiveObjects();
  const activeIds = activeObjs.map((o: any) => o.id).filter(Boolean);

  useCanvasStore.setState({
    layers: newLayers,
    selectedObjectIds: activeIds,
    activeLayerId: activeIds.length === 1 ? activeIds[0] : null
  });
};


export default function CanvasEditor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fabricRef = useRef<fabric.Canvas | null>(null);
  const initializedRef = useRef(false);
  const shapeStartRef = useRef<{ x: number; y: number } | null>(null);
  const shapePreviewRef = useRef<fabric.FabricObject | null>(null);
  const clipboardRef = useRef<any>(null);

  // AutoCAD-style snapping and phantom ghost preview refs
  const ghostObjectRef = useRef<fabric.FabricObject | null>(null);
  const dragStartPosRef = useRef<{ left: number; top: number } | null>(null);
  const snapGuidesRef = useRef<{ guides: SnapGuide[]; markers: SnapMarker[] }>({ guides: [], markers: [] });

  // Loupe magnifier state for Eyedropper tool
  const [loupe, setLoupe] = useState<{
    visible: boolean;
    screenX: number;
    screenY: number;
    color: string;
    grid: string[][];
  }>({
    visible: false,
    screenX: 0,
    screenY: 0,
    color: '#ffffff',
    grid: [],
  });

  const { canvasWidth, canvasHeight, backgroundColor, zoom, setZoom, setFabricCanvas, layers, selectedObjectIds } = useCanvasStore();
  const activeTool = useToolStore(s => s.activeTool);
  const activeShapeType = useToolStore(s => s.activeShapeType);
  const brush = useToolStore(s => s.brush);
  const foregroundColor = useToolStore(s => s.foregroundColor);
  const bgColor = useToolStore(s => s.backgroundColor);
  const shape = useToolStore(s => s.shape);

  // ── Clipboard operations ──────────────────────────────────────────────────
  const handleCopy = useCallback(async () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active) return;
    try {
      const cloned = await active.clone();
      clipboardRef.current = cloned;
    } catch (err) {
      console.warn('Copy error:', err);
    }
  }, []);

  const handlePaste = useCallback(async () => {
    const canvas = fabricRef.current;
    if (!canvas || !clipboardRef.current) return;
    try {
      const clonedObj: any = await clipboardRef.current.clone();
      canvas.discardActiveObject();

      clonedObj.set({
        left: (clonedObj.left || 0) + 20,
        top: (clonedObj.top || 0) + 20,
        evented: true,
        padding: 10,
      });

      if (clonedObj.type === 'activeselection' || clonedObj.type === 'activeSelection') {
        clonedObj.canvas = canvas;
        clonedObj.forEachObject((obj: any) => {
          obj.id = `layer_${Date.now()}_${Math.random()}`;
          obj.set({ padding: 10 });
          canvas.add(obj);
        });
        clonedObj.setCoords();
      } else {
        clonedObj.id = `layer_${Date.now()}_${Math.random()}`;
        canvas.add(clonedObj);
      }

      // Offset for sequential pastes
      clipboardRef.current.top = (clipboardRef.current.top || 0) + 20;
      clipboardRef.current.left = (clipboardRef.current.left || 0) + 20;

      canvas.setActiveObject(clonedObj);
      canvas.requestRenderAll();
      reconcileLayersWithCanvas(canvas);
      useCanvasStore.getState().pushHistory('Вставлено');
    } catch (err) {
      console.warn('Paste error:', err);
    }
  }, []);

  const handleCut = useCallback(async () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    await handleCopy();
    const objs = canvas.getActiveObjects();
    if (objs.length > 0) {
      objs.forEach(o => canvas.remove(o));
      canvas.discardActiveObject();
      canvas.requestRenderAll();
      reconcileLayersWithCanvas(canvas);
      useCanvasStore.getState().pushHistory('Вирізано');
    }
  }, [handleCopy]);

  const handleDuplicate = useCallback(async () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active) return;

    try {
      if (active.type === 'activeselection' || active.type === 'activeSelection') {
        const clonedSelection: any = await active.clone();
        canvas.discardActiveObject();
        clonedSelection.canvas = canvas;
        const newObjs: any[] = [];
        clonedSelection.forEachObject((obj: any) => {
          obj.id = `layer_${Date.now()}_${Math.random()}`;
          obj.set({
            left: (obj.left || 0) + 20,
            top: (obj.top || 0) + 20,
            padding: 10,
          });
          canvas.add(obj);
          newObjs.push(obj);
        });
        const newActiveSel = new fabric.ActiveSelection(newObjs, { canvas });
        canvas.setActiveObject(newActiveSel);
      } else {
        const cloned: any = await active.clone();
        cloned.id = `layer_${Date.now()}_${Math.random()}`;
        cloned.set({
          left: (cloned.left || 0) + 20,
          top: (cloned.top || 0) + 20,
          padding: 10,
        });
        canvas.add(cloned);
        canvas.setActiveObject(cloned);
      }
      canvas.requestRenderAll();
      reconcileLayersWithCanvas(canvas);
      useCanvasStore.getState().pushHistory('Дубльовано');
    } catch (err) {
      console.warn('Duplicate error:', err);
    }
  }, []);

  const handleSelectAll = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const objs = canvas.getObjects().filter((o: any) => o.id !== 'preview_shape' && o.id !== 'preview_ghost' && o.selectable !== false);
    if (objs.length === 0) return;

    canvas.discardActiveObject();
    if (objs.length === 1) {
      canvas.setActiveObject(objs[0]);
    } else {
      const sel = new fabric.ActiveSelection(objs, { canvas });
      canvas.setActiveObject(sel);
    }
    canvas.requestRenderAll();

    const ids = objs.map((o: any) => o.id);
    useCanvasStore.setState({
      selectedObjectIds: ids,
      activeLayerId: ids.length === 1 ? ids[0] : null,
    });
  }, []);

  // Listen for actions dispatched from Header / Actions widget
  useEffect(() => {
    const onCanvasAction = (e: any) => {
      const action = e.detail?.action;
      if (action === 'copy') handleCopy();
      else if (action === 'paste') handlePaste();
      else if (action === 'cut') handleCut();
      else if (action === 'duplicate') handleDuplicate();
      else if (action === 'selectAll') handleSelectAll();
    };
    window.addEventListener('pixelforge:canvas-action', onCanvasAction);
    return () => window.removeEventListener('pixelforge:canvas-action', onCanvasAction);
  }, [handleCopy, handlePaste, handleCut, handleDuplicate, handleSelectAll]);

  // ── Canvas Setup ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!canvasRef.current || initializedRef.current) return;
    initializedRef.current = true;

    // Configure global control ergonomics and center move anchor
    configureFabricDefaults();

    const canvas = new fabric.Canvas(canvasRef.current, {
      width: canvasWidth,
      height: canvasHeight,
      backgroundColor,
      selection: true,
      preserveObjectStacking: true,
      selectionKey: ['shiftKey', 'ctrlKey', 'metaKey'] as any,
      uniScaleKey: 'shiftKey',
      uniformScaling: false,
    });

    fabricRef.current = canvas;
    setFabricCanvas(canvas);

    // Завантажити збережений стан полотна з localStorage
    const savedJSON = localStorage.getItem('pf_canvas_json');
    if (savedJSON) {
      try {
        (canvas as any).isRestoring = true;
        canvas.loadFromJSON(JSON.parse(savedJSON))
          .then(() => {
            canvas.renderAll();
            (canvas as any).isRestoring = false;
            reconcileLayersWithCanvas(canvas);
            useCanvasStore.getState().pushHistory('Завантажено збережений проєкт');
          })
          .catch((err) => {
            console.warn('Не вдалося завантажити збережене полотно:', err);
            (canvas as any).isRestoring = false;
          });
      } catch (err) {
        console.warn('Не вдалося завантажити збережене полотно:', err);
        (canvas as any).isRestoring = false;
      }
    }

    // ── Mouse Drag & AutoCAD Smart Snapping with Ghost Preview ────────────────
    canvas.on('mouse:down', () => {
      const active = canvas.getActiveObject();
      if (active) {
        dragStartPosRef.current = { left: active.left || 0, top: active.top || 0 };
        if (ghostObjectRef.current) {
          canvas.remove(ghostObjectRef.current);
          ghostObjectRef.current = null;
        }
      }
    });

    canvas.on('object:moving', (e: any) => {
      const target = e.target;
      if (!target || target.id === 'preview_ghost') return;

      const dragStartPos = dragStartPosRef.current;

      // 1. Створення фантомної копії (Ghost Preview) у початковій позиції
      if (!ghostObjectRef.current && dragStartPos) {
        const isMulti = target.type === 'activeselection' || target.type === 'activeSelection';
        if (isMulti) {
          const ghostBox = new fabric.Rect({
            id: 'preview_ghost',
            left: dragStartPos.left,
            top: dragStartPos.top,
            width: target.getScaledWidth(),
            height: target.getScaledHeight(),
            fill: 'rgba(0, 242, 254, 0.08)',
            stroke: '#00f2fe',
            strokeWidth: 1.5,
            strokeDashArray: [4, 4],
            selectable: false,
            evented: false,
          });
          ghostObjectRef.current = ghostBox;
          canvas.add(ghostBox);
          canvas.sendObjectToBack(ghostBox);
        } else {
          target.clone().then((cloned: any) => {
            if (!ghostObjectRef.current && dragStartPosRef.current) {
              cloned.id = 'preview_ghost';
              cloned.set({
                left: dragStartPosRef.current.left,
                top: dragStartPosRef.current.top,
                opacity: 0.35,
                selectable: false,
                evented: false,
                stroke: '#00f2fe',
                strokeWidth: 1.5,
                strokeDashArray: [4, 4],
              });
              ghostObjectRef.current = cloned;
              canvas.add(cloned);
              canvas.sendObjectToBack(cloned);
              canvas.requestRenderAll();
            }
          });
        }
      }

      // 2. Блокування осей при затиснутому Shift (рух по прямій)
      if (e.e?.shiftKey && dragStartPos) {
        const dx = (target.left || 0) - dragStartPos.left;
        const dy = (target.top || 0) - dragStartPos.top;
        if (Math.abs(dx) > Math.abs(dy)) {
          target.set('top', dragStartPos.top);
        } else {
          target.set('left', dragStartPos.left);
        }
        snapGuidesRef.current = { guides: [], markers: [] };
      } else {
        // 3. Розрахунок AutoCAD прив'язки (OSNAP: кути, ребра, центри, перпендикуляри)
        const snapResult = calculateSnapping(
          target,
          canvas,
          canvasWidth,
          canvasHeight,
          10 / zoom
        );

        target.set({
          left: snapResult.left,
          top: snapResult.top,
        });

        snapGuidesRef.current = {
          guides: snapResult.guides,
          markers: snapResult.markers,
        };
      }

      canvas.requestRenderAll();
    });

    const cleanupGhostAndGuides = () => {
      if (ghostObjectRef.current) {
        canvas.remove(ghostObjectRef.current);
        ghostObjectRef.current = null;
      }
      snapGuidesRef.current = { guides: [], markers: [] };
      dragStartPosRef.current = null;
      canvas.requestRenderAll();
    };

    canvas.on('object:modified', () => { 
      cleanupGhostAndGuides();
      try { 
        useCanvasStore.getState().pushHistory('Змінено'); 
        reconcileLayersWithCanvas(canvas);
      } catch {} 
    });

    canvas.on('mouse:up', () => {
      if (ghostObjectRef.current || snapGuidesRef.current.guides.length > 0) {
        cleanupGhostAndGuides();
      }
    });

    // Відображення напрямних ліній та AutoCAD OSNAP-маркерів поверх полотна
    canvas.on('after:render', (opt: any) => {
      const { guides, markers } = snapGuidesRef.current;
      if (guides.length === 0 && markers.length === 0) return;
      const ctx = opt?.ctx || canvas.getContext();
      if (ctx) {
        drawSnapGuidelines(ctx, guides, markers);
      }
    });

    // ── Keyboard shortcuts ──────────────────────────────────────────────────
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const isCmdOrCtrl = e.ctrlKey || e.metaKey;

      if (isCmdOrCtrl && e.code === 'KeyZ') {
        e.preventDefault();
        useCanvasStore.getState().undo();
        return;
      }
      if (isCmdOrCtrl && e.code === 'KeyY') {
        e.preventDefault();
        useCanvasStore.getState().redo();
        return;
      }
      if (isCmdOrCtrl && e.code === 'KeyC') {
        e.preventDefault();
        handleCopy();
        return;
      }
      if (isCmdOrCtrl && e.code === 'KeyV') {
        e.preventDefault();
        handlePaste();
        return;
      }
      if (isCmdOrCtrl && e.code === 'KeyX') {
        e.preventDefault();
        handleCut();
        return;
      }
      if (isCmdOrCtrl && e.code === 'KeyD') {
        e.preventDefault();
        handleDuplicate();
        return;
      }
      if (isCmdOrCtrl && e.code === 'KeyA') {
        e.preventDefault();
        handleSelectAll();
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        const objs = canvas.getActiveObjects();
        if (objs.length > 0) {
          objs.forEach(o => canvas.remove(o));
          canvas.discardActiveObject();
          canvas.renderAll();
          reconcileLayersWithCanvas(canvas);
          useCanvasStore.getState().pushHistory('Видалено');
        }
        return;
      }

      const toolKeys: Record<string, any> = { v: 'select', b: 'brush', t: 'text', u: 'shape', i: 'eyedropper', g: 'fill' };
      const k = e.key.toLowerCase();
      if (toolKeys[k] && !isCmdOrCtrl) {
        if (toolKeys[k] === 'eyedropper' && 'EyeDropper' in window) {
          triggerNativeEyeDropper().then(color => {
            if (color) {
              useToolStore.getState().setForegroundColor(color);
            }
          });
        } else {
          useToolStore.getState().setTool(toolKeys[k]);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    canvas.on('path:created', (e: any) => { 
      try { 
        if (e.path && !e.path.id) {
           e.path.id = `layer_${Date.now()}_${Math.random()}`;
        }
        e.path.set({ padding: 10 });
        reconcileLayersWithCanvas(canvas);
        useCanvasStore.getState().pushHistory('Малювання'); 
      } catch {} 
    });

    canvas.on('object:added', (e: any) => {
      if ((canvas as any).isRestoring) return;
      const obj = e.target;
      if (!obj || obj.id === 'preview_shape' || obj.id === 'preview_ghost') return;
      if (!obj.id) obj.id = `layer_${Date.now()}_${Math.random()}`;
      if (!obj.padding) obj.set({ padding: 10 });
      reconcileLayersWithCanvas(canvas);
    });

    canvas.on('object:removed', (e: any) => {
      if ((canvas as any).isRestoring) return;
      const obj = e.target;
      if (!obj || obj.id === 'preview_shape' || obj.id === 'preview_ghost') return;
      reconcileLayersWithCanvas(canvas);
    });

    // ── Multi-selection synchronization with Zustand ────────────────────────
    const syncSelection = () => {
      const activeObjs = canvas.getActiveObjects();
      const ids = activeObjs.map((o: any) => o.id).filter(Boolean);
      useCanvasStore.setState({
        selectedObjectIds: ids,
        activeLayerId: ids.length === 1 ? ids[0] : null,
      });
    };

    canvas.on('selection:created', syncSelection);
    canvas.on('selection:updated', syncSelection);
    canvas.on('selection:cleared', () => {
      useCanvasStore.setState({
        selectedObjectIds: [],
        activeLayerId: null,
      });
    });

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      canvas.dispose();
      initializedRef.current = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleCopy, handlePaste, handleCut, handleDuplicate, handleSelectAll]);

  useEffect(() => {
    const c = fabricRef.current;
    if (!c) return;
    c.setDimensions({ width: canvasWidth, height: canvasHeight });
    c.renderAll();
  }, [canvasWidth, canvasHeight]);

  useEffect(() => {
    const c = fabricRef.current;
    if (!c) return;
    c.backgroundColor = backgroundColor;
    c.renderAll();
  }, [backgroundColor]);

  // Sync Layers to Canvas Objects
  useEffect(() => {
    const c = fabricRef.current;
    if (!c) return;
    let changed = false;
    c.getObjects().forEach(obj => {
      const layer = layers.find(l => l.id === (obj as any).id);
      if (layer) {
        if (obj.visible !== layer.visible) { obj.visible = layer.visible; changed = true; }
        if (obj.opacity !== layer.opacity) { obj.opacity = layer.opacity; changed = true; }
        if (obj.selectable === layer.locked) { obj.selectable = !layer.locked; obj.evented = !layer.locked; changed = true; }
      }
    });
    if (changed) c.renderAll();
  }, [layers]);

  // Sync selection from Zustand store (e.g. from LayersWidget) to Fabric Canvas
  useEffect(() => {
    const c = fabricRef.current;
    if (!c) return;
    const currentActiveIds = c.getActiveObjects().map((o: any) => o.id).filter(Boolean);
    const areSame = currentActiveIds.length === selectedObjectIds.length &&
      selectedObjectIds.every(id => currentActiveIds.includes(id));
    if (areSame) return;

    if (selectedObjectIds.length === 0) {
      if (c.getActiveObject()) {
        c.discardActiveObject();
        c.renderAll();
      }
    } else if (selectedObjectIds.length === 1) {
      const obj = c.getObjects().find((o: any) => o.id === selectedObjectIds[0]);
      if (obj && c.getActiveObject() !== obj) {
        c.setActiveObject(obj);
        c.renderAll();
      }
    } else {
      const objs = c.getObjects().filter((o: any) => selectedObjectIds.includes(o.id));
      if (objs.length > 0) {
        c.discardActiveObject();
        const activeSel = new fabric.ActiveSelection(objs, { canvas: c });
        c.setActiveObject(activeSel);
        c.renderAll();
      }
    }
  }, [selectedObjectIds]);

  // Tool switching — cursor
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    canvas.isDrawingMode = false;
    canvas.selection = true;
    canvas.defaultCursor = 'default';
    canvas.hoverCursor = 'move';
    shapeStartRef.current = null;
    if (shapePreviewRef.current) {
      try { canvas.remove(shapePreviewRef.current); } catch {}
      shapePreviewRef.current = null;
    }

    switch (activeTool) {
      case 'brush': {
        canvas.isDrawingMode = true;
        const pb = new fabric.PencilBrush(canvas);
        pb.width = brush.size;
        pb.color = foregroundColor;
        canvas.freeDrawingBrush = pb;
        const r = Math.max(2, brush.size / 2);
        const sz = Math.max(16, brush.size + 4);
        const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${sz}' height='${sz}'><circle cx='${sz/2}' cy='${sz/2}' r='${r}' fill='none' stroke='white' stroke-width='1.5'/><circle cx='${sz/2}' cy='${sz/2}' r='${Math.max(1,r-1)}' fill='none' stroke='rgba(0,0,0,0.5)' stroke-width='0.5'/></svg>`;
        canvas.freeDrawingCursor = `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${sz/2} ${sz/2}, crosshair`;
        break;
      }
      case 'select':
        canvas.selection = true;
        canvas.defaultCursor = 'default';
        canvas.skipTargetFind = false;
        break;
      case 'text':
        canvas.defaultCursor = 'text';
        canvas.selection = false;
        canvas.skipTargetFind = false;
        break;
      case 'shape':
        canvas.defaultCursor = 'crosshair';
        canvas.selection = false;
        canvas.skipTargetFind = true;
        break;
      case 'eyedropper':
        canvas.defaultCursor = 'crosshair';
        canvas.selection = false;
        canvas.skipTargetFind = true;
        break;
      case 'fill':
        canvas.defaultCursor = 'crosshair';
        canvas.selection = false;
        canvas.skipTargetFind = false;
        break;
    }
    canvas.renderAll();
  }, [activeTool, brush, foregroundColor, bgColor, backgroundColor]);

  // Mouse handler — lines, shapes, text, eyedropper, fill
  const handleCanvasMouseDown = useCallback((e: React.MouseEvent) => {
    const canvas = fabricRef.current;
    if (!canvas || !containerRef.current) return;
    if (['select', 'brush'].includes(activeTool)) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / zoom;
    const y = (e.clientY - rect.top) / zoom;
    const pushH = (l: string) => { try { useCanvasStore.getState().pushHistory(l); } catch {} };

    switch (activeTool) {
      case 'text': {
        const txt = new fabric.IText('Введіть текст...', {
          left: x, top: y, fontFamily: 'Inter', fontSize: 24,
          fill: foregroundColor, originX: 'left', originY: 'top',
          padding: 10,
        });
        canvas.add(txt);
        canvas.setActiveObject(txt);
        txt.enterEditing();
        canvas.renderAll();
        pushH('Текст');
        useToolStore.getState().setTool('select');
        break;
      }
      case 'shape': {
        shapeStartRef.current = { x, y };

        let previewObj: fabric.FabricObject | null = null;
        const commonProps = {
          id: 'preview_shape',
          left: x, top: y, fill: 'transparent', stroke: foregroundColor,
          strokeWidth: 1, strokeDashArray: [5, 5], opacity: 0.8,
          selectable: false, evented: false, originX: 'left' as any, originY: 'top' as any,
          padding: 10,
        };

        switch (activeShapeType) {
          case 'line':
            previewObj = new fabric.Line([x, y, x, y], { ...commonProps });
            break;
          case 'rectangle':
            previewObj = new fabric.Rect({ ...commonProps, width: 0, height: 0, rx: shape.cornerRadius, ry: shape.cornerRadius });
            break;
          case 'ellipse':
            previewObj = new fabric.Ellipse({ ...commonProps, rx: 0, ry: 0 });
            break;
          case 'triangle':
            previewObj = new fabric.Triangle({ ...commonProps, width: 0, height: 0, strokeLineJoin: 'round' });
            break;
          case 'polygon': {
            const pts = [];
            for (let i = 0; i < 6; i++) {
              const a = (Math.PI * 2 * i) / 6 - Math.PI / 2;
              pts.push({ x: 50 + 50 * Math.cos(a), y: 50 + 50 * Math.sin(a) });
            }
            previewObj = new fabric.Polygon(pts, { ...commonProps, width: 0, height: 0, scaleX: 0, scaleY: 0, strokeLineJoin: 'round' });
            break;
          }
        }

        if (previewObj) {
          shapePreviewRef.current = previewObj;
          canvas.add(previewObj);
        }
        break;
      }
      case 'eyedropper': {
        if ('EyeDropper' in window) {
          triggerNativeEyeDropper().then(color => {
            if (color) {
              useToolStore.getState().setForegroundColor(color);
            }
            const prev = useToolStore.getState().previousTool;
            if (prev && prev !== 'eyedropper') useToolStore.getState().setTool(prev);
          });
        } else {
          const sampled = samplePixelGrid(canvas, x, y, 4);
          useToolStore.getState().setForegroundColor(sampled.centerColor);
          const prev = useToolStore.getState().previousTool;
          if (prev && prev !== 'eyedropper') useToolStore.getState().setTool(prev);
        }
        setLoupe(prev => ({ ...prev, visible: false }));
        break;
      }
      case 'fill': {
        const objs = canvas.getActiveObjects();
        if (objs.length > 0) {
          objs.forEach(o => o.set('fill', foregroundColor));
          canvas.renderAll();
          pushH('Заливка');
        }
        break;
      }
    }
  }, [activeTool, activeShapeType, foregroundColor, shape, zoom]);

  const handleCanvasMouseMove = useCallback((e: React.MouseEvent) => {
    const canvas = fabricRef.current;
    if (!canvas || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / zoom;
    const y = (e.clientY - rect.top) / zoom;

    // Eyedropper real-time Loupe HUD
    if (activeTool === 'eyedropper') {
      const sampled = samplePixelGrid(canvas, x, y, 4);
      setLoupe({
        visible: true,
        screenX: e.clientX,
        screenY: e.clientY,
        color: sampled.centerColor,
        grid: sampled.grid,
      });
      return;
    }

    if (activeTool !== 'shape' || !shapeStartRef.current || !shapePreviewRef.current) return;

    const startX = shapeStartRef.current.x;
    const startY = shapeStartRef.current.y;

    // ── Straight line snapping with Shift ───────────────────────────────────
    let curX = x;
    let curY = y;
    if (activeShapeType === 'line' && e.shiftKey) {
      const dx = x - startX;
      const dy = y - startY;
      const angle = Math.atan2(dy, dx);
      // Snap to multiples of 45 degrees
      const snapped = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
      const dist = Math.hypot(dx, dy);
      curX = startX + dist * Math.cos(snapped);
      curY = startY + dist * Math.sin(snapped);
    }

    let w = Math.abs(curX - startX);
    let h = Math.abs(curY - startY);

    // ── Aspect ratio 1:1 with Shift for Rectangle / Ellipse ─────────────────
    if (e.shiftKey && (activeShapeType === 'rectangle' || activeShapeType === 'ellipse')) {
      const side = Math.max(w, h);
      w = side;
      h = side;
    }

    const minX = curX >= startX ? startX : startX - w;
    const minY = curY >= startY ? startY : startY - h;

    const obj = shapePreviewRef.current;
    if (activeShapeType === 'line') {
      (obj as fabric.Line).set({ x2: curX, y2: curY });
    } else if (activeShapeType === 'ellipse') {
      obj.set({ left: minX, top: minY, rx: w / 2, ry: h / 2 });
    } else if (activeShapeType === 'triangle') {
      const isFlipped = curY < startY;
      obj.set({ left: minX, top: minY, width: w, height: h, flipY: isFlipped });
    } else if (activeShapeType === 'polygon') {
      obj.set({ left: minX, top: minY, scaleX: w / 100, scaleY: h / 100 });
    } else {
      obj.set({ left: minX, top: minY, width: w, height: h });
    }
    canvas.renderAll();
  }, [activeTool, activeShapeType, zoom]);

  const handleCanvasMouseLeave = useCallback(() => {
    if (loupe.visible) {
      setLoupe(prev => ({ ...prev, visible: false }));
    }
  }, [loupe.visible]);

  const handleCanvasMouseUp = useCallback((e: MouseEvent | React.MouseEvent) => {
    if (activeTool === 'shape' && shapeStartRef.current && shapePreviewRef.current) {
      const canvas = fabricRef.current;
      if (!canvas || !containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const x = (e.clientX - rect.left) / zoom;
      const y = (e.clientY - rect.top) / zoom;

      const startX = shapeStartRef.current.x;
      const startY = shapeStartRef.current.y;

      let curX = x;
      let curY = y;
      if (activeShapeType === 'line' && e.shiftKey) {
        const dx = x - startX;
        const dy = y - startY;
        const angle = Math.atan2(dy, dx);
        const snapped = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
        const dist = Math.hypot(dx, dy);
        curX = startX + dist * Math.cos(snapped);
        curY = startY + dist * Math.sin(snapped);
      }

      let w = Math.abs(curX - startX);
      let h = Math.abs(curY - startY);

      if (e.shiftKey && (activeShapeType === 'rectangle' || activeShapeType === 'ellipse')) {
        const side = Math.max(w, h);
        w = side;
        h = side;
      }

      const minX = curX >= startX ? startX : startX - w;
      const minY = curY >= startY ? startY : startY - h;

      canvas.remove(shapePreviewRef.current);
      shapePreviewRef.current = null;
      shapeStartRef.current = null;

      if (w < 5 && h < 5 && activeShapeType !== 'line') return;

      let finalObj: fabric.FabricObject | null = null;
      const commonProps = {
        left: minX, top: minY, fill: shape.fill, stroke: shape.stroke,
        strokeWidth: shape.strokeWidth, opacity: shape.opacity,
        originX: 'left' as any, originY: 'top' as any,
        strokeLineJoin: (['triangle', 'polygon'].includes(activeShapeType) ? 'round' : undefined) as any,
        padding: 10,
      };

      switch (activeShapeType) {
        case 'line':
          finalObj = new fabric.Line([startX, startY, curX, curY], { ...commonProps, fill: undefined });
          break;
        case 'rectangle':
          finalObj = new fabric.Rect({ ...commonProps, width: w, height: h, rx: shape.cornerRadius, ry: shape.cornerRadius });
          break;
        case 'ellipse':
          finalObj = new fabric.Ellipse({ ...commonProps, rx: w / 2, ry: h / 2 });
          break;
        case 'triangle': {
          const isFlipped = curY < startY;
          finalObj = new fabric.Triangle({ ...commonProps, width: w, height: h, flipY: isFlipped });
          break;
        }
        case 'polygon': {
          const pts = [];
          for (let i = 0; i < 6; i++) {
            const a = (Math.PI * 2 * i) / 6 - Math.PI / 2;
            pts.push({ x: 50 + 50 * Math.cos(a), y: 50 + 50 * Math.sin(a) });
          }
          finalObj = new fabric.Polygon(pts, { ...commonProps, scaleX: w / 100, scaleY: h / 100 });
          break;
        }
      }

      if (finalObj) {
        canvas.add(finalObj);
        canvas.setActiveObject(finalObj);
        canvas.renderAll();
        try { useCanvasStore.getState().pushHistory('Фігура'); } catch {}
      }
      useToolStore.getState().setTool('select');
    }
  }, [activeTool, activeShapeType, shape, zoom]);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (e.ctrlKey) {
      e.preventDefault();
      setZoom(zoom + (e.deltaY > 0 ? -0.05 : 0.05));
    }
  }, [zoom, setZoom]);

  useEffect(() => {
    const onGlobalMouseUp = (e: MouseEvent) => {
      handleCanvasMouseUp(e);
      if (ghostObjectRef.current || snapGuidesRef.current.guides.length > 0) {
        if (fabricRef.current) {
          if (ghostObjectRef.current) {
            fabricRef.current.remove(ghostObjectRef.current);
            ghostObjectRef.current = null;
          }
          snapGuidesRef.current = { guides: [], markers: [] };
          dragStartPosRef.current = null;
          fabricRef.current.requestRenderAll();
        }
      }
    };
    window.addEventListener('mouseup', onGlobalMouseUp);
    return () => window.removeEventListener('mouseup', onGlobalMouseUp);
  }, [handleCanvasMouseUp]);

  return (
    <div className="canvas-workspace" id="canvas-workspace">
      <div
        className="canvas-container"
        ref={containerRef}
        onWheel={handleWheel}
        onMouseDown={handleCanvasMouseDown}
        onMouseMove={handleCanvasMouseMove}
        onMouseLeave={handleCanvasMouseLeave}
        style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
      >
        <canvas ref={canvasRef} id="main-canvas" />
      </div>

      {/* ── Eyedropper Magnifier Loupe HUD ── */}
      {loupe.visible && activeTool === 'eyedropper' && (
        <div className="canvas-loupe-hud" style={{ left: loupe.screenX, top: loupe.screenY }}>
          <div className="loupe-circle">
            <div className="loupe-grid">
              {loupe.grid.flatMap((row, rIdx) =>
                row.map((hex, cIdx) => (
                  <div
                    key={`${rIdx}-${cIdx}`}
                    className="loupe-pixel"
                    style={{ backgroundColor: hex }}
                  />
                ))
              )}
            </div>
            <div className="loupe-crosshair">
              <div className="loupe-target-box" />
            </div>
          </div>
          <div className="loupe-badge">
            <span className="loupe-preview-swatch" style={{ backgroundColor: loupe.color }} />
            <span className="loupe-hex-text">{loupe.color.toUpperCase()}</span>
          </div>
        </div>
      )}
    </div>
  );
}
