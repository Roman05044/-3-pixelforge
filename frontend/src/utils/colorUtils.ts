/** Допоміжні утиліти для роботи з кольорами */

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16),
  } : null;
}

export function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(x => {
    const hex = x.toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('');
}

export function hexToHsl(hex: string): { h: number; s: number; l: number } | null {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;

  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

/** Запуск нативної піпетки Chromium EyeDropper (як у палітрі) */
export async function triggerNativeEyeDropper(): Promise<string | null> {
  if (typeof window !== 'undefined' && 'EyeDropper' in window) {
    try {
      const eyeDropper = new (window as any).EyeDropper();
      const result = await eyeDropper.open();
      if (result && result.sRGBHex) {
        return result.sRGBHex;
      }
    } catch {
      // Скасовано користувачем (Escape)
      return null;
    }
  }
  return null;
}

/** Вибірка сітки пікселів навколо точки на полотні для лупи */
export function samplePixelGrid(
  canvas: any,
  canvasX: number,
  canvasY: number,
  gridRadius = 4
): { centerColor: string; grid: string[][] } {
  const size = gridRadius * 2 + 1;
  const defaultGrid = Array.from({ length: size }, () => Array(size).fill('#ffffff'));

  if (!canvas) return { centerColor: '#ffffff', grid: defaultGrid };

  try {
    const ctx = canvas.getContext();
    if (!ctx) return { centerColor: '#ffffff', grid: defaultGrid };

    const dpr = canvas.getRetinaScaling ? canvas.getRetinaScaling() : (window.devicePixelRatio || 1);
    const startX = Math.round((canvasX - gridRadius) * dpr);
    const startY = Math.round((canvasY - gridRadius) * dpr);
    const rawSize = Math.max(1, Math.round(size * dpr));

    const clampedX = Math.max(0, Math.min(ctx.canvas.width - rawSize, startX));
    const clampedY = Math.max(0, Math.min(ctx.canvas.height - rawSize, startY));

    const imgData = ctx.getImageData(clampedX, clampedY, rawSize, rawSize);
    const grid: string[][] = [];
    let centerColor = '#ffffff';

    for (let dy = 0; dy < size; dy++) {
      const row: string[] = [];
      for (let dx = 0; dx < size; dx++) {
        const sampleX = Math.min(rawSize - 1, Math.max(0, Math.round(dx * dpr)));
        const sampleY = Math.min(rawSize - 1, Math.max(0, Math.round(dy * dpr)));
        const idx = (sampleY * rawSize + sampleX) * 4;
        const r = imgData.data[idx] ?? 255;
        const g = imgData.data[idx + 1] ?? 255;
        const b = imgData.data[idx + 2] ?? 255;
        const hex = rgbToHex(r, g, b);
        row.push(hex);
        if (dx === gridRadius && dy === gridRadius) {
          centerColor = hex;
        }
      }
      grid.push(row);
    }

    return { centerColor, grid };
  } catch {
    return { centerColor: '#ffffff', grid: defaultGrid };
  }
}

