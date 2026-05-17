import CanvasEditor from './components/Canvas/CanvasEditor';
import PuzzleWidget from './components/PuzzleWidget/PuzzleWidget';
import ToolsWidget from './components/widgets/ToolsWidget';
import ColorsWidget from './components/widgets/ColorsWidget';
import PropsWidget from './components/widgets/PropsWidget';
import LayersWidget from './components/widgets/LayersWidget';
import ActionsWidget from './components/widgets/ActionsWidget';
import FiltersWidget from './components/widgets/FiltersWidget';
import CollectionsWidget from './components/widgets/CollectionsWidget';
import Header from './components/Header/Header';
import './components/widgets/widgets.css';
import './App.css';

export default function App() {
  return (
    <div className="app" id="pixelforge-app">
      <Header />

      {/* Полотно — займає весь простір */}
      <div className="app-workspace">
        <CanvasEditor />
      </div>

      {/* Пазл-віджети — плавають поверх полотна */}
      <PuzzleWidget id="tools">
        <ToolsWidget />
      </PuzzleWidget>

      <PuzzleWidget id="colors">
        <ColorsWidget />
      </PuzzleWidget>

      <PuzzleWidget id="props">
        <PropsWidget />
      </PuzzleWidget>

      <PuzzleWidget id="layers">
        <LayersWidget />
      </PuzzleWidget>

      <PuzzleWidget id="actions">
        <ActionsWidget />
      </PuzzleWidget>

      <PuzzleWidget id="filters">
        <FiltersWidget />
      </PuzzleWidget>

      <PuzzleWidget id="collections">
        <CollectionsWidget />
      </PuzzleWidget>
    </div>
  );
}
