import { useState } from 'react';
import { useCanvasStore } from '../../stores/canvasStore';
import type { BlendMode, LayerData } from '../../types/canvas';
import './LayerPanel.css';

const BLEND_MODES: { value: BlendMode; label: string }[] = [
  { value: 'source-over', label: 'Normal' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'darken', label: 'Darken' },
  { value: 'lighten', label: 'Lighten' },
  { value: 'color-dodge', label: 'Color Dodge' },
  { value: 'color-burn', label: 'Color Burn' },
  { value: 'hard-light', label: 'Hard Light' },
  { value: 'soft-light', label: 'Soft Light' },
  { value: 'difference', label: 'Difference' },
  { value: 'exclusion', label: 'Exclusion' },
];

export default function LayerPanel() {
  const {
    layers,
    activeLayerId,
    addLayer,
    removeLayer,
    setActiveLayer,
    toggleLayerVisibility,
    toggleLayerLock,
    setLayerOpacity,
    setLayerBlendMode,
    reorderLayers,
    groupLayers,
    ungroupLayer,
    flattenLayers,
  } = useCanvasStore();

  const [editingName, setEditingName] = useState<string | null>(null);
  const [selectedLayers, setSelectedLayers] = useState<string[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const handleAddLayer = () => {
    addLayer({ id: `layer_${Date.now()}_${Math.random()}`, name: 'New Layer', type: 'raster', visible: true, locked: false, opacity: 1, blendMode: 'source-over', objects: [] });
  };

  const handleDelete = () => {
    if (activeLayerId) {
      removeLayer(activeLayerId);
    }
  };

  const handleGroup = () => {
    const ids = selectedLayers.length > 1 ? selectedLayers : layers.filter(l => l.id === activeLayerId).map(l => l.id);
    if (ids.length > 1) {
      groupLayers(ids, 'Group');
      setSelectedLayers([]);
    }
  };

  const handleLayerClick = (id: string, e: React.MouseEvent) => {
    if (e.shiftKey) {
      setSelectedLayers(prev =>
        prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
      );
    } else {
      setActiveLayer(id);
      setSelectedLayers([id]);
    }
  };

  const handleDragStart = (index: number) => {
    setDragIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (dragIndex !== null && dragIndex !== index) {
      reorderLayers(dragIndex, index);
      setDragIndex(index);
    }
  };

  const handleDragEnd = () => {
    setDragIndex(null);
  };

  const renderLayer = (layer: LayerData, index: number) => {
    const isActive = layer.id === activeLayerId;
    const isSelected = selectedLayers.includes(layer.id);

    return (
      <div
        key={layer.id}
        className={`layer-item ${isActive ? 'active' : ''} ${isSelected ? 'selected' : ''} ${!layer.visible ? 'hidden-layer' : ''}`}
        onClick={(e) => handleLayerClick(layer.id, e)}
        draggable
        onDragStart={() => handleDragStart(index)}
        onDragOver={(e) => handleDragOver(e, index)}
        onDragEnd={handleDragEnd}
      >
        <button
          className={`layer-visibility ${layer.visible ? 'visible' : ''}`}
          onClick={(e) => { e.stopPropagation(); toggleLayerVisibility(layer.id); }}
          title={layer.visible ? 'Hide layer' : 'Show layer'}
        >
          {layer.visible ? '👁' : '👁‍🗨'}
        </button>

        <div className="layer-preview">
          {layer.type === 'group' ? '📁' : layer.type === 'text' ? 'T' : layer.type === 'image' ? '🖼' : '▪'}
        </div>

        <div className="layer-info">
          {editingName === layer.id ? (
            <input
              className="layer-name-input"
              defaultValue={layer.name}
              autoFocus
              onBlur={(e) => {
                useCanvasStore.getState().updateLayer(layer.id, { name: e.target.value });
                setEditingName(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              }}
            />
          ) : (
            <span
              className="layer-name"
              onDoubleClick={() => setEditingName(layer.id)}
            >
              {layer.name}
            </span>
          )}
        </div>

        <button
          className={`layer-lock ${layer.locked ? 'locked' : ''}`}
          onClick={(e) => { e.stopPropagation(); toggleLayerLock(layer.id); }}
          title={layer.locked ? 'Unlock' : 'Lock'}
        >
          {layer.locked ? '🔒' : '🔓'}
        </button>
      </div>
    );
  };

  const activeLayer = layers.find(l => l.id === activeLayerId);

  return (
    <div className="layer-panel" id="layer-panel">
      <div className="panel-title">Layers</div>

      {/* Blend Mode & Opacity */}
      <div className="layer-controls">
        <select
          className="blend-mode-select"
          value={activeLayer?.blendMode || 'source-over'}
          onChange={(e) => {
            if (activeLayerId) setLayerBlendMode(activeLayerId, e.target.value as BlendMode);
          }}
        >
          {BLEND_MODES.map(m => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>

        <div className="opacity-control">
          <label>Opacity</label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={activeLayer?.opacity ?? 1}
            onChange={(e) => {
              if (activeLayerId) setLayerOpacity(activeLayerId, parseFloat(e.target.value));
            }}
          />
          <span className="opacity-value">{Math.round((activeLayer?.opacity ?? 1) * 100)}%</span>
        </div>
      </div>

      {/* Layer List */}
      <div className="layer-list">
        {layers.map((layer, index) => renderLayer(layer, index))}
      </div>

      {/* Actions */}
      <div className="layer-actions">
        <button className="layer-action-btn" onClick={handleAddLayer} title="New Layer">
          ＋
        </button>
        <button className="layer-action-btn" onClick={handleDelete} title="Delete Layer">
          🗑
        </button>
        <button className="layer-action-btn" onClick={handleGroup} title="Group Layers">
          📁
        </button>
        {activeLayer?.type === 'group' && (
          <button className="layer-action-btn" onClick={() => ungroupLayer(activeLayerId!)} title="Ungroup">
            📂
          </button>
        )}
        <button className="layer-action-btn" onClick={flattenLayers} title="Flatten All">
          ⊟
        </button>
      </div>
    </div>
  );
}
