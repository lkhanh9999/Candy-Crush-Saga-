import { Map, Music, Play, Star, Volume2, VolumeX } from 'lucide-react';
import { getWorldForLevel } from '../game/levels';
import type { ProgressMap } from '../game/types';

interface HomeScreenProps {
  lastLevelId: number;
  progress: ProgressMap;
  musicOn: boolean;
  sfxOn: boolean;
  onPlay: (levelId: number) => void;
  onOpenMap: () => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
}

export function HomeScreen({
  lastLevelId,
  progress,
  musicOn,
  sfxOn,
  onPlay,
  onOpenMap,
  onToggleMusic,
  onToggleSfx,
}: HomeScreenProps) {
  const world = getWorldForLevel(lastLevelId);
  const totalStars = Object.values(progress).reduce((s, p) => s + (p?.stars ?? 0), 0);
  const clearedCount = Object.values(progress).filter((p) => (p?.stars ?? 0) > 0).length;

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden text-white">
      <img
        src={world.bgImage}
        alt={world.name}
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 38%, rgba(42,18,46,0.28) 0%, rgba(22,10,28,0.72) 100%)',
        }}
      />

      {/* Compact top audio strip */}
      <header className="safe-top safe-x relative z-10 flex items-center justify-end gap-2 pb-1">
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
      </header>

      {/* Center hero lockup: gracefully adapts between portrait & landscape on iPhone 11 Pro Max */}
      <main className="safe-x safe-bottom relative z-10 flex flex-1 flex-col items-center justify-center gap-6 landscape:flex-row landscape:gap-12">
        <div className="flex flex-col items-center text-center landscape:items-start landscape:text-left">
          <img
            src="/apple-touch-icon.png"
            alt="Biểu tượng Kẹo Ngọt Saga"
            className="mb-4 h-24 w-24 rounded-[26px] shadow-2xl shadow-black/45 ring-1 ring-white/25 landscape:mb-3 landscape:h-20 landscape:w-20"
          />
          <h1
            className="font-[var(--font-display)] text-4xl font-bold tracking-tight text-white sm:text-5xl landscape:text-4xl"
            style={{ textWrap: 'balance', textShadow: '0 4px 20px rgba(0,0,0,0.45)' }}
          >
            Kẹo Ngọt Saga
          </h1>
          <p className="mt-2 max-w-xs text-sm leading-relaxed text-white/85 sm:text-base">
            100 màn xếp kẹo mượt 60fps, gợi ý thông minh và nhạc nền thư giãn.
          </p>
          <div className="mt-3 flex items-center gap-2 text-xs text-white/80 tabular-nums">
            <span>{world.name}</span>
            <span aria-hidden="true">·</span>
            <span>{clearedCount}/100 màn</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-amber-200">
              <Star size={12} className="fill-amber-300 text-amber-300" />
              {totalStars}/300
            </span>
          </div>
        </div>

        <div className="flex w-full max-w-[280px] flex-col gap-3">
          <button
            onClick={() => onPlay(lastLevelId)}
            className="flex h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#E83A5D] to-[#C81E4C] px-6 text-base font-semibold text-white shadow-xl shadow-rose-950/50 transition hover:brightness-110 active:scale-[0.98] whitespace-nowrap"
          >
            <Play size={20} className="fill-white" />
            <span>{lastLevelId > 1 ? `Chơi tiếp màn ${lastLevelId}` : 'Bắt đầu màn 1'}</span>
          </button>

          <button
            onClick={onOpenMap}
            className="glass-panel flex h-13 w-full items-center justify-center gap-2.5 rounded-2xl px-6 text-base font-medium text-white transition hover:bg-white/18 active:scale-[0.98] whitespace-nowrap"
          >
            <Map size={19} />
            <span>Chọn 100 màn chơi</span>
          </button>
        </div>
      </main>
    </div>
  );
}
