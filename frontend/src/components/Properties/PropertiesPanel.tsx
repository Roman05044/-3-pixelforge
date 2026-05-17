import { useCanvasStore } from '../../stores/canvasStore';
import { useToolStore } from '../../stores/toolStore';
import './PropertiesPanel.css';

export default function PropertiesPanel() {
  const { activeTool, brush, shape, text, setBrushOption, setShapeOption, setTextOption, foregroundColor, setForegroundColor } = useToolStore();
  const { fabricCanvas } = useCanvasStore();

  const activeObject = fabricCanvas?.getActiveObject?.();

  return (
    <div className="properties-panel" id="properties-panel">
      <div className="panel-title">Properties</div>

      {/* Tool-specific options */}
      {(activeTool === 'brush' || (activeTool as any) === 'pencil' || (activeTool as any) === 'eraser') && (
        <div className="prop-section">
          <div className="prop-section-title">Brush</div>
          <div className="prop-row">
            <label>Size</label>
            <input
              type="range"
              min={1}
              max={100}
              value={brush.size}
              onChange={(e) => setBrushOption('size', parseInt(e.target.value))}
            />
            <span className="prop-value">{brush.size}px</span>
          </div>
          <div className="prop-row">
            <label>Opacity</label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={brush.opacity}
              onChange={(e) => setBrushOption('opacity', parseFloat(e.target.value))}
            />
            <span className="prop-value">{Math.round(brush.opacity * 100)}%</span>
          </div>
          <div className="prop-row">
            <label>Hardness</label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={brush.hardness}
              onChange={(e) => setBrushOption('hardness', parseFloat(e.target.value))}
            />
            <span className="prop-value">{Math.round(brush.hardness * 100)}%</span>
          </div>
          <div className="prop-row">
            <label>Color</label>
            <div className="color-picker-inline">
              <input
                type="color"
                value={foregroundColor}
                onChange={(e) => setForegroundColor(e.target.value)}
              />
              <span className="prop-value">{foregroundColor}</span>
            </div>
          </div>
        </div>
      )}

      {((activeTool as any) === 'rectangle' || (activeTool as any) === 'ellipse' || (activeTool as any) === 'line' || (activeTool as any) === 'polygon' || activeTool === 'shape') && (
        <div className="prop-section">
          <div className="prop-section-title">Shape</div>
          <div className="prop-row">
            <label>Fill</label>
            <div className="color-picker-inline">
              <input
                type="color"
                value={shape.fill}
                onChange={(e) => setShapeOption('fill', e.target.value)}
              />
              <span className="prop-value">{shape.fill}</span>
            </div>
          </div>
          <div className="prop-row">
            <label>Stroke</label>
            <div className="color-picker-inline">
              <input
                type="color"
                value={shape.stroke}
                onChange={(e) => setShapeOption('stroke', e.target.value)}
              />
              <span className="prop-value">{shape.stroke}</span>
            </div>
          </div>
          <div className="prop-row">
            <label>Stroke W</label>
            <input
              type="range"
              min={0}
              max={20}
              value={shape.strokeWidth}
              onChange={(e) => setShapeOption('strokeWidth', parseInt(e.target.value))}
            />
            <span className="prop-value">{shape.strokeWidth}px</span>
          </div>
          <div className="prop-row">
            <label>Opacity</label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={shape.opacity}
              onChange={(e) => setShapeOption('opacity', parseFloat(e.target.value))}
            />
            <span className="prop-value">{Math.round(shape.opacity * 100)}%</span>
          </div>
        </div>
      )}

      {activeTool === 'text' && (
        <div className="prop-section">
          <div className="prop-section-title">Text</div>
          <div className="prop-row">
            <label>Font</label>
            <select
              value={text.fontFamily}
              onChange={(e) => setTextOption('fontFamily', e.target.value)}
              className="prop-select"
            >
              <option value="Inter">Inter</option>
              <option value="Arial">Arial</option>
              <option value="Georgia">Georgia</option>
              <option value="monospace">Monospace</option>
              <option value="Roboto">Roboto</option>
            </select>
          </div>
          <div className="prop-row">
            <label>Size</label>
            <input
              type="number"
              value={text.fontSize}
              onChange={(e) => setTextOption('fontSize', parseInt(e.target.value))}
              min={8}
              max={200}
              className="prop-number"
            />
          </div>
          <div className="prop-row">
            <label>Style</label>
            <div className="text-style-buttons">
              <button
                className={`style-btn ${text.fontWeight === 'bold' ? 'active' : ''}`}
                onClick={() => setTextOption('fontWeight', text.fontWeight === 'bold' ? 'normal' : 'bold')}
              >
                <strong>B</strong>
              </button>
              <button
                className={`style-btn ${text.fontStyle === 'italic' ? 'active' : ''}`}
                onClick={() => setTextOption('fontStyle', text.fontStyle === 'italic' ? 'normal' : 'italic')}
              >
                <em>I</em>
              </button>
            </div>
          </div>
          <div className="prop-row">
            <label>Align</label>
            <div className="text-style-buttons">
              <button
                className={`style-btn ${text.textAlign === 'left' ? 'active' : ''}`}
                onClick={() => setTextOption('textAlign', 'left')}
              >≡</button>
              <button
                className={`style-btn ${text.textAlign === 'center' ? 'active' : ''}`}
                onClick={() => setTextOption('textAlign', 'center')}
              >≡</button>
              <button
                className={`style-btn ${text.textAlign === 'right' ? 'active' : ''}`}
                onClick={() => setTextOption('textAlign', 'right')}
              >≡</button>
            </div>
          </div>
          <div className="prop-row">
            <label>Color</label>
            <div className="color-picker-inline">
              <input
                type="color"
                value={text.color}
                onChange={(e) => setTextOption('color', e.target.value)}
              />
              <span className="prop-value">{text.color}</span>
            </div>
          </div>
        </div>
      )}

      {/* Selected Object Properties */}
      {activeObject && (
        <div className="prop-section">
          <div className="prop-section-title">Object</div>
          <div className="prop-row">
            <label>X</label>
            <span className="prop-value">{Math.round(activeObject.left || 0)}</span>
          </div>
          <div className="prop-row">
            <label>Y</label>
            <span className="prop-value">{Math.round(activeObject.top || 0)}</span>
          </div>
          <div className="prop-row">
            <label>W</label>
            <span className="prop-value">{Math.round((activeObject.width || 0) * (activeObject.scaleX || 1))}</span>
          </div>
          <div className="prop-row">
            <label>H</label>
            <span className="prop-value">{Math.round((activeObject.height || 0) * (activeObject.scaleY || 1))}</span>
          </div>
          <div className="prop-row">
            <label>Angle</label>
            <span className="prop-value">{Math.round(activeObject.angle || 0)}°</span>
          </div>
        </div>
      )}

      {/* Filters Quick Access */}
      <div className="prop-section">
        <div className="prop-section-title">Quick Filters</div>
        <div className="filter-grid">
          {['Grayscale', 'Sepia', 'Invert', 'Blur', 'Sharpen', 'Emboss'].map(filter => (
            <button key={filter} className="filter-btn">
              {filter}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
