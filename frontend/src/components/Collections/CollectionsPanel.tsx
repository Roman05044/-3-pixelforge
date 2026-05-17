import { useState } from 'react';
import { useCollectionStore } from '../../stores/collectionStore';
import { useCanvasStore } from '../../stores/canvasStore';
import { useAuthStore } from '../../stores/authStore';
import type { CollectionItem } from '../../types/collection';
import * as fabric from 'fabric';
import './CollectionsPanel.css';

export default function CollectionsPanel() {
  const { collections, isPanelOpen, togglePanel, searchQuery, setSearchQuery, removeCollection } = useCollectionStore();
  const { fabricCanvas } = useCanvasStore();
  const { isAuthenticated } = useAuthStore();
  const [savingGroup, setSavingGroup] = useState(false);
  const [newName, setNewName] = useState('');

  if (!isPanelOpen) return null;

  const handleSaveGroup = () => {
    if (!fabricCanvas) return;

    const activeObjects = fabricCanvas.getActiveObjects();
    if (activeObjects.length === 0) {
      alert('Select objects on canvas to save as collection');
      return;
    }

    const groupData = activeObjects.map((obj: any) => obj.toJSON());
    const thumbnail = fabricCanvas.toDataURL({
      format: 'png',
      quality: 0.5,
      multiplier: 0.25,
    });

    const collection: CollectionItem = {
      _id: `local_${Date.now()}`,
      userId: 'local',
      name: newName || `Collection ${collections.length + 1}`,
      description: '',
      tags: [],
      objects: groupData,
      objectCount: groupData.length,
      thumbnailUrl: thumbnail,
      isGroup: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    useCollectionStore.getState().addCollection(collection);
    setNewName('');
    setSavingGroup(false);
  };

  const handleLoadCollection = async (collection: CollectionItem) => {
    if (!fabricCanvas || !collection.objects) return;

    try {
      if (fabric?.util?.enlivenObjects) {
        const objs = await fabric.util.enlivenObjects(collection.objects);
        if (objs && objs.length > 0) {
          objs.forEach((obj: any) => {
            fabricCanvas.add(obj);
          });
          fabricCanvas.renderAll();
          useCanvasStore.getState().pushHistory('Load collection');
        }
      }
    } catch (e) {
      console.warn('Failed to load collection:', e);
    }
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Delete this collection?')) {
      removeCollection(id);
    }
  };

  const filteredCollections = collections.filter(c =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="collections-panel" id="collections-panel">
      <div className="collections-header">
        <span className="panel-title" style={{ border: 'none', padding: 0 }}>📦 Collections</span>
        <button className="close-btn" onClick={togglePanel}>✕</button>
      </div>

      {!isAuthenticated && (
        <div className="collections-auth-notice">
          <p>Sign in with Google to sync your collections across devices.</p>
          <p className="notice-sub">Collections are saved locally for now.</p>
        </div>
      )}

      {/* Search */}
      <div className="collections-search">
        <input
          type="text"
          placeholder="Search collections..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="search-input"
        />
      </div>

      {/* Save New */}
      <div className="collections-save">
        {savingGroup ? (
          <div className="save-form">
            <input
              type="text"
              placeholder="Collection name..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleSaveGroup()}
            />
            <div className="save-form-actions">
              <button className="save-btn" onClick={handleSaveGroup}>Save</button>
              <button className="cancel-btn" onClick={() => setSavingGroup(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <button className="save-selection-btn" onClick={() => setSavingGroup(true)}>
            ＋ Save Selection to Collection
          </button>
        )}
      </div>

      {/* Grid */}
      <div className="collections-grid">
        {filteredCollections.length === 0 ? (
          <div className="collections-empty">
            <p>No collections yet</p>
            <p className="empty-hint">Select objects on canvas and save them here</p>
          </div>
        ) : (
          filteredCollections.map(collection => (
            <div
              key={collection._id}
              className="collection-card"
              onClick={() => handleLoadCollection(collection)}
              title={`Load "${collection.name}" onto canvas`}
            >
              <div className="card-thumbnail">
                {collection.thumbnailUrl ? (
                  <img src={collection.thumbnailUrl} alt={collection.name} />
                ) : (
                  <div className="card-placeholder">📦</div>
                )}
              </div>
              <div className="card-info">
                <span className="card-name">{collection.name}</span>
                <span className="card-count">{collection.objectCount} objects</span>
              </div>
              <button
                className="card-delete"
                onClick={(e) => handleDelete(collection._id, e)}
                title="Delete"
              >
                🗑
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
