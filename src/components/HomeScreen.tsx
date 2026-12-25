import { Map, Music, Play, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import { getWorldForLevel } from '../game/levels';
import type { AudioSettings } from '../game/types';

interface HomeScreenProps {
  lastLevelId: number;
  audio: AudioSettings;
  onPlay: (levelId: number) => void;
  onOpenMap: () => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  onOpenVolumeModal: () => void;
}

export function HomeScreen({
  lastLevelId,
  audio,
  onPlay,
  onOpenMap,
  onToggleMusic,
  onToggleSfx,
  onOpenVolumeModal,
}: HomeScreenProps) {
  const world = getWorldForLevel(lastLevelId);
  const musicPct = audio.musicOn ? audio.musicVolume : 0;
  const sfxPct = audio.sfxOn ? audio.sfxVolume : 0;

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
          onClick={onOpenVolumeModal}
          className="glass-panel flex h-11 items-center gap-2 rounded-xl px-3 text-xs font-medium whitespace-nowrap transition hover:bg-white/15 active:scale-95"
          aria-label="Điều chỉnh âm lượng"
        >
          <SlidersHorizontal size={15} />
          <span className="tabular-nums">{Math.round((musicPct + sfxPct) / 2)}%</span>
        </button>
        <button
          onClick={onToggleMusic}
          className={`glass-panel flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-95 ${
            audio.musicOn && audio.musicVolume > 0 ? 'text-white' : 'text-white/45'
          }`}
          aria-label={audio.musicOn ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
        >
          <Music size={18} />
        </button>
        <button
          onClick={onToggleSfx}
          className={`glass-panel flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-95 ${
            audio.sfxOn && audio.sfxVolume > 0 ? 'text-white' : 'text-white/45'
          }`}
          aria-label={audio.sfxOn ? 'Tắt hiệu ứng âm thanh' : 'Bật hiệu ứng âm thanh'}
        >
          {audio.sfxOn && audio.sfxVolume > 0 ? <Volume2 size={18} /> : <VolumeX size={18} />}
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
        </div>

        <div className="flex w-full max-w-[290px] flex-col gap-3">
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
