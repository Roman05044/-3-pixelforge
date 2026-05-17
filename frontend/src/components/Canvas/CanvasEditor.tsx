import { useEffect, useRef, useCallback } from 'react';
import * as fabric from 'fabric';
import { useCanvasStore } from '../../stores/canvasStore';
import { useToolStore } from '../../stores/toolStore';
import type { LayerData } from '../../types/canvas';
import './CanvasEditor.css';

/**
 * Reconciles the Zustand layers store state directly with the actual objects on the Fabric.js canvas,
 * making the canvas the single source of truth and completely eliminating phantom/duplicate layers.
 */
const reconcileLayersWithCanvas = (canvas: fabric.Canvas) => {
  if ((canvas as any).isRestoring) return;

  const canvasObjects = canvas.getObjects().filter((obj: any) => obj.id !== 'preview_shape');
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

  useCanvasStore.setState({
    layers: newLayers,
    activeLayerId: (canvas.getActiveObject() as any)?.id || store.activeLayerId
  });
};


export default function CanvasEditor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fabricRef = useRef<fabric.Canvas | null>(null);
  const initializedRef = useRef(false);
  const shapeStartRef = useRef<{ x: number; y: number } | null>(null);
  const shapePreviewRef = useRef<fabric.FabricObject | null>(null);

  const { canvasWidth, canvasHeight, backgroundColor, zoom, setZoom, setFabricCanvas, layers, activeLayerId } = useCanvasStore();
  const activeTool = useToolStore(s => s.activeTool);
  const activeShapeType = useToolStore(s => s.activeShapeType);
  const brush = useToolStore(s => s.brush);
  const foregroundColor = useToolStore(s => s.foregroundColor);
  const bgColor = useToolStore(s => s.backgroundColor);
  const shape = useToolStore(s => s.shape);



  useEffect(() => {
    if (!canvasRef.current || initializedRef.current) return;
    initializedRef.current = true;

    const canvas = new fabric.Canvas(canvasRef.current, {
      width: canvasWidth, height: canvasHeight,
      backgroundColor, selection: true, preserveObjectStacking: true,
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
            // Ініціалізувати історію, щоб працювали undo/redo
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

    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); useCanvasStore.getState().undo(); }
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') { e.preventDefault(); useCanvasStore.getState().redo(); }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const objs = canvas.getActiveObjects();
        if (objs.length > 0) { objs.forEach(o => canvas.remove(o)); canvas.discardActiveObject(); canvas.renderAll(); }
      }
      const toolKeys: Record<string, any> = { v: 'select', b: 'brush', t: 'text', u: 'shape', i: 'eyedropper', g: 'fill' };
      const k = e.key.toLowerCase();
      if (toolKeys[k] && !e.ctrlKey && !e.metaKey) useToolStore.getState().setTool(toolKeys[k]);
    };

    document.addEventListener('keydown', handleKeyDown);

    canvas.on('object:modified', () => { 
      try { 
        useCanvasStore.getState().pushHistory('Змінено'); 
        reconcileLayersWithCanvas(canvas);
      } catch {} 
    });

    canvas.on('path:created', (e: any) => { 
      try { 
        if (e.path && !e.path.id) {
           e.path.id = `layer_${Date.now()}_${Math.random()}`;
        }
        reconcileLayersWithCanvas(canvas);
        useCanvasStore.getState().pushHistory('Малювання'); 
      } catch {} 
    });

    canvas.on('object:added', (e: any) => {
      if ((canvas as any).isRestoring) return;
      const obj = e.target;
      if (!obj || obj.id === 'preview_shape') return;
      if (!obj.id) obj.id = `layer_${Date.now()}_${Math.random()}`;
      reconcileLayersWithCanvas(canvas);
    });

    canvas.on('object:removed', (e: any) => {
      if ((canvas as any).isRestoring) return;
      const obj = e.target;
      if (!obj || obj.id === 'preview_shape') return;
      reconcileLayersWithCanvas(canvas);
    });

    // Синхронізувати виділення з активним шаром у Zustand
    canvas.on('selection:created', (e: any) => {
      if (e.selected && e.selected.length === 1) {
        useCanvasStore.setState({ activeLayerId: e.selected[0].id });
      } else {
        useCanvasStore.setState({ activeLayerId: null });
      }
    });

    canvas.on('selection:updated', (e: any) => {
      if (e.selected && e.selected.length === 1) {
        useCanvasStore.setState({ activeLayerId: e.selected[0].id });
      } else {
        useCanvasStore.setState({ activeLayerId: null });
      }
    });

    canvas.on('selection:cleared', () => {
      useCanvasStore.setState({ activeLayerId: null });
    });

    return () => { document.removeEventListener('keydown', handleKeyDown); canvas.dispose(); initializedRef.current = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { const c = fabricRef.current; if (!c) return; c.setDimensions({ width: canvasWidth, height: canvasHeight }); c.renderAll(); }, [canvasWidth, canvasHeight]);
  useEffect(() => { const c = fabricRef.current; if (!c) return; c.backgroundColor = backgroundColor; c.renderAll(); }, [backgroundColor]);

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

  // Select object on canvas when layer is clicked
  useEffect(() => {
    const c = fabricRef.current;
    if (!c || !activeLayerId) return;
    const obj = c.getObjects().find((o: any) => o.id === activeLayerId);
    if (obj && c.getActiveObject() !== obj) {
      c.setActiveObject(obj);
      c.renderAll();
    }
  }, [activeLayerId]);

  // Tool switching — cursor
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    canvas.isDrawingMode = false;
    canvas.selection = true;
    canvas.defaultCursor = 'default';
    canvas.hoverCursor = 'move';
    shapeStartRef.current = null;
    if (shapePreviewRef.current) { try { canvas.remove(shapePreviewRef.current); } catch {} shapePreviewRef.current = null; }

    switch (activeTool) {
      case 'brush': {
        canvas.isDrawingMode = true;
        const pb = new fabric.PencilBrush(canvas);
        pb.width = brush.size;
        pb.color = foregroundColor;
        canvas.freeDrawingBrush = pb;
        // SVG cursor з кружком
        const r = Math.max(2, brush.size / 2);
        const sz = Math.max(16, brush.size + 4);
        const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${sz}' height='${sz}'><circle cx='${sz/2}' cy='${sz/2}' r='${r}' fill='none' stroke='white' stroke-width='1.5'/><circle cx='${sz/2}' cy='${sz/2}' r='${Math.max(1,r-1)}' fill='none' stroke='rgba(0,0,0,0.5)' stroke-width='0.5'/></svg>`;
        canvas.freeDrawingCursor = `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${sz/2} ${sz/2}, crosshair`;
        break;
      }
      case 'select': canvas.selection = true; canvas.defaultCursor = 'default'; canvas.skipTargetFind = false; break;
      case 'text': canvas.defaultCursor = 'text'; canvas.selection = false; canvas.skipTargetFind = false; break;
      case 'shape': canvas.defaultCursor = 'crosshair'; canvas.selection = false; canvas.skipTargetFind = true; break;
      case 'eyedropper': canvas.defaultCursor = 'crosshair'; canvas.selection = false; canvas.skipTargetFind = true; break;
      case 'fill': canvas.defaultCursor = 'crosshair'; canvas.selection = false; canvas.skipTargetFind = false; break;
      case 'fill': canvas.defaultCursor = 'crosshair'; canvas.selection = false; break;
    }
    canvas.renderAll();
  }, [activeTool, brush, foregroundColor, bgColor, backgroundColor]);

  // Mouse handler — lines (два кліки), фігури, текст, піпетка, заливка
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
        });
        canvas.add(txt); canvas.setActiveObject(txt); txt.enterEditing(); canvas.renderAll();
        pushH('Текст'); useToolStore.getState().setTool('select');
        break;
      }
      case 'shape': {
        shapeStartRef.current = { x, y };
        
        let previewObj: fabric.FabricObject | null = null;
        const commonProps = {
          id: 'preview_shape',
          left: x, top: y, fill: 'transparent', stroke: foregroundColor, 
          strokeWidth: 1, strokeDashArray: [5, 5], opacity: 0.8,
          selectable: false, evented: false, originX: 'left' as any, originY: 'top' as any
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
        try {
          const el = canvas.getElement(); const ctx = el.getContext('2d');
          const dpr = window.devicePixelRatio || 1;
          if (ctx) { const px = ctx.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data; const hex = `#${px[0].toString(16).padStart(2,'0')}${px[1].toString(16).padStart(2,'0')}${px[2].toString(16).padStart(2,'0')}`; useToolStore.getState().setForegroundColor(hex); }
        } catch {}
        const prev = useToolStore.getState().previousTool;
        if (prev && prev !== 'eyedropper') useToolStore.getState().setTool(prev);
        break;
      }
      case 'fill': {
        const objs = canvas.getActiveObjects();
        if (objs.length > 0) { objs.forEach(o => o.set('fill', foregroundColor)); canvas.renderAll(); pushH('Заливка'); }
        break;
      }
    }
  }, [activeTool, activeShapeType, foregroundColor, shape, zoom]);

  const handleCanvasMouseMove = useCallback((e: React.MouseEvent) => {
    if (activeTool !== 'shape' || !shapeStartRef.current || !shapePreviewRef.current) return;
    const canvas = fabricRef.current;
    if (!canvas || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / zoom;
    const y = (e.clientY - rect.top) / zoom;
    
    const startX = shapeStartRef.current.x;
    const startY = shapeStartRef.current.y;
    
    const minX = Math.min(x, startX);
    const minY = Math.min(y, startY);
    const w = Math.abs(x - startX);
    const h = Math.abs(y - startY);
    
    const obj = shapePreviewRef.current;
    if (activeShapeType === 'line') {
      (obj as fabric.Line).set({ x2: x, y2: y });
    } else if (activeShapeType === 'ellipse') {
      obj.set({ left: minX, top: minY, rx: w/2, ry: h/2 });
    } else if (activeShapeType === 'triangle') {
      const isFlipped = y < startY;
      obj.set({ left: minX, top: minY, width: w, height: h, flipY: isFlipped });
    } else if (activeShapeType === 'polygon') {
      obj.set({ left: minX, top: minY, scaleX: w / 100, scaleY: h / 100 });
    } else {
      obj.set({ left: minX, top: minY, width: w, height: h });
    }
    canvas.renderAll();
  }, [activeTool, activeShapeType, zoom]);

  const handleCanvasMouseUp = useCallback((e: MouseEvent | React.MouseEvent) => {
    if (activeTool === 'shape' && shapeStartRef.current && shapePreviewRef.current) {
      const canvas = fabricRef.current;
      if (!canvas || !containerRef.current) return;
      
      const rect = containerRef.current.getBoundingClientRect();
      const x = (e.clientX - rect.left) / zoom;
      const y = (e.clientY - rect.top) / zoom;
      
      const startX = shapeStartRef.current.x;
      const startY = shapeStartRef.current.y;
      
      const minX = Math.min(x, startX);
      const minY = Math.min(y, startY);
      const w = Math.abs(x - startX);
      const h = Math.abs(y - startY);

      canvas.remove(shapePreviewRef.current);
      shapePreviewRef.current = null;
      shapeStartRef.current = null;
      
      if (w < 5 && h < 5 && activeShapeType !== 'line') return;

      let finalObj: fabric.FabricObject | null = null;
      const commonProps = {
        left: minX, top: minY, fill: shape.fill, stroke: shape.stroke, 
        strokeWidth: shape.strokeWidth, opacity: shape.opacity,
        originX: 'left' as any, originY: 'top' as any,
        strokeLineJoin: (['triangle', 'polygon'].includes(activeShapeType) ? 'round' : undefined) as any
      };

      switch (activeShapeType) {
        case 'line':
          finalObj = new fabric.Line([startX, startY, x, y], { ...commonProps, fill: undefined });
          break;
        case 'rectangle':
          finalObj = new fabric.Rect({ ...commonProps, width: w, height: h, rx: shape.cornerRadius, ry: shape.cornerRadius });
          break;
        case 'ellipse':
          finalObj = new fabric.Ellipse({ ...commonProps, rx: w/2, ry: h/2 });
          break;
        case 'triangle': {
          const isFlipped = y < startY;
          finalObj = new fabric.Triangle({ ...commonProps, width: w, height: h, flipY: isFlipped });
          break;
        }
        case 'polygon': {
          const pts = [];
          for (let i = 0; i < 6; i++) { 
            const a = (Math.PI * 2 * i) / 6 - Math.PI / 2; 
            pts.push({ x: 50 + 50 * Math.cos(a), y: 50 + 50 * Math.sin(a) }); 
          }
          finalObj = new fabric.Polygon(pts, { ...commonProps, scaleX: w/100, scaleY: h/100 }); 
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
  }, [activeTool, activeShapeType, shape, zoom, foregroundColor]);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (e.ctrlKey) { e.preventDefault(); setZoom(zoom + (e.deltaY > 0 ? -0.05 : 0.05)); }
  }, [zoom, setZoom]);

  useEffect(() => {
    const onGlobalMouseUp = (e: MouseEvent) => handleCanvasMouseUp(e);
    window.addEventListener('mouseup', onGlobalMouseUp);
    return () => window.removeEventListener('mouseup', onGlobalMouseUp);
  }, [handleCanvasMouseUp]);

  return (
    <div className="canvas-workspace" id="canvas-workspace">
      <div className="canvas-container" ref={containerRef}
        onWheel={handleWheel} onMouseDown={handleCanvasMouseDown} onMouseMove={handleCanvasMouseMove}
        style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}>
        <canvas ref={canvasRef} id="main-canvas" />
      </div>
    </div>
  );
}
