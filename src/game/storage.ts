import type { AudioSettings, ProgressMap } from './types';

const PROGRESS_KEY = 'keo_ngot_saga_progress_v1';
const AUDIO_KEY = 'keo_ngot_saga_audio_v1';
const LAST_LEVEL_KEY = 'keo_ngot_saga_last_level_v1';

export function loadProgress(): ProgressMap {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLevelProgress(levelId: number, score: number, stars: number): ProgressMap {
  const current = loadProgress();
  const prev = current[levelId];
  const next: ProgressMap = {
    ...current,
    [levelId]: {
      stars: Math.max(prev?.stars ?? 0, stars),
      bestScore: Math.max(prev?.bestScore ?? 0, score),
    },
  };
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues cleanly
  }
  return next;
}

export function loadAudioSettings(): AudioSettings {
  try {
    const raw = localStorage.getItem(AUDIO_KEY);
    if (!raw) return { musicOn: true, sfxOn: true, musicVolume: 80, sfxVolume: 85 };
    const parsed = JSON.parse(raw);
    const mv = typeof parsed.musicVolume === 'number' ? Math.max(0, Math.min(100, parsed.musicVolume)) : 80;
    const sv = typeof parsed.sfxVolume === 'number' ? Math.max(0, Math.min(100, parsed.sfxVolume)) : 85;
    return {
      musicOn: typeof parsed.musicOn === 'boolean' ? parsed.musicOn : true,
      sfxOn: typeof parsed.sfxOn === 'boolean' ? parsed.sfxOn : true,
      musicVolume: mv,
      sfxVolume: sv,
    };
  } catch {
    return { musicOn: true, sfxOn: true, musicVolume: 80, sfxVolume: 85 };
  }
}

export function saveAudioSettings(settings: AudioSettings): void {
  try {
    localStorage.setItem(AUDIO_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function loadLastLevel(): number {
  try {
    const raw = localStorage.getItem(LAST_LEVEL_KEY);
    const n = raw ? parseInt(raw, 10) : 1;
    if (Number.isFinite(n) && n >= 1 && n <= 100) return n;
  } catch {
    // Ignore
  }
  return 1;
}

export function saveLastLevel(levelId: number): void {
  try {
    localStorage.setItem(LAST_LEVEL_KEY, String(Math.max(1, Math.min(100, levelId))));
  } catch {
    // Ignore
  }
}
