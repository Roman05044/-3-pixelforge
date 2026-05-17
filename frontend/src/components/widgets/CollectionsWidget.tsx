import { useCollectionStore } from '../../stores/collectionStore';
import { useCanvasStore } from '../../stores/canvasStore';
import * as fabric from 'fabric';

/** Віджет колекцій — перегляд, завантаження, видалення збережених груп */
export default function CollectionsWidget() {
  const { collections, removeCollection, searchQuery, setSearchQuery } = useCollectionStore();
  const { fabricCanvas } = useCanvasStore();

  const handleLoad = async (collection: any) => {
    if (!fabricCanvas || !collection.objects) return;

    try {
      if (fabric?.util?.enlivenObjects) {
        // У Fabric v6+ enlivenObjects повертає Promise
        const objs = await fabric.util.enlivenObjects(collection.objects);
        if (objs && objs.length > 0) {
          objs.forEach((obj: any) => {
            obj.set({ left: (obj.left || 0) + 30, top: (obj.top || 0) + 30 });
            fabricCanvas.add(obj);
          });
          fabricCanvas.renderAll();
          useCanvasStore.getState().pushHistory('Завантажено з колекції');
        }
      }
    } catch (e) {
      console.warn('Не вдалося завантажити колекцію', e);
    }
  };

  const filtered = collections.filter(c =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="collections-widget">
      <input
        type="text"
        placeholder="Пошук колекцій..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        className="num-input"
        style={{ width: '100%', marginBottom: '6px', textAlign: 'left', padding: '5px 8px' }}
      />

      {filtered.length === 0 ? (
        <p style={{ fontSize: '10px', color: 'var(--text-tertiary)', textAlign: 'center', padding: '8px 0' }}>
          {collections.length === 0 ? 'Колекцій поки немає' : 'Нічого не знайдено'}
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
          {filtered.map(col => (
            <div
              key={col._id}
              className="collection-row"
              style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '4px 6px', borderRadius: '4px', cursor: 'pointer', transition: 'background 0.15s' }}
              onClick={() => handleLoad(col)}
              title={`Завантажити "${col.name}" на полотно`}
            >
              {col.thumbnailUrl ? (
                <img 
                  src={col.thumbnailUrl} 
                  alt="" 
                  style={{ width: '20px', height: '20px', borderRadius: '2px', objectFit: 'contain', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-subtle)' }} 
                />
              ) : (
                <span style={{ fontSize: '14px' }}>📦</span>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '11px', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {col.name}
                </div>
                <div style={{ fontSize: '9px', color: 'var(--text-tertiary)' }}>
                  {col.objectCount} об'єктів
                </div>
              </div>
              <button
                className="widget-btn danger"
                onClick={(e) => { e.stopPropagation(); removeCollection(col._id); }}
                style={{ padding: '2px 4px', fontSize: '10px' }}
                title="Видалити"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
