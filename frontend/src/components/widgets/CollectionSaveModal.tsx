import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useCollectionStore } from '../../stores/collectionStore';
import { useCanvasStore } from '../../stores/canvasStore';
import type { CollectionItem } from '../../types/collection';

interface CollectionSaveModalProps {
  onClose: () => void;
  onSave: (collection: CollectionItem) => void;
  activeObjs: any[];
}

export default function CollectionSaveModal({ onClose, onSave, activeObjs }: CollectionSaveModalProps) {
  const { collections } = useCollectionStore();
  const [collectionName, setCollectionName] = useState(`Колекція ${collections.length + 1}`);

  const handleSave = () => {
    if (!collectionName.trim()) {
      alert('Введіть назву колекції');
      return;
    }

    const groupData = activeObjs.map((obj: any) => obj.toJSON());
    
    // Generate real graphical preview of the selected objects from the canvas
    const fabricCanvas = useCanvasStore.getState().fabricCanvas;
    let thumbnail = '';
    if (fabricCanvas) {
      const activeObject = fabricCanvas.getActiveObject();
      if (activeObject) {
        try {
          thumbnail = activeObject.toDataURL({
            format: 'png',
            quality: 0.6,
            multiplier: 0.5
          });
        } catch (e) {
          console.warn('Failed to get activeObject dataURL, falling back to full canvas:', e);
          try {
            thumbnail = fabricCanvas.toDataURL({
              format: 'png',
              quality: 0.4,
              multiplier: 0.2
            });
          } catch (err) {}
        }
      }
    }
    
    const collection: CollectionItem = {
      _id: `local_${Date.now()}`,
      userId: 'local',
      name: collectionName.trim(),
      description: '',
      tags: [],
      objects: groupData,
      objectCount: groupData.length,
      thumbnailUrl: thumbnail,
      isGroup: activeObjs.length > 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    
    onSave(collection);
  };

  return createPortal(
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 100000, position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.5)' }}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ width: '320px', background: 'var(--bg-secondary)', padding: '16px', borderRadius: '8px', boxShadow: '0 8px 32px rgba(0,0,0,0.3)', border: '1px solid var(--border-subtle)' }}>
        <h2 style={{ fontSize: '14px', marginBottom: '12px', color: 'var(--text-primary)' }}>Зберегти в колекцію</h2>
        
        <div className="modal-form" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', color: 'var(--text-secondary)' }}>
            Назва колекції
            <input 
              type="text" 
              className="num-input" 
              value={collectionName} 
              onChange={(e) => setCollectionName(e.target.value)} 
              autoFocus
              style={{ width: '100%', textAlign: 'left', padding: '6px' }}
            />
          </label>
          <div style={{ fontSize: '10px', color: 'var(--text-tertiary)', marginTop: '4px' }}>
            Об'єктів: {activeObjs.length}
          </div>
        </div>

        <div className="modal-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' }}>
          <button className="modal-btn cancel" onClick={onClose} style={{ background: 'transparent', border: '1px solid var(--border-strong)', color: 'var(--text-secondary)', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer' }}>Скасувати</button>
          <button className="modal-btn primary" onClick={handleSave} style={{ background: 'var(--accent-primary)', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer' }}>Зберегти</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
