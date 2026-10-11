import { useState, useEffect } from 'react';
import { useToolStore } from '../../stores/toolStore';

/** Віджет кольорів — синхронізований, з історією та вподобаннями */
export default function ColorsWidget() {
  const { foregroundColor, backgroundColor, setForegroundColor, setBackgroundColor, swapColors } = useToolStore();
  const [history, setHistory] = useState<string[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [hoveredColor, setHoveredColor] = useState<string | null>(null);

  useEffect(() => {
    const unsub = useToolStore.subscribe((state, prevState) => {
      if (state.foregroundColor && state.foregroundColor !== prevState.foregroundColor) {
        setHistory(prev => {
          if (prev[0] === state.foregroundColor) return prev;
          const filtered = prev.filter(c => c !== state.foregroundColor);
          return [state.foregroundColor, ...filtered].slice(0, 10);
        });
      }
    });
    return unsub;
  }, []);

  const addToHistory = (color: string) => {
    setHistory(prev => {
      const filtered = prev.filter(c => c !== color);
      return [color, ...filtered].slice(0, 10);
    });
  };

  const handleFgChange = (color: string) => {
    setForegroundColor(color);
    addToHistory(color);
  };

  const handleBgChange = (color: string) => {
    setBackgroundColor(color);
    addToHistory(color);
  };

  const toggleFavorite = (color: string) => {
    setFavorites(prev =>
      prev.includes(color) ? prev.filter(c => c !== color) : [...prev, color]
    );
  };

  const moveFavorite = (idx: number, dir: -1 | 1) => {
    setFavorites(prev => {
      const arr = [...prev];
      const newIdx = idx + dir;
      if (newIdx < 0 || newIdx >= arr.length) return arr;
      [arr[idx], arr[newIdx]] = [arr[newIdx], arr[idx]];
      return arr;
    });
  };

  return (
    <div className="colors-widget">
      {/* Основний/фоновий */}
      <div className="color-pair">
        <div className="color-box-wrapper">
          <label className="color-label">Основний</label>
          <div className="color-box" style={{ background: foregroundColor }}>
            <input type="color" value={foregroundColor} onChange={(e) => handleFgChange(e.target.value)} className="color-hidden-input" />
          </div>
          <input type="text" className="num-input color-hex-input" value={foregroundColor}
            onChange={(e) => { if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) handleFgChange(e.target.value); }}
            maxLength={7} spellCheck={false} />
        </div>
        <button className="swap-btn" onClick={swapColors} title="Обміняти кольори">⇄</button>
        <div className="color-box-wrapper">
          <label className="color-label">Фоновий</label>
          <div className="color-box" style={{ background: backgroundColor }}>
            <input type="color" value={backgroundColor} onChange={(e) => handleBgChange(e.target.value)} className="color-hidden-input" />
          </div>
          <input type="text" className="num-input color-hex-input" value={backgroundColor}
            onChange={(e) => { if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) handleBgChange(e.target.value); }}
            maxLength={7} spellCheck={false} />
        </div>
      </div>

      {/* Історія */}
      {history.length > 0 && (
        <>
          <div className="widget-section-title">Історія</div>
          <div className="color-swatch-grid">
            {history.map((c, i) => (
              <div
                key={`h-${i}`}
                className="color-swatch-item"
                style={{ background: c }}
                onClick={() => handleFgChange(c)}
                onContextMenu={(e) => { e.preventDefault(); handleBgChange(c); }}
                onMouseEnter={() => setHoveredColor(c)}
                onMouseLeave={() => setHoveredColor(null)}
                title={`${c} — ЛКМ=основний, ПКМ=фоновий`}
              >
                {hoveredColor === c && (
                  <button className="fav-star" onClick={(e) => { e.stopPropagation(); toggleFavorite(c); }}>
                    {favorites.includes(c) ? '★' : '☆'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {/* Вподобання */}
      {favorites.length > 0 && (
        <>
          <div className="widget-section-title">Вподобання</div>
          <div className="color-fav-list">
            {favorites.map((c, i) => (
              <div key={`f-${i}`} className="color-fav-row">
                <div className="color-swatch-item small" style={{ background: c }}
                  onClick={() => handleFgChange(c)}
                  onContextMenu={(e) => { e.preventDefault(); handleBgChange(c); }}
                  title={c}
                />
                <span style={{ fontSize: '9px', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)', flex: 1 }}>{c}</span>
                <button className="fav-move-btn" onClick={() => moveFavorite(i, -1)} title="Вгору">▲</button>
                <button className="fav-move-btn" onClick={() => moveFavorite(i, 1)} title="Вниз">▼</button>
                <button className="fav-move-btn" onClick={() => toggleFavorite(c)} title="Видалити" style={{ color: '#e74c3c' }}>✕</button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
