import { useState, useRef, useEffect } from 'react';
import * as fabric from 'fabric';
import { useCanvasStore } from '../../stores/canvasStore';
import { useAuthStore } from '../../stores/authStore';
import { useWidgetStore } from '../../stores/widgetStore';
import { useToolStore } from '../../stores/toolStore';
import { usePuzzleStore } from '../../stores/puzzleStore';
import { loginWithGoogle, logoutUser } from '../../services/authService';
import './Header.css';

export default function Header() {
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [showNewProject, setShowNewProject] = useState(false);
  const [newWidth, setNewWidth] = useState(1920);
  const [newHeight, setNewHeight] = useState(1080);
  const [showResolutionMenu, setShowResolutionMenu] = useState(false);
  const [resW, setResW] = useState(1920);
  const [resH, setResH] = useState(1080);
  const menuRef = useRef<HTMLDivElement>(null);
  const resMenuRef = useRef<HTMLDivElement>(null);

  const { projectName, setProjectName, setCanvasSize, canvasWidth, canvasHeight, fabricCanvas, zoom, setZoom, resetCanvas } = useCanvasStore();
  const { isAuthenticated, user } = useAuthStore();

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setActiveMenu(null);
      if (resMenuRef.current && !resMenuRef.current.contains(e.target as Node)) setShowResolutionMenu(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setResW(canvasWidth);
    setResH(canvasHeight);
  }, [canvasWidth, canvasHeight]);

  const handleNewProject = () => {
    if (fabricCanvas) {
      fabricCanvas.clear();
      fabricCanvas.setDimensions({ width: newWidth, height: newHeight });
      fabricCanvas.backgroundColor = '#1a1a2e';
      fabricCanvas.renderAll();
    }
    resetCanvas({
      projectName: 'Untitled',
      canvasWidth: newWidth,
      canvasHeight: newHeight,
      backgroundColor: '#1a1a2e',
      zoom: 1
    });
    useWidgetStore.getState().resetWidgets();
    useToolStore.getState().resetTools();
    usePuzzleStore.getState().resetPuzzles();
    setShowNewProject(false);
    setActiveMenu(null);
  };

  const handleResetWorkspace = () => {
    const confirmReset = window.confirm("Ви впевнені, що хочете повністю скинути робочу область? Всі незбережені зміни буде втрачено.");
    if (!confirmReset) return;

    if (fabricCanvas) {
      fabricCanvas.clear();
      fabricCanvas.setDimensions({ width: 1200, height: 800 });
      fabricCanvas.backgroundColor = '#1a1a2e';
      fabricCanvas.renderAll();
    }
    resetCanvas();
    useWidgetStore.getState().resetWidgets();
    useToolStore.getState().resetTools();
    usePuzzleStore.getState().resetPuzzles();
  };

  const handleOpenImage = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e: any) => {
      const file = e.target.files[0];
      if (!file || !fabricCanvas) return;
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const url = ev.target?.result as string;
        try {
          const img = await fabric.FabricImage.fromURL(url);
          // Attach the filename to the image for layer naming
          img.set({ left: 0, top: 0, originX: 'left', originY: 'top', customName: file.name });
          fabricCanvas.add(img);
          fabricCanvas.renderAll();
          // No explicit addLayer here – the CanvasEditor will create the layer via the object:added event using the customName.
        } catch (err) { console.error('Помилка завантаження:', err); }
      };
      reader.readAsDataURL(file);
    };
    input.click();
    setActiveMenu(null);
  };

  const handleExport = (format: string) => {
    if (!fabricCanvas) return;
    const url = fabricCanvas.toDataURL({ format: format === 'jpg' ? 'jpeg' : format, quality: 0.95, multiplier: 1 });
    const a = document.createElement('a');
    a.download = `${projectName}.${format}`;
    a.href = url;
    a.click();
    setActiveMenu(null);
  };

  const handleSaveProject = () => {
    if (!fabricCanvas) return;
    try {
      const data = { name: projectName, width: canvasWidth, height: canvasHeight, canvas: fabricCanvas.toJSON(), layers: useCanvasStore.getState().layers };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.download = `${projectName || 'project'}.pixelforge`;
      a.href = URL.createObjectURL(blob);
      a.click();
    } catch (err) {
      console.error('Save error:', err);
      alert('Помилка збереження проєкту.');
    }
    setActiveMenu(null);
  };

  const handleOpenProject = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pixelforge';
    input.onchange = async (e: any) => {
      const file = e.target.files?.[0];
      if (!file || !fabricCanvas) return;
      
      const reader = new FileReader();
      reader.onload = async (ev) => {
        try {
          const content = ev.target?.result as string;
          const data = JSON.parse(content);
          
          if (!data.canvas || !data.layers) {
            alert('Невірний формат файлу PixelForge');
            return;
          }
          
          // Disable layer creation during object load
          (fabricCanvas as any).isRestoring = true;
          fabricCanvas.clear();
          
          await fabricCanvas.loadFromJSON(data.canvas);
          fabricCanvas.renderAll();
          (fabricCanvas as any).isRestoring = false;
          
          // Reset canvas with the loaded project parameters
          resetCanvas({
            projectName: data.name || 'Untitled',
            canvasWidth: data.width || 1200,
            canvasHeight: data.height || 800,
            backgroundColor: data.canvas.background || '#1a1a2e',
            zoom: 1,
          });
          
          // Re-populate layers
          const canvasStore = useCanvasStore.getState();
          if (data.layers && data.layers.length > 0) {
            const sortedLayers = [...data.layers].reverse();
            sortedLayers.forEach((layer: any) => {
              canvasStore.addLayer({
                id: layer.id,
                name: layer.name,
                type: layer.type,
                visible: layer.visible ?? true,
                locked: layer.locked ?? false,
                opacity: layer.opacity ?? 1,
                blendMode: layer.blendMode || 'source-over',
                objects: layer.objects || [],
              });
            });
          }
          
          fabricCanvas.backgroundColor = data.canvas.background || '#1a1a2e';
          fabricCanvas.renderAll();
          
          canvasStore.pushHistory('Відкрито проєкт');
          
        } catch (err) {
          console.error('Помилка відкриття проєкту:', err);
          alert('Не вдалося відкрити проєкт. Файл пошкоджений або має невірний формат.');
          if (fabricCanvas) {
            (fabricCanvas as any).isRestoring = false;
          }
        }
      };
      reader.readAsText(file);
    };
    input.click();
    setActiveMenu(null);
  };

  const handleLogin = async () => {
    try {
      await loginWithGoogle();
    } catch (err: any) {
      if (err.code === 'auth/configuration-not-found' || err.code === 'auth/invalid-api-key') {
        alert('Firebase ключі відсутні або невірні. Перевірте .env файл.');
      } else {
        alert('Помилка авторизації.');
      }
    }
  };

  const menus: Record<string, any[]> = {
    'Файл': [
      { label: '📄 Новий проєкт', action: () => setShowNewProject(true) },
      { label: '📂 Відкрити проєкт', action: handleOpenProject },
      { label: '📂 Відкрити зображення', action: handleOpenImage },
      { label: '💾 Зберегти проєкт', action: handleSaveProject },
      { divider: true },
      { label: '🖼 Експорт PNG', action: () => handleExport('png') },
      { label: '🖼 Експорт JPEG', action: () => handleExport('jpg') },
      { label: '🖼 Експорт WebP', action: () => handleExport('webp') },
    ],
    'Редагування': [
      { label: '↩ Скасувати', action: () => { useCanvasStore.getState().undo(); setActiveMenu(null); }, shortcut: 'Ctrl+Z' },
      { label: '↪ Повторити', action: () => { useCanvasStore.getState().redo(); setActiveMenu(null); }, shortcut: 'Ctrl+Y' },
      { divider: true },
      { label: '📄 Копіювати', action: () => { window.dispatchEvent(new CustomEvent('pixelforge:canvas-action', { detail: { action: 'copy' } })); setActiveMenu(null); }, shortcut: 'Ctrl+C' },
      { label: '📋 Вставити', action: () => { window.dispatchEvent(new CustomEvent('pixelforge:canvas-action', { detail: { action: 'paste' } })); setActiveMenu(null); }, shortcut: 'Ctrl+V' },
      { label: '✂ Вирізати', action: () => { window.dispatchEvent(new CustomEvent('pixelforge:canvas-action', { detail: { action: 'cut' } })); setActiveMenu(null); }, shortcut: 'Ctrl+X' },
      { label: '📑 Дублювати', action: () => { window.dispatchEvent(new CustomEvent('pixelforge:canvas-action', { detail: { action: 'duplicate' } })); setActiveMenu(null); }, shortcut: 'Ctrl+D' },
      { label: '⬚ Виділити все', action: () => { window.dispatchEvent(new CustomEvent('pixelforge:canvas-action', { detail: { action: 'selectAll' } })); setActiveMenu(null); }, shortcut: 'Ctrl+A' },
      { divider: true },
      { label: '🗑 Видалити', action: () => {
        if (!fabricCanvas) return;
        fabricCanvas.getActiveObjects().forEach((o: any) => fabricCanvas.remove(o));
        fabricCanvas.discardActiveObject();
        fabricCanvas.renderAll();
        setActiveMenu(null);
      }, shortcut: 'Del' },
    ],
    'Вигляд': [
      { label: '🔍 Збільшити', action: () => setZoom(zoom + 0.1), shortcut: 'Ctrl+=' },
      { label: '🔍 Зменшити', action: () => setZoom(zoom - 0.1), shortcut: 'Ctrl+-' },
      { label: '🔍 100%', action: () => setZoom(1), shortcut: 'Ctrl+0' },
    ],
  };

  return (
    <>
      <header className="header" id="main-header">
        <div className="header-left" ref={menuRef}>
          <div className="header-logo">
            <span className="logo-icon">◆</span>
            <span className="logo-text">PixelForge</span>
          </div>
          {Object.entries(menus).map(([key, items]) => (
            <div className="menu-wrapper" key={key}>
              <button className={`menu-trigger ${activeMenu === key ? 'active' : ''}`} onClick={() => setActiveMenu(activeMenu === key ? null : key)}>
                {key}
              </button>
              {activeMenu === key && (
                <div className="menu-dropdown">
                  {items.map((item: any, i: number) =>
                    item.divider ? <div className="menu-divider" key={i} /> : (
                      <button className="menu-item" key={i} onClick={item.action}>
                        <span>{item.label}</span>
                        {item.shortcut && <span className="menu-shortcut">{item.shortcut}</span>}
                      </button>
                    )
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="header-center">
          <input className="project-name-input" value={projectName} onChange={(e) => setProjectName(e.target.value)} spellCheck={false} />
          
          <div className="resolution-dropdown-container" ref={resMenuRef}>
            <button className="canvas-dimensions-btn" onClick={() => setShowResolutionMenu(!showResolutionMenu)}>
              {canvasWidth} × {canvasHeight}px ▾
            </button>
            {showResolutionMenu && (
              <div className="resolution-dropdown">
                <div className="res-custom-inputs">
                  <input type="number" value={resW} onChange={e => setResW(Number(e.target.value))} className="num-input" />
                  <span>×</span>
                  <input type="number" value={resH} onChange={e => setResH(Number(e.target.value))} className="num-input" />
                  <button onClick={() => { setCanvasSize(resW, resH); setShowResolutionMenu(false); }} className="res-apply-btn">OK</button>
                </div>
                <div className="res-presets">
                  <button className={canvasWidth === 1920 && canvasHeight === 1200 ? 'active' : ''} onClick={() => { setCanvasSize(1920, 1200); setShowResolutionMenu(false); }}>1920 × 1200 (рекомендовано)</button>
                  <button className={canvasWidth === 1920 && canvasHeight === 1080 ? 'active' : ''} onClick={() => { setCanvasSize(1920, 1080); setShowResolutionMenu(false); }}>1920 × 1080</button>
                  <button className={canvasWidth === 1680 && canvasHeight === 1050 ? 'active' : ''} onClick={() => { setCanvasSize(1680, 1050); setShowResolutionMenu(false); }}>1680 × 1050</button>
                  <button className={canvasWidth === 1600 && canvasHeight === 1200 ? 'active' : ''} onClick={() => { setCanvasSize(1600, 1200); setShowResolutionMenu(false); }}>1600 × 1200</button>
                  <button className={canvasWidth === 1600 && canvasHeight === 900 ? 'active' : ''} onClick={() => { setCanvasSize(1600, 900); setShowResolutionMenu(false); }}>1600 × 900</button>
                  <button className={canvasWidth === 1440 && canvasHeight === 900 ? 'active' : ''} onClick={() => { setCanvasSize(1440, 900); setShowResolutionMenu(false); }}>1440 × 900</button>
                  <button className={canvasWidth === 1366 && canvasHeight === 768 ? 'active' : ''} onClick={() => { setCanvasSize(1366, 768); setShowResolutionMenu(false); }}>1366 × 768</button>
                  <button className={canvasWidth === 1280 && canvasHeight === 1024 ? 'active' : ''} onClick={() => { setCanvasSize(1280, 1024); setShowResolutionMenu(false); }}>1280 × 1024</button>
                  <button className={canvasWidth === 1280 && canvasHeight === 720 ? 'active' : ''} onClick={() => { setCanvasSize(1280, 720); setShowResolutionMenu(false); }}>1280 × 720</button>
                </div>
              </div>
            )}
          </div>

          <span className="zoom-indicator">{Math.round(zoom * 100)}%</span>
        </div>

        <div className="header-right">
          <button 
            className="header-btn reset-btn" 
            onClick={handleResetWorkspace}
            style={{ 
              marginRight: '12px', 
              background: 'rgba(235, 94, 85, 0.15)', 
              color: 'rgb(235, 94, 85)', 
              border: '1px solid rgba(235, 94, 85, 0.3)',
              borderRadius: '4px',
              padding: '6px 12px',
              fontSize: '11px',
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.15s'
            }}
          >
            🔄 Скинути робочу область
          </button>

          {isAuthenticated ? (
            <div className="user-section">
              <div className="user-avatar" title={user?.email || ''}>
                {user?.photoURL ? <img src={user.photoURL} alt="" /> : <span>{user?.displayName?.charAt(0) || '?'}</span>}
              </div>
              <span className="user-name">{user?.displayName}</span>
              <button className="header-btn logout-btn" onClick={logoutUser}>Вийти</button>
            </div>
          ) : (
            <button className="header-btn login-btn" onClick={handleLogin}>
              <span>🔑</span> Увійти через Google
            </button>
          )}
        </div>
      </header>

      {showNewProject && (
        <div className="modal-overlay" onClick={() => setShowNewProject(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>Новий проєкт</h2>
            <div className="modal-form">
              <label>Ширина (px) <input type="number" value={newWidth} onChange={(e) => setNewWidth(Number(e.target.value))} min={1} max={8000} /></label>
              <label>Висота (px) <input type="number" value={newHeight} onChange={(e) => setNewHeight(Number(e.target.value))} min={1} max={8000} /></label>
              <div className="modal-presets">
                <button onClick={() => { setNewWidth(1920); setNewHeight(1080); }}>1080p</button>
                <button onClick={() => { setNewWidth(2560); setNewHeight(1440); }}>1440p</button>
                <button onClick={() => { setNewWidth(1080); setNewHeight(1080); }}>Квадрат</button>
                <button onClick={() => { setNewWidth(1080); setNewHeight(1920); }}>Сторіс</button>
              </div>
            </div>
            <div className="modal-actions">
              <button className="modal-btn cancel" onClick={() => setShowNewProject(false)}>Скасувати</button>
              <button className="modal-btn primary" onClick={handleNewProject}>Створити</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
