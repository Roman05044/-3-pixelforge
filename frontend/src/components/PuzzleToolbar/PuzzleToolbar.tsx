import { useEffect, useRef, useCallback, useState } from 'react';
import { usePuzzleStore } from '../../stores/puzzleStore';
import { useToolStore } from '../../stores/toolStore';
import { TOOL_DEFINITIONS, CATEGORY_COLORS } from '../../types/tools';
import type { ToolId, ToolCategory } from '../../types/tools';
import { PUZZLE_SIZE } from '../../types/puzzle';
import './PuzzleToolbar.css';

/**
 * Генерує SVG clip-path для форми пазла.
 * Кожен пазл має виступ зверху і виїмку знизу (або навпаки).
 */
function getPuzzlePath(hasTopTab: boolean, hasBottomTab: boolean): string {
  const s = PUZZLE_SIZE;
  const tab = 8;
  const tabW = 12;
  const tabStart = (s - tabW) / 2;
  const tabEnd = tabStart + tabW;

  let path = `M 0 0`;

  // Top edge
  if (hasTopTab) {
    path += ` L ${tabStart} 0 L ${tabStart} ${-tab} L ${tabEnd} ${-tab} L ${tabEnd} 0`;
  }
  path += ` L ${s} 0`;

  // Right edge
  path += ` L ${s} ${s}`;

  // Bottom edge
  if (hasBottomTab) {
    path += ` L ${tabEnd} ${s} L ${tabEnd} ${s + tab} L ${tabStart} ${s + tab} L ${tabStart} ${s}`;
  }
  path += ` L 0 ${s}`;

  // Left edge + close
  path += ` Z`;

  return path;
}

interface PuzzlePieceProps {
  pieceId: string;
  toolId: string;
  category: ToolCategory;
  isInGroup: boolean;
  indexInGroup: number;
  groupSize: number;
  isActive: boolean;
  isSnapTarget: boolean;
}

function PuzzlePiece({
  pieceId,
  toolId,
  category,
  isInGroup,
  indexInGroup,
  groupSize,
  isActive,
  isSnapTarget,
}: PuzzlePieceProps) {
  const tool = TOOL_DEFINITIONS.find(t => t.id === toolId);
  const setTool = useToolStore(s => s.setTool);
  const startDrag = usePuzzleStore(s => s.startDrag);
  const color = CATEGORY_COLORS[category];

  const hasTopTab = isInGroup && indexInGroup > 0;
  const hasBottomTab = isInGroup && indexInGroup < groupSize - 1;

  const handleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();

    if (e.button === 0) {
      // Ліва кнопка — вибрати інструмент або почати drag
      if (e.shiftKey || e.altKey) {
        // Alt/Shift + click — відірвати пазл
        const fromBottom = e.altKey; // Alt = знизу, Shift = зверху (весь стовпчик)
        startDrag(pieceId, fromBottom);
      } else {
        setTool(toolId as ToolId);
      }
    }
  };

  return (
    <div
      className={`puzzle-piece ${isActive ? 'active' : ''} ${isSnapTarget ? 'snap-target' : ''}`}
      data-piece-id={pieceId}
      data-tooltip={`${tool?.name || toolId}${tool?.shortcut ? ` (${tool.shortcut})` : ''}`}
      onMouseDown={handleMouseDown}
      style={{
        '--puzzle-color': color,
        '--puzzle-color-light': `${color}33`,
      } as React.CSSProperties}
    >
      <svg
        width={PUZZLE_SIZE}
        height={PUZZLE_SIZE + (hasBottomTab ? 8 : 0)}
        viewBox={`0 ${hasTopTab ? -8 : 0} ${PUZZLE_SIZE} ${PUZZLE_SIZE + (hasTopTab ? 8 : 0) + (hasBottomTab ? 8 : 0)}`}
        className="puzzle-svg"
      >
        <path
          d={getPuzzlePath(hasTopTab, hasBottomTab)}
          fill={isActive ? color : `${color}22`}
          stroke={color}
          strokeWidth={isActive ? 2 : 1}
          className="puzzle-path"
        />
        <text
          x={PUZZLE_SIZE / 2}
          y={PUZZLE_SIZE / 2}
          textAnchor="middle"
          dominantBaseline="central"
          fill={isActive ? '#fff' : color}
          fontSize="16"
          className="puzzle-icon-text"
        >
          {tool?.icon || '?'}
        </text>
      </svg>
    </div>
  );
}

export default function PuzzleToolbar() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { pieces, groups, dragState, initializePuzzles, updateDragPosition, endDrag } = usePuzzleStore();
  const activeTool = useToolStore(s => s.activeTool);
  const [isDragging, setIsDragging] = useState(false);

  // Ініціалізація пазлів
  useEffect(() => {
    initializePuzzles();
  }, [initializePuzzles]);

  // Drag logic
  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!dragState.isDragging) return;
    updateDragPosition({ x: e.clientX, y: e.clientY });
    setIsDragging(true);
  }, [dragState.isDragging, updateDragPosition]);

  const handleMouseUp = useCallback(() => {
    if (dragState.isDragging) {
      endDrag();
      setIsDragging(false);
    }
  }, [dragState.isDragging, endDrag]);

  useEffect(() => {
    if (dragState.isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [dragState.isDragging, handleMouseMove, handleMouseUp]);

  // Рендеримо групи
  const renderedGroups = groups.map(group => {
    const groupPieces = group.pieces
      .map((pid: string) => pieces.find(p => p.id === pid))
      .filter(Boolean);

    return (
      <div
        key={group.id}
        className="puzzle-group"
        style={{
          position: 'absolute',
          left: group.position.x,
          top: group.position.y,
        }}
      >
        {groupPieces.map((piece: any, idx: number) => {
          if (!piece) return null;
          const tool = TOOL_DEFINITIONS.find(t => t.id === piece.toolId);
          return (
            <PuzzlePiece
              key={piece.id}
              pieceId={piece.id}
              toolId={piece.toolId}
              category={tool?.category || 'основні'}
              isInGroup={true}
              indexInGroup={idx}
              groupSize={groupPieces.length}
              isActive={activeTool === piece.toolId}
              isSnapTarget={dragState.snapTarget === piece.id}
            />
          );
        })}
      </div>
    );
  });

  // Рендеримо вільні пазли (не в групі)
  const freePieces = pieces
    .filter(p => !p.groupId || !groups.find(g => g.id === p.groupId))
    .map(piece => {
      const tool = TOOL_DEFINITIONS.find(t => t.id === piece.toolId);
      return (
        <div
          key={piece.id}
          className="puzzle-free"
          style={{
            position: 'absolute',
            left: piece.position.x,
            top: piece.position.y,
          }}
        >
          <PuzzlePiece
            pieceId={piece.id}
            toolId={piece.toolId}
            category={tool?.category || 'основні'}
            isInGroup={false}
            indexInGroup={0}
            groupSize={1}
            isActive={activeTool === piece.toolId}
            isSnapTarget={dragState.snapTarget === piece.id}
          />
        </div>
      );
    });

  // Dragged pieces ghost
  const dragGhost = dragState.isDragging && isDragging ? (
    <div
      className="puzzle-drag-ghost"
      style={{
        left: dragState.currentPosition.x - PUZZLE_SIZE / 2,
        top: dragState.currentPosition.y - PUZZLE_SIZE / 2,
      }}
    >
      {dragState.draggedGroupPieces.map((pid: string, idx: number) => {
        const piece = pieces.find(p => p.id === pid);
        if (!piece) return null;
        const tool = TOOL_DEFINITIONS.find(t => t.id === piece.toolId);
        return (
          <PuzzlePiece
            key={pid}
            pieceId={pid}
            toolId={piece.toolId}
            category={tool?.category || 'основні'}
            isInGroup={dragState.draggedGroupPieces.length > 1}
            indexInGroup={idx}
            groupSize={dragState.draggedGroupPieces.length}
            isActive={false}
            isSnapTarget={false}
          />
        );
      })}
    </div>
  ) : null;

  return (
    <div className="puzzle-toolbar-container" ref={containerRef} id="puzzle-toolbar">
      <div className="puzzle-toolbar-area">
        {renderedGroups}
        {freePieces}
      </div>
      {dragGhost}

      {/* Color Picker */}
      <div className="puzzle-color-section">
        <div className="color-swatches">
          <div
            className="color-swatch foreground"
            style={{ background: useToolStore.getState().foregroundColor }}
          >
            <input
              type="color"
              value={useToolStore.getState().foregroundColor}
              onChange={(e) => useToolStore.getState().setForegroundColor(e.target.value)}
              className="color-input"
            />
          </div>
          <div
            className="color-swatch background"
            style={{ background: useToolStore.getState().backgroundColor }}
          >
            <input
              type="color"
              value={useToolStore.getState().backgroundColor}
              onChange={(e) => useToolStore.getState().setBackgroundColor(e.target.value)}
              className="color-input"
            />
          </div>
          <button
            className="swap-colors-btn"
            onClick={() => useToolStore.getState().swapColors()}
            title="Swap colors"
          >⇄</button>
        </div>
      </div>
    </div>
  );
}
