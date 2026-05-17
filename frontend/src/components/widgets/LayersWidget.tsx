import { useState } from 'react';
import { useCanvasStore } from '../../stores/canvasStore';


/** Віджет шарів */
export default function LayersWidget() {
  const {
    layers, activeLayerId, setActiveLayer,
    toggleLayerVisibility, toggleLayerLock, setLayerOpacity,
    reorderLayers, updateLayer,
  } = useCanvasStore();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const activeLayer = layers.find(l => l.id === activeLayerId);

  return (
    <div className="layers-widget">

      <div className="widget-row" style={{ marginBottom: '6px' }}>
        <label>Прозорість</label>
        <input
          type="range" min={0} max={1} step={0.01}
          value={activeLayer?.opacity ?? 1}
          onChange={(e) => activeLayerId && setLayerOpacity(activeLayerId, parseFloat(e.target.value))}
          style={{ flex: 1 }}
        />
        <span style={{ fontSize: '10px', color: 'var(--text-secondary)', minWidth: '28px', textAlign: 'right' }}>
          {Math.round((activeLayer?.opacity ?? 1) * 100)}%
        </span>
      </div>

      {/* Список шарів */}
      <div className="layer-list-widget">
        {layers.map((layer, idx) => (
          <div
            key={layer.id}
            className={`layer-row ${layer.id === activeLayerId ? 'active' : ''} ${!layer.visible ? 'dimmed' : ''}`}
            onClick={() => setActiveLayer(layer.id)}
            draggable
            onDragStart={() => setDragIdx(idx)}
            onDragOver={(e) => { e.preventDefault(); if (dragIdx !== null && dragIdx !== idx) { reorderLayers(dragIdx, idx); setDragIdx(idx); } }}
            onDragEnd={() => setDragIdx(null)}
          >
            <button
              className="layer-vis-btn"
              onClick={(e) => { e.stopPropagation(); toggleLayerVisibility(layer.id); }}
            >
              {layer.visible ? '👁' : '—'}
            </button>

            {editingId === layer.id ? (
              <input
                className="num-input"
                style={{ flex: 1, fontSize: '10px' }}
                defaultValue={layer.name}
                autoFocus
                onBlur={(e) => { updateLayer(layer.id, { name: e.target.value }); setEditingId(null); }}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              />
            ) : (
              <span
                className="layer-name-text"
                onDoubleClick={() => setEditingId(layer.id)}
              >
                {layer.name}
              </span>
            )}

            <button
              className="layer-lock-btn"
              onClick={(e) => { e.stopPropagation(); toggleLayerLock(layer.id); }}
              style={{ opacity: layer.locked ? 1 : 0.3 }}
            >
              {layer.locked ? '🔒' : '🔓'}
            </button>
          </div>
        ))}
      </div>

    </div>
  );
}
