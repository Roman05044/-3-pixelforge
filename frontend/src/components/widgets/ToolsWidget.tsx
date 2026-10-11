import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useToolStore } from '../../stores/toolStore';
import { triggerNativeEyeDropper } from '../../utils/colorUtils';
import { TOOL_DEFINITIONS, SHAPE_TYPES, CATEGORY_COLORS } from '../../types/tools';
import type { ToolId, ShapeType } from '../../types/tools';

/** Віджет інструментів — 7 основних + підменю фігур */
export default function ToolsWidget() {
  const { activeTool, setTool, activeShapeType, setShapeType } = useToolStore();
  const [showShapeMenu, setShowShapeMenu] = useState(false);
  const shapeBtnRef = useRef<HTMLButtonElement>(null);
  const [shapeMenuPos, setShapeMenuPos] = useState({ top: 0, left: 0 });

  const handleToolClick = async (toolId: ToolId) => {
    if (toolId === 'shape') {
      setShowShapeMenu(!showShapeMenu);
      setTool('shape');
    } else if (toolId === 'eyedropper') {
      setShowShapeMenu(false);
      if (typeof window !== 'undefined' && 'EyeDropper' in window) {
        const picked = await triggerNativeEyeDropper();
        if (picked) {
          useToolStore.getState().setForegroundColor(picked);
          return;
        }
      }
      setTool('eyedropper');
    } else {
      setShowShapeMenu(false);
      setTool(toolId);
    }
  };

  useEffect(() => {
    if (showShapeMenu && shapeBtnRef.current) {
      const rect = shapeBtnRef.current.getBoundingClientRect();
      setShapeMenuPos({
        top: rect.top,
        left: rect.right + 10
      });
    }
  }, [showShapeMenu, activeTool]);

  const handleShapeSelect = (type: ShapeType) => {
    setShapeType(type);
    setShowShapeMenu(false);
  };

  return (
    <div className="tools-widget">
      <div className="tools-grid">
        {TOOL_DEFINITIONS.map(tool => {
          const isActive = activeTool === tool.id;
          const color = CATEGORY_COLORS[tool.category];
          return (
            <button
              key={tool.id}
              ref={tool.id === 'shape' ? shapeBtnRef : null}
              className={`tool-item ${isActive ? 'active' : ''}`}
              onClick={() => handleToolClick(tool.id)}
              title={`${tool.name}${tool.shortcut ? ` (${tool.shortcut})` : ''}`}
              style={{
                '--tool-color': color,
                borderColor: isActive ? color : 'transparent',
                background: isActive ? `${color}22` : 'transparent',
              } as React.CSSProperties}
            >
              <span className="tool-icon">{tool.icon}</span>
              <span className="tool-name">{tool.name}</span>
              {tool.id === 'shape' && (
                <span className="tool-arrow">▾</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Підменю фігур */}
      {showShapeMenu && activeTool === 'shape' && createPortal(
        <div className="shape-submenu" style={{ top: shapeMenuPos.top, left: shapeMenuPos.left, position: 'fixed', zIndex: 10000 }}>
          <div className="widget-section-title">Оберіть фігуру</div>
          {SHAPE_TYPES.map(shape => (
            <button
              key={shape.id}
              className={`shape-option ${activeShapeType === shape.id ? 'active' : ''}`}
              onClick={() => handleShapeSelect(shape.id)}
            >
              <span className="shape-icon">{shape.icon}</span>
              <span className="shape-name">{shape.name}</span>
            </button>
          ))}
        </div>,
        document.body
      )}

      {/* Активний інструмент */}
      <div className="active-tool-info">
        <span className="active-indicator" style={{ background: CATEGORY_COLORS[TOOL_DEFINITIONS.find(t => t.id === activeTool)?.category || 'основні'] }} />
        <span className="active-label">
          {activeTool === 'shape'
            ? SHAPE_TYPES.find(s => s.id === activeShapeType)?.name || 'Фігура'
            : TOOL_DEFINITIONS.find(t => t.id === activeTool)?.name || '—'}
        </span>
      </div>
    </div>
  );
}
