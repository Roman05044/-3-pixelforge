import { useCanvasStore } from '../../stores/canvasStore';
import * as fabric from 'fabric';

/** Віджет фільтрів — швидкі фільтри зображення */
export default function FiltersWidget() {
  const { fabricCanvas } = useCanvasStore();

  const applyFilter = (filterName: string) => {
    if (!fabricCanvas) return;
    const active = fabricCanvas.getActiveObject();
    if (!active) {
      alert('Спершу виділіть об\'єкт на полотні');
      return;
    }

    if (active.type === 'image') {
      try {
        let filter: any;
        switch (filterName) {
          case 'grayscale': filter = new fabric.filters.Grayscale(); break;
          case 'sepia': filter = new fabric.filters.Sepia(); break;
          case 'invert': filter = new fabric.filters.Invert(); break;
          case 'blur': filter = new fabric.filters.Blur({ blur: 0.1 }); break;
          case 'brightness': filter = new fabric.filters.Brightness({ brightness: 0.2 }); break;
          case 'contrast': filter = new fabric.filters.Contrast({ contrast: 0.2 }); break;
          default: return;
        }
        
        const img = active as any;
        if (!img.filters) img.filters = [];
        img.filters.push(filter);
        img.applyFilters();
        fabricCanvas.renderAll();
        
        try { useCanvasStore.getState().pushHistory('Фільтр'); } catch {}
      } catch (e) {
        console.warn('Помилка при застосуванні фільтра:', e);
      }
    } else {
      alert('Фільтри можна застосовувати лише до зображень');
    }
  };

  return (
    <div className="filters-widget">
      <div className="widget-section-title">Фільтри зображення</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
        <button className="widget-btn" onClick={() => applyFilter('grayscale')}>Сірий</button>
        <button className="widget-btn" onClick={() => applyFilter('sepia')}>Сепія</button>
        <button className="widget-btn" onClick={() => applyFilter('invert')}>Інверсія</button>
        <button className="widget-btn" onClick={() => applyFilter('blur')}>Розмиття</button>
        <button className="widget-btn" onClick={() => applyFilter('brightness')}>Яскравість</button>
        <button className="widget-btn" onClick={() => applyFilter('contrast')}>Контраст</button>
      </div>
      <p style={{ fontSize: '9px', color: 'var(--text-tertiary)', marginTop: '6px', textAlign: 'center' }}>
        Виділіть зображення, потім натисніть фільтр
      </p>
    </div>
  );
}
