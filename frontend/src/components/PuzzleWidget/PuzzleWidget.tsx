import { useEffect, useRef, type ReactNode } from 'react';
import { useWidgetStore } from '../../stores/widgetStore';
import type { WidgetId } from '../../types/puzzle';
import { PUZZLE_SIZE } from '../../types/puzzle';
import './PuzzleWidget.css';

interface PuzzleWidgetProps {
  id: WidgetId;
  children: ReactNode;
}

const WIDGET_COLORS: Record<WidgetId, string> = {
  tools: '#4a90d9',
  colors: '#e67e22',
  props: '#27ae60',
  layers: '#9b59b6',
  actions: '#e74c3c',
  filters: '#1abc9c',
  collections: '#f39c12',
};

export default function PuzzleWidget({ id, children }: PuzzleWidgetProps) {
  const widget = useWidgetStore(s => s.widgets[id]);
  const dragState = useWidgetStore(s => s.dragState);
  const zOrder = useWidgetStore(s => s.zOrder);
  const startDrag = useWidgetStore(s => s.startDrag);
  const updateDrag = useWidgetStore(s => s.updateDrag);
  const endDrag = useWidgetStore(s => s.endDrag);
  const toggleCollapse = useWidgetStore(s => s.toggleCollapse);
  const bringToFront = useWidgetStore(s => s.bringToFront);
  const widgetRef = useRef<HTMLDivElement>(null);

  if (!widget || !widget.isVisible) return null;

  const isDragging = dragState.isDragging && dragState.widgetId === id;
  const isSnapTarget = dragState.snapTarget === id;
  const color = WIDGET_COLORS[id] || '#4a90d9';
  const zIndex = 100 + zOrder.indexOf(id);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    bringToFront(id);
    startDrag(id, e.clientX, e.clientY);
  };

  useEffect(() => {
    if (!isDragging) return;
    const handleMove = (e: MouseEvent) => updateDrag(e.clientX, e.clientY);
    const handleUp = () => endDrag();
    document.addEventListener('mousemove', handleMove);
    document.addEventListener('mouseup', handleUp);
    return () => { document.removeEventListener('mousemove', handleMove); document.removeEventListener('mouseup', handleUp); };
  }, [isDragging, updateDrag, endDrag]);

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleCollapse(id);
  };


  return (
    <div
      className={`puzzle-widget ${widget.isCollapsed ? 'collapsed' : 'expanded'} ${isDragging ? 'dragging' : ''} ${isSnapTarget ? 'snap-target' : ''}`}
      data-widget-id={id}
      ref={widgetRef}
      style={{
        left: widget.position.x,
        top: widget.position.y,
        width: widget.isCollapsed ? PUZZLE_SIZE + 4 : widget.width,
        '--widget-color': color,
        zIndex,
      } as React.CSSProperties}
    >
      {/* Заголовок */}
      <div
        className="pw-header"
        onMouseDown={handleMouseDown}
        onDoubleClick={handleDoubleClick}
        title={widget.isCollapsed ? `${widget.title} — подвійний клік розгорнути` : 'Перетягніть для переміщення'}
      >
        <div className="pw-header-puzzle">
          <div className="puzzle-header-shape" style={{ background: `linear-gradient(180deg, ${color}99, ${color}44)` }}></div>
          <span className="pw-header-emoji">{widget.icon}</span>
        </div>
        {!widget.isCollapsed && (
          <>
            <span className="pw-header-title">{widget.title}</span>
            <button
              className="pw-collapse-btn"
              onClick={(e) => { e.stopPropagation(); toggleCollapse(id); }}
              title="Згорнути"
            >−</button>
          </>
        )}
      </div>

      {!widget.isCollapsed && (
        <div className="pw-body">
          {children}
        </div>
      )}

      <div className="puzzle-connector-right" />
      <div className="puzzle-connector-bottom" />
      
      {/* Виїмки для під'єднання зверху та зліва */}
      <div className="puzzle-hole-top" />
      <div className="puzzle-hole-left" />
    </div>
  );
}
