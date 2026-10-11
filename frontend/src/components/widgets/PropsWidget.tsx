import { useEffect, useState } from 'react';
import { useToolStore } from '../../stores/toolStore';
import { useCanvasStore } from '../../stores/canvasStore';

/** Віджет властивостей — синхронізований з кольорами, працює на виділених об'єктах */
export default function PropsWidget() {
  const { activeTool, brush, shape, text, setBrushOption, setShapeOption, setTextOption, foregroundColor, setForegroundColor } = useToolStore();
  const { fabricCanvas } = useCanvasStore();
  const [selected, setSelected] = useState<any>(null);
  const [localOpacity, setLocalOpacity] = useState<number>(1);

  // Слухати виділення на canvas
  useEffect(() => {
    if (!fabricCanvas) return;
    const onSelect = () => {
      const obj = fabricCanvas.getActiveObject();
      setSelected(obj);
      if (obj) setLocalOpacity(obj.opacity ?? 1);
    };
    const onDeselect = () => setSelected(null);
    fabricCanvas.on('selection:created', onSelect);
    fabricCanvas.on('selection:updated', onSelect);
    fabricCanvas.on('selection:cleared', onDeselect);
    return () => {
      fabricCanvas.off('selection:created', onSelect);
      fabricCanvas.off('selection:updated', onSelect);
      fabricCanvas.off('selection:cleared', onDeselect);
    };
  }, [fabricCanvas]);

  // Оновити об'єкт на canvas
  const updateSelected = (prop: string, value: any) => {
    if (!selected || !fabricCanvas) return;
    selected.set(prop, value);
    if (prop === 'opacity') setLocalOpacity(value);
    fabricCanvas.renderAll();
  };

  const objType = selected?.type;
  const isMulti = objType === 'activeselection' || objType === 'activeSelection';
  const selectedCount = isMulti && selected.getObjects ? selected.getObjects().length : 1;
  const supportsCornerRadius = !isMulti && objType === 'rect';
  const supportsFill = isMulti || (objType && !['line', 'path'].includes(objType));

  return (
    <div className="props-widget">
      {/* Множинне виділення об'єктів */}
      {selected && isMulti && (
        <>
          <div className="widget-section-title">Виділено об'єктів ({selectedCount})</div>
          <div className="widget-row">
            <label>Прозорість</label>
            <input type="range" min={0} max={1} step={0.01} value={localOpacity}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                setLocalOpacity(v);
                selected.set('opacity', v);
                if (selected.getObjects) {
                  selected.getObjects().forEach((o: any) => o.set('opacity', v));
                }
                fabricCanvas?.renderAll();
              }}
              style={{ flex: 1 }} />
            <span style={{ fontSize: '10px', color: 'var(--text-secondary)', minWidth: '28px', textAlign: 'right' }}>
              {Math.round(localOpacity * 100)}%
            </span>
          </div>
          <div className="widget-row">
            <label>Заливка</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <div className="mini-color-box" style={{ background: foregroundColor }}>
                <input type="color" value={foregroundColor} onChange={(e) => {
                  const val = e.target.value;
                  setForegroundColor(val);
                  if (selected.getObjects) {
                    selected.getObjects().forEach((o: any) => {
                      if (!['line', 'path'].includes(o.type)) o.set('fill', val);
                    });
                  }
                  fabricCanvas?.renderAll();
                }} className="color-hidden-input" />
              </div>
              <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>{foregroundColor}</span>
            </div>
          </div>
          <div className="widget-row">
            <label>Позиція</label>
            <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>
              X:{Math.round(selected.left || 0)} Y:{Math.round(selected.top || 0)}
            </span>
          </div>
        </>
      )}

      {/* Властивості поодинокого виділеного об'єкта */}
      {selected && !isMulti && (
        <>
          <div className="widget-section-title">Об'єкт ({objType})</div>
          {supportsFill && (
            <div className="widget-row">
              <label>Заливка</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <div className="mini-color-box" style={{ background: selected.fill || '#000' }}>
                  <input type="color" value={selected.fill || '#000000'} onChange={(e) => { updateSelected('fill', e.target.value); setShapeOption('fill', e.target.value); }} className="color-hidden-input" />
                </div>
                <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>{selected.fill}</span>
              </div>
            </div>
          )}
          <div className="widget-row">
            <label>Бордюр</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <div className="mini-color-box" style={{ background: selected.stroke || '#fff' }}>
                <input type="color" value={selected.stroke || '#ffffff'} onChange={(e) => { updateSelected('stroke', e.target.value); setShapeOption('stroke', e.target.value); }} className="color-hidden-input" />
              </div>
              <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>{selected.stroke || '—'}</span>
            </div>
          </div>
          <div className="widget-row">
            <label>Товщина</label>
            <input type="number" className="num-input" value={selected.strokeWidth || 0}
              onChange={(e) => { const v = Math.max(0, parseInt(e.target.value) || 0); updateSelected('strokeWidth', v); setShapeOption('strokeWidth', v); }}
              min={0} max={9999} />
            <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>px</span>
          </div>
          <div className="widget-row">
            <label>Прозорість</label>
            <input type="range" min={0} max={1} step={0.01} value={localOpacity}
              onChange={(e) => updateSelected('opacity', parseFloat(e.target.value))}
              style={{ flex: 1 }} />
            <span style={{ fontSize: '10px', color: 'var(--text-secondary)', minWidth: '28px', textAlign: 'right' }}>
              {Math.round(localOpacity * 100)}%
            </span>
          </div>
          {supportsCornerRadius && (
            <div className="widget-row">
              <label>Закруглення</label>
              <input type="number" className="num-input" value={selected.rx || 0}
                onChange={(e) => { const v = Math.max(0, parseInt(e.target.value) || 0); updateSelected('rx', v); updateSelected('ry', v); setShapeOption('cornerRadius', v); }}
                min={0} />
              <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>px</span>
            </div>
          )}
          <div className="widget-row">
            <label>Позиція</label>
            <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>
              X:{Math.round(selected.left || 0)} Y:{Math.round(selected.top || 0)}
            </span>
          </div>
          <div className="widget-row">
            <label>Розмір</label>
            <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>
              {Math.round((selected.width || 0) * (selected.scaleX || 1))}×{Math.round((selected.height || 0) * (selected.scaleY || 1))}
            </span>
          </div>
        </>
      )}

      {/* Властивості інструменту (коли немає виділеного) */}
      {!selected && (activeTool === 'brush' || (activeTool as any) === 'eraser') && (
        <>
          <div className="widget-section-title">Пензель</div>
          <div className="widget-row">
            <label>Розмір</label>
            <input type="number" className="num-input" value={brush.size}
              onChange={(e) => setBrushOption('size', Math.max(1, parseInt(e.target.value) || 1))}
              min={1} max={500} />
            <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>px</span>
          </div>
          <div className="widget-row">
            <label>Прозорість</label>
            <input type="range" min={0} max={1} step={0.01} value={brush.opacity}
              onChange={(e) => setBrushOption('opacity', parseFloat(e.target.value))}
              style={{ flex: 1 }} />
            <span style={{ fontSize: '10px', color: 'var(--text-secondary)', minWidth: '28px', textAlign: 'right' }}>
              {Math.round(brush.opacity * 100)}%
            </span>
          </div>
          <div className="widget-row">
            <label>Колір</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <div className="mini-color-box" style={{ background: foregroundColor }}>
                <input type="color" value={foregroundColor} onChange={(e) => setForegroundColor(e.target.value)} className="color-hidden-input" />
              </div>
              <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>{foregroundColor}</span>
            </div>
          </div>
        </>
      )}

      {!selected && activeTool === 'shape' && (
        <>
          <div className="widget-section-title">Нова фігура</div>
          <div className="widget-row">
            <label>Заливка</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <div className="mini-color-box" style={{ background: shape.fill }}>
                <input type="color" value={shape.fill} onChange={(e) => setShapeOption('fill', e.target.value)} className="color-hidden-input" />
              </div>
              <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>{shape.fill}</span>
            </div>
          </div>
          <div className="widget-row">
            <label>Бордюр</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <div className="mini-color-box" style={{ background: shape.stroke }}>
                <input type="color" value={shape.stroke} onChange={(e) => setShapeOption('stroke', e.target.value)} className="color-hidden-input" />
              </div>
            </div>
          </div>
          <div className="widget-row">
            <label>Товщина</label>
            <input type="number" className="num-input" value={shape.strokeWidth}
              onChange={(e) => setShapeOption('strokeWidth', Math.max(0, parseInt(e.target.value) || 0))}
              min={0} />
            <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>px</span>
          </div>
        </>
      )}

      {!selected && activeTool === 'text' && (
        <>
          <div className="widget-section-title">Текст</div>
          <div className="widget-row">
            <label>Шрифт</label>
            <select value={text.fontFamily} onChange={(e) => setTextOption('fontFamily', e.target.value)}
              style={{ flex: 1, fontSize: '11px', background: 'var(--bg-tertiary)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)', borderRadius: '4px', padding: '3px' }}>
              <option value="Inter">Inter</option><option value="Arial">Arial</option><option value="Georgia">Georgia</option><option value="monospace">Monospace</option>
            </select>
          </div>
          <div className="widget-row">
            <label>Розмір</label>
            <input type="number" className="num-input" value={text.fontSize}
              onChange={(e) => setTextOption('fontSize', Math.max(8, parseInt(e.target.value) || 8))}
              min={8} max={500} />
            <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>px</span>
          </div>
        </>
      )}

      {!selected && ['select', 'eyedropper', 'fill'].includes(activeTool) && (
        <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', textAlign: 'center', padding: '8px 0' }}>
          Виділіть об'єкт або оберіть інструмент
        </div>
      )}
    </div>
  );
}
