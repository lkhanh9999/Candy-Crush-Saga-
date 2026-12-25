import { ChevronLeft, Music, SlidersHorizontal, Star, Volume2, VolumeX } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ALL_LEVELS, getWorldForLevel, WORLDS } from '../game/levels';
import type { ProgressMap } from '../game/types';

interface LevelMapViewProps {
  progress: ProgressMap;
  currentLevelId: number;
  musicOn: boolean;
  sfxOn: boolean;
  onSelectLevel: (levelId: number) => void;
  onBack: () => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  onOpenVolumeModal: () => void;
}

export function LevelMapView({
  progress,
  currentLevelId,
  musicOn,
  sfxOn,
  onSelectLevel,
  onBack,
  onToggleMusic,
  onToggleSfx,
  onOpenVolumeModal,
}: LevelMapViewProps) {
  const initialWorld = getWorldForLevel(currentLevelId).id;
  const [selectedWorldId, setSelectedWorldId] = useState<number>(initialWorld);

  const world = WORLDS.find((w) => w.id === selectedWorldId) ?? WORLDS[0];

  const totalStars = useMemo(
    () => Object.values(progress).reduce((sum, p) => sum + (p?.stars ?? 0), 0),
    [progress]
  );

  const completedCount = useMemo(
    () => Object.values(progress).filter((p) => (p?.stars ?? 0) > 0).length,
    [progress]
  );

  const worldLevels = useMemo(
    () => ALL_LEVELS.filter((lvl) => lvl.worldId === selectedWorldId),
    [selectedWorldId]
  );

  const worldStars = useMemo(
    () => worldLevels.reduce((sum, lvl) => sum + (progress[lvl.id]?.stars ?? 0), 0),
    [worldLevels, progress]
  );

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden text-white">
      {/* Cross-fading painterly world backdrop */}
      <img
        src={world.bgImage}
        alt={world.name}
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-500"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: world.scrim }}
      />

      {/* Safe top bar */}
      <header className="safe-top safe-x relative z-10 flex items-center justify-between gap-3 pb-2">
        <button
          onClick={onBack}
          className="glass-panel flex h-11 min-w-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium whitespace-nowrap shrink-0 transition hover:bg-white/15 active:scale-95"
          aria-label="Quay lại"
        >
          <ChevronLeft size={18} />
          <span className="hidden sm:inline">Trang chủ</span>
        </button>

        <div className="min-w-0 text-center">
          <h1 className="font-[var(--font-display)] text-lg font-bold tracking-tight truncate sm:text-xl">
            Bản đồ 100 màn
          </h1>
          <div className="flex items-center justify-center gap-2 text-xs text-white/80 tabular-nums">
            <span>{completedCount}/100 màn</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Star size={12} className="fill-amber-300 text-amber-300" />
              {totalStars}/300
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={onOpenVolumeModal}
            className="glass-panel flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-95 text-white"
            aria-label="Điều chỉnh âm lượng"
          >
            <SlidersHorizontal size={17} />
          </button>
          <button
            onClick={onToggleMusic}
            className={`glass-panel flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-95 ${
              musicOn ? 'text-white' : 'text-white/45'
            }`}
            aria-label={musicOn ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
          >
            <Music size={18} />
          </button>
          <button
            onClick={onToggleSfx}
            className={`glass-panel flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-95 ${
              sfxOn ? 'text-white' : 'text-white/45'
            }`}
            aria-label={sfxOn ? 'Tắt hiệu ứng âm thanh' : 'Bật hiệu ứng âm thanh'}
          >
            {sfxOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
        </div>
      </header>

      {/* World selector tabs */}
      <div className="safe-x relative z-10 py-1.5">
        <div className="mx-auto flex max-w-4xl items-center gap-1.5 overflow-x-auto pb-1">
          {WORLDS.map((w) => {
            const active = w.id === selectedWorldId;
            return (
              <button
                key={w.id}
                onClick={() => setSelectedWorldId(w.id)}
                className={`flex h-11 shrink-0 items-center gap-2 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap transition active:scale-95 ${
                  active
                    ? 'bg-white text-[#230E26] shadow-md'
                    : 'glass-panel text-white/85 hover:bg-white/15'
                }`}
              >
                <span>{w.name}</span>
                <span className={`text-xs tabular-nums ${active ? 'text-[#230E26]/70' : 'text-white/60'}`}>
                  {w.levelStart}–{w.levelEnd}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main scrollable level grid */}
      <main className="map-scroll safe-bottom safe-x relative z-10 flex-1 pt-1 pb-4">
        <div className="mx-auto max-w-4xl">
          <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
            <div>
              <h2 className="font-[var(--font-display)] text-base font-semibold sm:text-lg">
                {world.name}
              </h2>
              <p className="text-xs text-white/75">{world.subtitle} · Tất cả màn đều sẵn sàng chơi</p>
            </div>
            <div className="flex items-center gap-1 text-sm font-semibold tabular-nums text-amber-200 whitespace-nowrap shrink-0">
              <Star size={14} className="fill-amber-300 text-amber-300" />
              {worldStars}/60
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-5 landscape:grid-cols-5 md:grid-cols-5 lg:grid-cols-10">
            {worldLevels.map((lvl) => {
              const entry = progress[lvl.id];
              const stars = entry?.stars ?? 0;
              const isCurrent = lvl.id === currentLevelId;
              return (
                <button
                  key={lvl.id}
                  onClick={() => onSelectLevel(lvl.id)}
                  className={`relative flex min-h-[68px] flex-col items-center justify-center gap-1 rounded-2xl border p-2 transition active:scale-95 ${
                    isCurrent
                      ? 'border-amber-300 bg-white/25 shadow-lg shadow-amber-500/20'
                      : stars > 0
                      ? 'border-white/25 bg-white/15 hover:bg-white/22'
                      : 'border-white/14 bg-black/30 hover:bg-white/15'
                  } backdrop-blur-md`}
                >
                  <span className="font-[var(--font-display)] text-lg font-bold tabular-nums leading-none">
                    {lvl.id}
                  </span>
                  <div className="flex items-center gap-0.5" aria-label={`${stars} sao`}>
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        size={11}
                        className={
                          n <= stars
                            ? 'fill-amber-300 text-amber-300'
                            : 'text-white/28'
                        }
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
