/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { GameView } from './components/GameView';
import { HomeScreen } from './components/HomeScreen';
import { LevelMapView } from './components/LevelMapView';
import { VolumeModal } from './components/VolumeModal';
import { gameAudio } from './game/audio';
import {
  loadAudioSettings,
  loadLastLevel,
  loadProgress,
  saveAudioSettings,
  saveLastLevel,
  saveLevelProgress,
} from './game/storage';
import type { GameScreen, ProgressMap } from './game/types';

export default function App() {
  const [screen, setScreen] = useState<GameScreen>('home');
  const [progress, setProgress] = useState<ProgressMap>(() => loadProgress());
  const [currentLevelId, setCurrentLevelId] = useState<number>(() => loadLastLevel());
  const [audio, setAudio] = useState(() => loadAudioSettings());
  const [volumeOpen, setVolumeOpen] = useState(false);

  useEffect(() => {
    gameAudio.configure(audio.musicOn, audio.sfxOn, audio.musicVolume, audio.sfxVolume);
    saveAudioSettings(audio);
  }, [audio]);

  useEffect(() => {
    // Unlock Web Audio cleanly on first interaction (required by iOS 16 WebKit)
    const unlockOnce = () => {
      gameAudio.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('touchstart', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('touchstart', unlockOnce, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('touchstart', unlockOnce);
    };
  }, []);

  const handleToggleMusic = useCallback(() => {
    gameAudio.unlock();
    setAudio((prev) => ({
      ...prev,
      musicOn: !prev.musicOn,
      musicVolume: !prev.musicOn && prev.musicVolume === 0 ? 75 : prev.musicVolume,
    }));
  }, []);

  const handleToggleSfx = useCallback(() => {
    gameAudio.unlock();
    setAudio((prev) => ({
      ...prev,
      sfxOn: !prev.sfxOn,
      sfxVolume: !prev.sfxOn && prev.sfxVolume === 0 ? 80 : prev.sfxVolume,
    }));
  }, []);

  const handleChangeMusicVolume = useCallback((val: number) => {
    gameAudio.unlock();
    const clamped = Math.max(0, Math.min(100, Math.round(val)));
    setAudio((prev) => ({
      ...prev,
      musicVolume: clamped,
      musicOn: clamped > 0,
    }));
  }, []);

  const handleChangeSfxVolume = useCallback((val: number) => {
    gameAudio.unlock();
    const clamped = Math.max(0, Math.min(100, Math.round(val)));
    setAudio((prev) => ({
      ...prev,
      sfxVolume: clamped,
      sfxOn: clamped > 0,
    }));
  }, []);

  const handlePlayLevel = useCallback((levelId: number) => {
    gameAudio.unlock();
    setCurrentLevelId(levelId);
    saveLastLevel(levelId);
    setScreen('playing');
  }, []);

  const handleWin = useCallback((levelId: number, score: number, stars: number) => {
    const next = saveLevelProgress(levelId, score, stars);
    setProgress(next);
    if (levelId < 100) {
      saveLastLevel(levelId + 1);
    }
  }, []);

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#230E26]">
      {screen === 'home' && (
        <HomeScreen
          lastLevelId={currentLevelId}
          audio={audio}
          onPlay={handlePlayLevel}
          onOpenMap={() => setScreen('map')}
          onToggleMusic={handleToggleMusic}
          onToggleSfx={handleToggleSfx}
          onOpenVolumeModal={() => setVolumeOpen(true)}
        />
      )}

      {screen === 'map' && (
        <LevelMapView
          progress={progress}
          currentLevelId={currentLevelId}
          musicOn={audio.musicOn && audio.musicVolume > 0}
          sfxOn={audio.sfxOn && audio.sfxVolume > 0}
          onSelectLevel={handlePlayLevel}
          onBack={() => setScreen('home')}
          onToggleMusic={handleToggleMusic}
          onToggleSfx={handleToggleSfx}
          onOpenVolumeModal={() => setVolumeOpen(true)}
        />
      )}

      {screen === 'playing' && (
        <GameView
          levelId={currentLevelId}
          progress={progress}
          musicOn={audio.musicOn && audio.musicVolume > 0}
          sfxOn={audio.sfxOn && audio.sfxVolume > 0}
          onWin={handleWin}
          onChangeLevel={handlePlayLevel}
          onOpenMap={() => setScreen('map')}
          onToggleMusic={handleToggleMusic}
          onToggleSfx={handleToggleSfx}
          onOpenVolumeModal={() => setVolumeOpen(true)}
        />
      )}

      <VolumeModal
        open={volumeOpen}
        audio={audio}
        onClose={() => setVolumeOpen(false)}
        onChangeMusicVolume={handleChangeMusicVolume}
        onChangeSfxVolume={handleChangeSfxVolume}
      />
    </div>
  );
}
