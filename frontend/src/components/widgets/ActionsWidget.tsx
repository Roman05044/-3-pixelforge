import { useState } from 'react';
import * as fabric from 'fabric';
import { useCanvasStore } from '../../stores/canvasStore';
import { useCollectionStore } from '../../stores/collectionStore';
import type { CollectionItem } from '../../types/collection';
import CollectionSaveModal from './CollectionSaveModal';

/** Віджет дій — замість ПКМ (групування, дублювання, видалення, колекції) */
export default function ActionsWidget() {
  const { fabricCanvas, layers, activeLayerId, groupLayers } = useCanvasStore();
  const { addCollection } = useCollectionStore();
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [activeObjsForModal, setActiveObjsForModal] = useState<any[]>([]);

  const handleGroup = () => {
    if (!fabricCanvas) return;
    const objects = fabricCanvas.getActiveObjects();
    if (objects.length < 2) return;

    try {
      fabricCanvas.discardActiveObject();
      objects.forEach((obj: any) => fabricCanvas.remove(obj));
      
      const group = new fabric.Group(objects);
      (group as any).id = `layer_${Date.now()}_${Math.random()}`;
      fabricCanvas.add(group);
      fabricCanvas.setActiveObject(group);
      fabricCanvas.renderAll();
      useCanvasStore.getState().pushHistory('Згруповано');
    } catch (err) {
      console.warn('Grouping failed:', err);
      const ids = layers.filter(l => l.id === activeLayerId).map(l => l.id);
      if (ids.length > 1) groupLayers(ids, 'Група');
    }
  };

  const handleUngroup = () => {
    if (!fabricCanvas) return;
    const active = fabricCanvas.getActiveObject();
    if (!active || active.type !== 'group') return;

    try {
      const group = active as any;
      fabricCanvas.remove(group);
      const items = group.removeAll();
      
      items.forEach((obj: any) => {
        if (!obj.id) obj.id = `layer_${Date.now()}_${Math.random()}`;
        fabricCanvas.add(obj);
      });
      
      const activeSelection = new fabric.ActiveSelection(items, { canvas: fabricCanvas });
      fabricCanvas.setActiveObject(activeSelection);
      fabricCanvas.renderAll();
      useCanvasStore.getState().pushHistory('Розгруповано');
    } catch (err) {
      console.warn('Ungrouping failed:', err);
    }
  };

  const handleDuplicate = () => {
    window.dispatchEvent(new CustomEvent('pixelforge:canvas-action', { detail: { action: 'duplicate' } }));
  };

  const handleDelete = () => {
    if (!fabricCanvas) return;
    const objs = fabricCanvas.getActiveObjects();
    if (objs.length === 0) return;
    objs.forEach((obj: any) => fabricCanvas.remove(obj));
    fabricCanvas.discardActiveObject();
    fabricCanvas.renderAll();
    useCanvasStore.getState().pushHistory('Видалено');
  };

  const handleBringForward = () => {
    if (!fabricCanvas) return;
    const active = fabricCanvas.getActiveObject();
    if (active) { fabricCanvas.bringObjectForward(active); fabricCanvas.renderAll(); }
  };

  const handleSendBackward = () => {
    if (!fabricCanvas) return;
    const active = fabricCanvas.getActiveObject();
    if (active) { fabricCanvas.sendObjectBackwards(active); fabricCanvas.renderAll(); }
  };

  const handleSaveToCollection = () => {
    if (!fabricCanvas) return;
    const activeObjs = fabricCanvas.getActiveObjects();
    if (activeObjs.length === 0) {
      alert('Спершу виділіть об\'єкти на полотні');
      return;
    }
    setActiveObjsForModal(activeObjs);
    setShowSaveModal(true);
  };

  const handleModalSave = (collection: CollectionItem) => {
    addCollection(collection);
    setShowSaveModal(false);
    setActiveObjsForModal([]);
  };

  return (
    <div className="actions-widget">
      <div className="widget-section-title">Об'єкти</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
        <button className="widget-btn" onClick={handleGroup} title="Згрупувати виділені">📁 Групувати</button>
        <button className="widget-btn" onClick={handleUngroup} title="Розгрупувати">📂 Розгрупувати</button>
        <button className="widget-btn" onClick={handleDuplicate} title="Дублювати">📋 Дублювати</button>
        <button className="widget-btn danger" onClick={handleDelete} title="Видалити">🗑 Видалити</button>
      </div>

      <div className="widget-section-title">Порядок</div>
      <div style={{ display: 'flex', gap: '4px' }}>
        <button className="widget-btn" onClick={handleBringForward}>↑ Вперед</button>
        <button className="widget-btn" onClick={handleSendBackward}>↓ Назад</button>
      </div>

      <div className="widget-section-title">Колекція</div>
      <button className="widget-btn" onClick={handleSaveToCollection} style={{ width: '100%' }}>
        📦 Зберегти в колекцію
      </button>

      {showSaveModal && (
        <CollectionSaveModal 
          onClose={() => setShowSaveModal(false)} 
          onSave={handleModalSave} 
          activeObjs={activeObjsForModal} 
        />
      )}
    </div>
  );
}
