import * as fabric from 'fabric';

export interface SnapGuide {
  type: 'vertical' | 'horizontal';
  pos: number;
  start: number;
  end: number;
  isCenter?: boolean;
}

export interface SnapMarker {
  x: number;
  y: number;
  type: 'corner' | 'midpoint' | 'center' | 'perpendicular';
}

export interface SnapResult {
  left: number;
  top: number;
  guides: SnapGuide[];
  markers: SnapMarker[];
}

interface ObjectBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
  centerX: number;
  centerY: number;
  width: number;
  height: number;
  corners: {
    tl: { x: number; y: number };
    tr: { x: number; y: number };
    br: { x: number; y: number };
    bl: { x: number; y: number };
  };
  midpoints: {
    mt: { x: number; y: number };
    mb: { x: number; y: number };
    ml: { x: number; y: number };
    mr: { x: number; y: number };
  };
}

/** Отримання розширених геометричних меж та ключових точок об'єкта */
function getObjectBounds(obj: fabric.FabricObject, customLeft?: number, customTop?: number): ObjectBounds {
  const width = obj.getScaledWidth();
  const height = obj.getScaledHeight();
  const left = customLeft !== undefined ? customLeft : (obj.left || 0);
  const top = customTop !== undefined ? customTop : (obj.top || 0);
  const right = left + width;
  const bottom = top + height;
  const centerX = left + width / 2;
  const centerY = top + height / 2;

  return {
    left,
    top,
    right,
    bottom,
    centerX,
    centerY,
    width,
    height,
    corners: {
      tl: { x: left, y: top },
      tr: { x: right, y: top },
      br: { x: right, y: bottom },
      bl: { x: left, y: bottom },
    },
    midpoints: {
      mt: { x: centerX, y: top },
      mb: { x: centerX, y: bottom },
      ml: { x: left, y: centerY },
      mr: { x: right, y: centerY },
    },
  };
}

/**
 * Розраховує AutoCAD-подібну прив'язку (кути, ребра, перпендикуляри, центри)
 * між активним об'єктом та іншими об'єктами на полотні.
 */
export function calculateSnapping(
  target: fabric.FabricObject,
  canvas: fabric.Canvas,
  canvasWidth: number,
  canvasHeight: number,
  threshold = 10
): SnapResult {
  const currentLeft = target.left || 0;
  const currentTop = target.top || 0;

  const tBounds = getObjectBounds(target, currentLeft, currentTop);
  const guides: SnapGuide[] = [];
  const markers: SnapMarker[] = [];

  // Отримуємо всі інші об'єкти на полотні (крім активного, прев'ю-форм та фантомів)
  const otherObjects = canvas.getObjects().filter((obj: any) => {
    return (
      obj !== target &&
      obj.id !== 'preview_shape' &&
      obj.id !== 'preview_ghost' &&
      obj.visible !== false &&
      obj.selectable !== false
    );
  });

  const otherBoundsList: ObjectBounds[] = otherObjects.map(obj => getObjectBounds(obj));

  // Додаємо також прив'язку до полотна (центри та межі)
  const canvasCenterBounds: ObjectBounds = {
    left: 0,
    top: 0,
    right: canvasWidth,
    bottom: canvasHeight,
    centerX: canvasWidth / 2,
    centerY: canvasHeight / 2,
    width: canvasWidth,
    height: canvasHeight,
    corners: {
      tl: { x: 0, y: 0 },
      tr: { x: canvasWidth, y: 0 },
      br: { x: canvasWidth, y: canvasHeight },
      bl: { x: 0, y: canvasHeight },
    },
    midpoints: {
      mt: { x: canvasWidth / 2, y: 0 },
      mb: { x: canvasWidth / 2, y: canvasHeight },
      ml: { x: 0, y: canvasHeight / 2 },
      mr: { x: canvasWidth, y: canvasHeight / 2 },
    },
  };

  // ── 1. AutoCAD 2D Corner-to-Corner Snap (Пряме стикування кутів) ─────────────
  let cornerSnapped = false;
  let bestCornerDist = threshold;
  let cornerDeltaX = 0;
  let cornerDeltaY = 0;
  let cornerMarkerPos: { x: number; y: number } | null = null;
  let cornerGuideH: SnapGuide | null = null;
  let cornerGuideV: SnapGuide | null = null;

  const targetCornerEntries = Object.entries(tBounds.corners);

  for (const b of otherBoundsList) {
    const otherCornerEntries = Object.entries(b.corners);

    for (const [, tCorner] of targetCornerEntries) {
      for (const [, oCorner] of otherCornerEntries) {
        const dx = oCorner.x - tCorner.x;
        const dy = oCorner.y - tCorner.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= bestCornerDist) {
          bestCornerDist = dist;
          cornerDeltaX = dx;
          cornerDeltaY = dy;
          cornerSnapped = true;
          cornerMarkerPos = { x: oCorner.x, y: oCorner.y };

          const startX = Math.min(tBounds.left, b.left) - 20;
          const endX = Math.max(tBounds.right, b.right) + 20;
          const startY = Math.min(tBounds.top, b.top) - 20;
          const endY = Math.max(tBounds.bottom, b.bottom) + 20;

          cornerGuideH = { type: 'horizontal', pos: oCorner.y, start: startX, end: endX };
          cornerGuideV = { type: 'vertical', pos: oCorner.x, start: startY, end: endY };
        }
      }
    }
  }

  if (cornerSnapped && cornerMarkerPos && cornerGuideH && cornerGuideV) {
    markers.push({ x: cornerMarkerPos.x, y: cornerMarkerPos.y, type: 'corner' });
    guides.push(cornerGuideH);
    guides.push(cornerGuideV);

    return {
      left: currentLeft + cornerDeltaX,
      top: currentTop + cornerDeltaY,
      guides,
      markers,
    };
  }

  // ── 2. Одновимірне вирівнювання по осях X та Y (Edge & Center Alignment) ────
  let snapX = currentLeft;
  let snapY = currentTop;

  let minDiffX = threshold;
  let minDiffY = threshold;

  // Точки прив'язки X для цільового об'єкта
  const targetXPoints = [
    { name: 'left', val: tBounds.left, offset: 0 },
    { name: 'center', val: tBounds.centerX, offset: tBounds.width / 2, isCenter: true },
    { name: 'right', val: tBounds.right, offset: tBounds.width },
  ];

  // Точки прив'язки Y для цільового об'єкта
  const targetYPoints = [
    { name: 'top', val: tBounds.top, offset: 0 },
    { name: 'center', val: tBounds.centerY, offset: tBounds.height / 2, isCenter: true },
    { name: 'bottom', val: tBounds.bottom, offset: tBounds.height },
  ];

  const allTargetsToCheck = [...otherBoundsList, canvasCenterBounds];

  // Перевірка осі X
  for (const b of allTargetsToCheck) {
    const otherXPoints = [
      { name: 'left', val: b.left, isCenter: false },
      { name: 'center', val: b.centerX, isCenter: true },
      { name: 'right', val: b.right, isCenter: false },
    ];

    for (const tPt of targetXPoints) {
      for (const oPt of otherXPoints) {
        const diff = Math.abs(tPt.val - oPt.val);
        if (diff < minDiffX) {
          minDiffX = diff;
          snapX = oPt.val - tPt.offset;

          const startY = Math.min(tBounds.top, b.top) - 20;
          const endY = Math.max(tBounds.bottom, b.bottom) + 20;

          // Очищаємо попередні вертикальні напрямні
          const vIdx = guides.findIndex(g => g.type === 'vertical');
          if (vIdx !== -1) guides.splice(vIdx, 1);

          guides.push({
            type: 'vertical',
            pos: oPt.val,
            start: startY,
            end: endY,
            isCenter: tPt.isCenter && oPt.isCenter,
          });

          // Якщо точки є кутами або краями, додаємо маркер
          if (!tPt.isCenter && !oPt.isCenter) {
            markers.push({ x: oPt.val, y: tBounds.centerY, type: 'perpendicular' });
          } else if (tPt.isCenter && oPt.isCenter) {
            markers.push({ x: oPt.val, y: tBounds.centerY, type: 'center' });
          }
        }
      }
    }
  }

  // Перевірка осі Y
  for (const b of allTargetsToCheck) {
    const otherYPoints = [
      { name: 'top', val: b.top, isCenter: false },
      { name: 'center', val: b.centerY, isCenter: true },
      { name: 'bottom', val: b.bottom, isCenter: false },
    ];

    for (const tPt of targetYPoints) {
      for (const oPt of otherYPoints) {
        const diff = Math.abs(tPt.val - oPt.val);
        if (diff < minDiffY) {
          minDiffY = diff;
          snapY = oPt.val - tPt.offset;

          const startX = Math.min(tBounds.left, b.left) - 20;
          const endX = Math.max(tBounds.right, b.right) + 20;

          const hIdx = guides.findIndex(g => g.type === 'horizontal');
          if (hIdx !== -1) guides.splice(hIdx, 1);

          guides.push({
            type: 'horizontal',
            pos: oPt.val,
            start: startX,
            end: endX,
            isCenter: tPt.isCenter && oPt.isCenter,
          });

          if (!tPt.isCenter && !oPt.isCenter) {
            markers.push({ x: tBounds.centerX, y: oPt.val, type: 'perpendicular' });
          } else if (tPt.isCenter && oPt.isCenter) {
            markers.push({ x: tBounds.centerX, y: oPt.val, type: 'center' });
          }
        }
      }
    }
  }

  return {
    left: snapX,
    top: snapY,
    guides,
    markers,
  };
}

/**
 * Відображення напрямних ліній та AutoCAD OSNAP-маркерів поверх полотна.
 */
export function drawSnapGuidelines(
  ctx: CanvasRenderingContext2D,
  guides: SnapGuide[],
  markers: SnapMarker[]
) {
  if (guides.length === 0 && markers.length === 0) return;

  ctx.save();

  // ── Малювання неонових напрямних ліній ─────────────────────────────────────
  guides.forEach(g => {
    ctx.beginPath();
    ctx.strokeStyle = g.isCenter ? '#ff2a85' : '#00f2fe';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);

    ctx.shadowColor = g.isCenter ? 'rgba(255, 42, 133, 0.6)' : 'rgba(0, 242, 254, 0.6)';
    ctx.shadowBlur = 4;

    if (g.type === 'vertical') {
      ctx.moveTo(Math.round(g.pos) + 0.5, Math.round(g.start));
      ctx.lineTo(Math.round(g.pos) + 0.5, Math.round(g.end));
    } else {
      ctx.moveTo(Math.round(g.start), Math.round(g.pos) + 0.5);
      ctx.lineTo(Math.round(g.end), Math.round(g.pos) + 0.5);
    }
    ctx.stroke();
  });

  // ── Малювання AutoCAD OSNAP маркерів ───────────────────────────────────────
  ctx.setLineDash([]);
  markers.forEach(m => {
    const x = Math.round(m.x);
    const y = Math.round(m.y);

    if (m.type === 'corner') {
      // Квадратний маркер кутового стикування AutoCAD (Endpoint)
      ctx.strokeStyle = '#00f2fe';
      ctx.lineWidth = 2;
      ctx.fillStyle = 'rgba(0, 242, 254, 0.35)';
      ctx.shadowColor = '#00f2fe';
      ctx.shadowBlur = 6;

      ctx.fillRect(x - 5, y - 5, 10, 10);
      ctx.strokeRect(x - 5, y - 5, 10, 10);
    } else if (m.type === 'perpendicular') {
      // Символ перпендикулярності ⌐
      ctx.strokeStyle = '#00f2fe';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#00f2fe';
      ctx.shadowBlur = 4;

      ctx.beginPath();
      ctx.moveTo(x - 6, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y - 6);
      ctx.stroke();
    } else if (m.type === 'center') {
      // Коло з перехрестям (Center)
      ctx.strokeStyle = '#ff2a85';
      ctx.lineWidth = 1.5;
      ctx.shadowColor = '#ff2a85';
      ctx.shadowBlur = 5;

      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x - 6, y);
      ctx.lineTo(x + 6, y);
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x, y + 6);
      ctx.stroke();
    }
  });

  ctx.restore();
}
