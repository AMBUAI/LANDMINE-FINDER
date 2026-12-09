import { useCallback, useState } from 'react';
import { Dashboard } from './components/Dashboard';
import { GameScreen } from './components/GameScreen';
import type { DifficultyKey } from './game/types';
import { useFullscreen } from './hooks/useFullscreen';
import { loadFlagModeDefault, loadLastDifficulty, saveLastDifficulty } from './storage';

type Screen = 'dashboard' | 'game';

export default function App() {
  const [screen, setScreen] = useState<Screen>('dashboard');
  const [difficulty, setDifficulty] = useState<DifficultyKey>(
    () => loadLastDifficulty() ?? 'EASY',
  );
  // Bumped whenever a personal best may have changed, so the dashboard
  // re-reads stored scores when it comes back into view.
  const [bestVersion, setBestVersion] = useState(0);
  const { isFullscreen, toggleFullscreen, errorMessage } = useFullscreen();

  const startGame = useCallback((key: DifficultyKey) => {
    saveLastDifficulty(key);
    setDifficulty(key);
    setScreen('game');
  }, []);

  const exitGame = useCallback(() => {
    setBestVersion((value) => value + 1);
    setScreen('dashboard');
  }, []);

  const markBestUpdated = useCallback(() => {
    setBestVersion((value) => value + 1);
  }, []);

  return (
    <div className="app">
      <div className="app__scan" aria-hidden="true" />
      {screen === 'dashboard' ? (
        <Dashboard
          key={bestVersion}
          onSelect={startGame}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          fullscreenError={errorMessage}
        />
      ) : (
        <GameScreen
          difficulty={difficulty}
          initialFlagMode={loadFlagModeDefault()}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onExit={exitGame}
          onBestUpdated={markBestUpdated}
        />
      )}
    </div>
  );
}
