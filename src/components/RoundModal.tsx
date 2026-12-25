import { Map, Play, RotateCcw, Star } from 'lucide-react';
import { TOTAL_LEVELS } from '../game/levels';
import type { RoundStatus } from '../game/types';

interface RoundModalProps {
  status: RoundStatus;
  levelId: number;
  score: number;
  bestScore: number;
  stars: number;
  onNext: () => void;
  onRetry: () => void;
  onMap: () => void;
}

export function RoundModal({
  status,
  levelId,
  score,
  bestScore,
  stars,
  onNext,
  onRetry,
  onMap,
}: RoundModalProps) {
  if (status === 'playing') return null;
  const won = status === 'won';
  const hasNext = levelId < TOTAL_LEVELS;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/62 p-4 backdrop-blur-sm">
      <div className="glass-panel w-full max-w-sm rounded-3xl p-6 text-center text-white">
        <div className="text-xs font-medium text-white/75 tabular-nums">Màn {levelId}</div>
        <h2 className="mt-1 font-[var(--font-display)] text-2xl font-bold tracking-tight">
          {won ? 'Hoàn thành!' : 'Hết lượt rồi'}
        </h2>

        {/* Stars */}
        <div className="my-4 flex items-center justify-center gap-3">
          {[1, 2, 3].map((n) => (
            <Star
              key={n}
              size={38}
              className={
                won && n <= stars
                  ? 'fill-amber-300 text-amber-200 drop-shadow-[0_0_12px_rgba(252,211,77,0.65)] scale-105 transition'
                  : 'text-white/22'
              }
            />
          ))}
        </div>

        <div className="flex items-center justify-center gap-5 border-y border-white/12 py-3 text-sm tabular-nums">
          <div>
            <div className="text-xs text-white/65">Điểm</div>
            <div className="font-[var(--font-display)] text-xl font-bold">
              {score.toLocaleString('vi-VN')}
            </div>
          </div>
          <div className="h-8 w-px bg-white/12" aria-hidden="true" />
          <div>
            <div className="text-xs text-white/65">Kỷ lục</div>
            <div className="font-[var(--font-display)] text-xl font-bold text-amber-200">
              {Math.max(score, bestScore).toLocaleString('vi-VN')}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          {won && hasNext ? (
            <button
              onClick={onNext}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E83A5D] to-[#C81E4C] text-sm font-semibold text-white shadow-lg transition hover:brightness-110 active:scale-[0.98]"
            >
              <Play size={18} className="fill-white" />
              <span>Sang màn {levelId + 1}</span>
            </button>
          ) : (
            <button
              onClick={onRetry}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E83A5D] to-[#C81E4C] text-sm font-semibold text-white shadow-lg transition hover:brightness-110 active:scale-[0.98]"
            >
              <RotateCcw size={17} />
              <span>{won ? 'Chơi lại màn 100' : 'Thử lại màn này'}</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            {won && hasNext && (
              <button
                onClick={onRetry}
                className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-white/12 text-sm font-medium transition hover:bg-white/20 active:scale-95"
              >
                <RotateCcw size={15} />
                <span>Chơi lại</span>
              </button>
            )}
            <button
              onClick={onMap}
              className={`flex h-11 items-center justify-center gap-1.5 rounded-xl bg-white/12 text-sm font-medium transition hover:bg-white/20 active:scale-95 ${
                won && hasNext ? '' : 'col-span-2'
              }`}
            >
              <Map size={15} />
              <span>Bản đồ 100 màn</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
