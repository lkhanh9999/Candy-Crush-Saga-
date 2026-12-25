import { Download, Map, Music, Play, Star, Volume2, VolumeX, X } from 'lucide-react';
import { useState } from 'react';
import { getWorldForLevel } from '../game/levels';
import type { ProgressMap } from '../game/types';
import { usePWAInstall } from '../hooks/usePWAInstall';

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
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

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
        {!isInstalled && (isInstallable || isIOS) && (
          <button
            onClick={() => {
              if (isInstallable) {
                void install();
              } else {
                setShowIOSGuide(true);
              }
            }}
            className="glass-panel flex h-11 items-center gap-2 rounded-xl px-3 text-xs font-medium whitespace-nowrap shrink-0 transition hover:bg-white/15 active:scale-95"
          >
            <Download size={15} />
            <span>{isIOS ? 'Cài lên iPhone' : 'Cài đặt ứng dụng'}</span>
          </button>
        )}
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

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-5 backdrop-blur-sm">
          <div className="glass-panel relative w-full max-w-sm rounded-3xl p-6 text-white">
            <button
              onClick={() => setShowIOSGuide(false)}
              className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-xl text-white/70 hover:bg-white/10 hover:text-white"
              aria-label="Đóng"
            >
              <X size={18} />
            </button>
            <h2 className="font-[var(--font-display)] text-lg font-bold">
              Cài đặt trên iPhone (iOS 16)
            </h2>
            <ol className="mt-3 space-y-2 text-sm text-white/85 list-decimal pl-5 leading-relaxed">
              <li>Nhấn nút <strong>Chia sẻ</strong> (ô vuông có mũi tên lên) trên thanh Safari.</li>
              <li>Cuộn xuống và chọn <strong>Thêm vào MH chính</strong>.</li>
              <li>Nhấn <strong>Thêm</strong> để mở game toàn màn hình không có thanh trình duyệt.</li>
            </ol>
            <button
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 h-11 w-full rounded-xl bg-white text-sm font-semibold text-[#230E26] active:scale-95"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
