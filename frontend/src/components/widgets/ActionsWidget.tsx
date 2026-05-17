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
      // Discard active selection first to avoid state conflicts during child removal
      fabricCanvas.discardActiveObject();
      
      // Explicitly remove children from the canvas so they can be adopted by the Group container
      objects.forEach((obj: any) => fabricCanvas.remove(obj));
      
      const group = new fabric.Group(objects);
      fabricCanvas.add(group);
      fabricCanvas.setActiveObject(group);
      fabricCanvas.renderAll();
    } catch (err) {
      console.warn('Grouping failed:', err);
      // Fallback: логічне групування в шарах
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
      
      // Add objects back to the canvas root
      items.forEach((obj: any) => fabricCanvas.add(obj));
      
      const activeSelection = new fabric.ActiveSelection(items, { canvas: fabricCanvas });
      fabricCanvas.setActiveObject(activeSelection);
      fabricCanvas.renderAll();
    } catch (err) {
      console.warn('Ungrouping failed:', err);
    }
  };

  const handleDuplicate = async () => {
    if (!fabricCanvas) return;
    const active = fabricCanvas.getActiveObject();
    if (!active) return;
    try {
      const cloned = await active.clone();
      cloned.set({ left: (cloned.left || 0) + 20, top: (cloned.top || 0) + 20 });
      fabricCanvas.add(cloned);
      fabricCanvas.setActiveObject(cloned);
      fabricCanvas.renderAll();
    } catch { /* ignore */ }
  };

  const handleDelete = () => {
    if (!fabricCanvas) return;
    const objs = fabricCanvas.getActiveObjects();
    objs.forEach((obj: any) => fabricCanvas.remove(obj));
    fabricCanvas.discardActiveObject();
    fabricCanvas.renderAll();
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
