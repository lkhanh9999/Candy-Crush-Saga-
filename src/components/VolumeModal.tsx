import { Music, Volume2, X } from 'lucide-react';
import type { AudioSettings } from '../game/types';

interface VolumeModalProps {
  open: boolean;
  audio: AudioSettings;
  onClose: () => void;
  onChangeMusicVolume: (val: number) => void;
  onChangeSfxVolume: (val: number) => void;
}

export function VolumeModal({
  open,
  audio,
  onClose,
  onChangeMusicVolume,
  onChangeSfxVolume,
}: VolumeModalProps) {
  if (!open) return null;

  const musicPct = audio.musicOn ? audio.musicVolume : 0;
  const sfxPct = audio.sfxOn ? audio.sfxVolume : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-panel relative w-full max-w-sm rounded-3xl p-6 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-xl text-white/75 hover:bg-white/10 hover:text-white"
          aria-label="Đóng"
        >
          <X size={18} />
        </button>

        <h2 className="font-[var(--font-display)] text-lg font-bold">Âm lượng</h2>

        <div className="mt-5 space-y-5">
          <div>
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 font-medium text-white/90">
                <Music size={16} className="text-amber-200" />
                Nhạc nền
              </span>
              <span className="font-semibold tabular-nums text-amber-200">{musicPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={musicPct}
              onChange={(e) => onChangeMusicVolume(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-white/20 accent-[#E83A5D]"
              aria-label="Âm lượng nhạc nền"
            />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 font-medium text-white/90">
                <Volume2 size={16} className="text-sky-200" />
                Hiệu ứng âm thanh
              </span>
              <span className="font-semibold tabular-nums text-sky-200">{sfxPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={sfxPct}
              onChange={(e) => onChangeSfxVolume(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-white/20 accent-[#E83A5D]"
              aria-label="Âm lượng hiệu ứng"
            />
          </div>
        </div>

        <button
          onClick={onClose}
          className="mt-6 h-11 w-full rounded-xl bg-white text-sm font-semibold text-[#230E26] active:scale-95"
        >
          Xong
        </button>
      </div>
    </div>
  );
}
