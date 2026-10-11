import { useState } from 'react';
import { useCanvasStore } from '../../stores/canvasStore';


/** Віджет шарів */
export default function LayersWidget() {
  const {
    layers, activeLayerId, setActiveLayer,
    selectedObjectIds, setSelectedObjects,
    toggleLayerVisibility, toggleLayerLock, setLayerOpacity,
    reorderLayers, updateLayer,
  } = useCanvasStore();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const activeLayer = layers.find(l => l.id === activeLayerId) || layers.find(l => selectedObjectIds.includes(l.id));

  const handleLayerClick = (layerId: string, e: React.MouseEvent) => {
    if (e.shiftKey) {
      if (selectedObjectIds.length > 0) {
        const lastSelected = selectedObjectIds[selectedObjectIds.length - 1];
        const lastIdx = layers.findIndex(l => l.id === lastSelected);
        const curIdx = layers.findIndex(l => l.id === layerId);
        if (lastIdx !== -1 && curIdx !== -1) {
          const start = Math.min(lastIdx, curIdx);
          const end = Math.max(lastIdx, curIdx);
          const rangeIds = layers.slice(start, end + 1).map(l => l.id);
          const merged = Array.from(new Set([...selectedObjectIds, ...rangeIds]));
          setSelectedObjects(merged);
          return;
        }
      }
      const newSelected = selectedObjectIds.includes(layerId)
        ? selectedObjectIds.filter(id => id !== layerId)
        : [...selectedObjectIds, layerId];
      setSelectedObjects(newSelected);
    } else if (e.ctrlKey || e.metaKey) {
      const newSelected = selectedObjectIds.includes(layerId)
        ? selectedObjectIds.filter(id => id !== layerId)
        : [...selectedObjectIds, layerId];
      setSelectedObjects(newSelected);
    } else {
      setActiveLayer(layerId);
      setSelectedObjects([layerId]);
    }
  };

  const handleOpacityChange = (val: number) => {
    const targets = selectedObjectIds.length > 0 ? selectedObjectIds : (activeLayerId ? [activeLayerId] : []);
    targets.forEach(id => setLayerOpacity(id, val));
  };

  return (
    <div className="layers-widget">

      <div className="widget-row" style={{ marginBottom: '6px' }}>
        <label>Прозорість</label>
        <input
          type="range" min={0} max={1} step={0.01}
          value={activeLayer?.opacity ?? 1}
          onChange={(e) => handleOpacityChange(parseFloat(e.target.value))}
          style={{ flex: 1 }}
        />
        <span style={{ fontSize: '10px', color: 'var(--text-secondary)', minWidth: '28px', textAlign: 'right' }}>
          {Math.round((activeLayer?.opacity ?? 1) * 100)}%
        </span>
      </div>

      {/* Список шарів */}
      <div className="layer-list-widget">
        {layers.map((layer, idx) => {
          const isSelected = selectedObjectIds.includes(layer.id) || layer.id === activeLayerId;
          return (
            <div
              key={layer.id}
              className={`layer-row ${isSelected ? 'active selected' : ''} ${!layer.visible ? 'dimmed' : ''}`}
              onClick={(e) => handleLayerClick(layer.id, e)}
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
          );
        })}
      </div>

    </div>
  );
}
