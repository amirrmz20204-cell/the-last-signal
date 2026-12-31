import { useEffect, useRef, useState } from 'react';
import { useGame } from './store/gameStore';
import { game } from './game/engine/Game';
import { audio } from './game/engine/AudioEngine';
import { MainMenu } from './ui/MainMenu';
import { Hud } from './ui/Hud';
import {
  AchievementsScreen,
  LevelSelectScreen,
  SettingsScreen,
  TutorialScreen,
  UpgradesScreen,
  WorldSelectScreen,
} from './ui/Screens';
import {
  AchievementToast,
  BootOverlay,
  GameOverOverlay,
  LoadingOverlay,
  PauseOverlay,
  VictoryOverlay,
} from './ui/Overlays';

export default function App() {
  const screen = useGame((s) => s.screen);
  const hydrated = useGame((s) => s.hydrated);
  const settings = useGame((s) => s.settings);
  const loading = useGame((s) => s.loading);
  const activeLevel = useGame((s) => s.activeLevel);
  const runNonce = useGame((s) => s.runNonce);
  const settingsReturn = useGame((s) => s.settingsReturn);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [engineReady, setEngineReady] = useState(false);

  // Boot: load the IndexedDB save, start WebGL, then show the living attract scene behind the menu.
  useEffect(() => {
    let cancelled = false;
    const unlock = () => void audio.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    (async () => {
      await useGame.getState().hydrate();
      if (cancelled || !canvasRef.current) return;
      await game.init(canvasRef.current);
      if (cancelled) return;
      game.applySettings(useGame.getState().settings);
      setEngineReady(true);
      if (import.meta.env.DEV) {
        (window as unknown as { __game?: typeof game }).__game = game;
        (window as unknown as { __store?: typeof useGame }).__store = useGame;
      }
      void game.enterAttract();
    })();
    return () => {
      cancelled = true;
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      game.destroy();
    };
  }, []);

  // Apply audio volumes, sensitivity and quality changes to the running game.
  useEffect(() => {
    if (!engineReady) return;
    game.applySettings(settings);
  }, [settings, engineReady]);

  // Start (or restart) a run whenever the active level or run nonce changes.
  useEffect(() => {
    if (!engineReady || activeLevel == null) return;
    const s = useGame.getState();
    if (s.screen !== 'playing') return;
    void game.startLevel(activeLevel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLevel, runNonce, engineReady]);

  // Sync pause state with engine.
  useEffect(() => {
    if (!engineReady) return;
    const pausedView = screen === 'paused' || (screen === 'settings' && settingsReturn === 'paused');
    if (pausedView) {
      if (game.currentMode === 'playing') game.setPaused(true);
    } else if (screen === 'playing') {
      game.setPaused(false);
    }
  }, [screen, settingsReturn, engineReady]);

  // Return to the living 3D attract scene whenever we leave gameplay for a menu screen.
  const inGame =
    screen === 'playing' ||
    screen === 'paused' ||
    screen === 'victory' ||
    screen === 'gameover' ||
    (screen === 'settings' && settingsReturn === 'paused');

  useEffect(() => {
    if (!engineReady) return;
    if (!inGame && game.currentMode !== 'attract' && game.currentMode !== 'boot') {
      void game.enterAttract();
    }
  }, [inGame, screen, engineReady]);

  const overlayDark = screen === 'paused' || ((screen === 'settings' || screen === 'tutorial') && settingsReturn === 'paused');

  return (
    <div className={`app ${overlayDark ? 'is-paused' : ''}`} dir="rtl">
      <canvas ref={canvasRef} className="game-canvas" />
      <div className="canvas-vignette" aria-hidden="true" />

      {(!hydrated || screen === 'boot') && <BootOverlay />}

      {hydrated && screen === 'menu' && <MainMenu />}
      {hydrated && screen === 'worlds' && <WorldSelectScreen />}
      {hydrated && screen === 'levels' && <LevelSelectScreen />}
      {hydrated && screen === 'upgrades' && <UpgradesScreen />}
      {hydrated && screen === 'achievements' && <AchievementsScreen />}
      {hydrated && screen === 'settings' && <SettingsScreen />}
      {hydrated && screen === 'tutorial' && <TutorialScreen />}

      {hydrated && screen === 'playing' && <Hud />}
      {hydrated && screen === 'paused' && <PauseOverlay />}
      {hydrated && screen === 'victory' && <VictoryOverlay />}
      {hydrated && screen === 'gameover' && <GameOverOverlay />}

      {hydrated && loading && screen === 'playing' && <LoadingOverlay />}
      <AchievementToast />
    </div>
  );
}
