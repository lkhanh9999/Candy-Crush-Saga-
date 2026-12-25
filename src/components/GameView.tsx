import {
  Check,
  ChevronLeft,
  Lightbulb,
  Map,
  Music,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Match3Engine } from '../game/engine';
import { getLevel, getWorldForLevel } from '../game/levels';
import type { GameSnapshot, ProgressMap } from '../game/types';
import { GoalGlyph } from './GoalGlyph';
import { RoundModal } from './RoundModal';

interface GameViewProps {
  levelId: number;
  progress: ProgressMap;
  musicOn: boolean;
  sfxOn: boolean;
  onWin: (levelId: number, score: number, stars: number) => void;
  onChangeLevel: (levelId: number) => void;
  onOpenMap: () => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  onOpenVolumeModal: () => void;
}

export function GameView({
  levelId,
  progress,
  musicOn,
  sfxOn,
  onWin,
  onChangeLevel,
  onOpenMap,
  onToggleMusic,
  onToggleSfx,
  onOpenVolumeModal,
}: GameViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<Match3Engine | null>(null);
  const reportedWinRef = useRef<number | null>(null);

  const level = getLevel(levelId);
  const world = getWorldForLevel(levelId);

  const [snap, setSnap] = useState<GameSnapshot>(() => ({
    levelId,
    score: 0,
    movesLeft: level.moves,
    starsEarned: 0,
    starThresholds: level.starThresholds,
    goals: level.goals.map((g) => ({
      type: g.type,
      color: g.color,
      target: g.target,
      current: 0,
    })),
    combo: 0,
    status: 'playing',
    hintActive: false,
    shuffling: false,
    isBusy: false,
    message: null,
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new Match3Engine(canvas, (nextSnap) => {
      setSnap(nextSnap);
    });
    engineRef.current = engine;
    engine.loadLevel(getLevel(levelId));
    engine.start();
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // Intentionally mount engine once per session; level switches call loadLevel below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    reportedWinRef.current = null;
    if (engineRef.current) {
      engineRef.current.loadLevel(getLevel(levelId));
    }
  }, [levelId]);

  useEffect(() => {
    if (snap.status === 'won' && reportedWinRef.current !== snap.levelId) {
      reportedWinRef.current = snap.levelId;
      onWin(snap.levelId, snap.score, Math.max(1, snap.starsEarned));
    }
  }, [snap.status, snap.levelId, snap.score, snap.starsEarned, onWin]);

  const starMax = snap.starThresholds[2] || 1;
  const scorePct = Math.min(100, (snap.score / starMax) * 100);
  const bestScore = progress[levelId]?.bestScore ?? 0;
  const lowMoves = snap.movesLeft <= 5 && snap.status === 'playing';

  const handleRestart = () => {
    reportedWinRef.current = null;
    engineRef.current?.loadLevel(getLevel(levelId));
  };

  const handleHint = () => {
    engineRef.current?.triggerHint();
  };

  const handleShuffle = () => {
    engineRef.current?.shuffleBoard();
  };

  return (
    <div className="relative flex h-full w-full flex-col landscape:flex-row overflow-hidden text-white">
      {/* World scenic backdrop */}
      <img
        src={world.bgImage}
        alt={world.name}
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: world.scrim }}
      />

      {/* ========== PORTRAIT TOP HUD (hidden in landscape) ========== */}
      <header className="safe-top safe-x relative z-10 flex flex-col gap-2 pb-1 landscape:hidden">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={onOpenMap}
            className="glass-panel flex h-11 min-w-11 items-center gap-1 rounded-xl px-2.5 text-sm font-medium shrink-0 transition active:scale-95"
            aria-label="Mở bản đồ 100 màn"
          >
            <ChevronLeft size={18} />
            <span className="tabular-nums font-semibold">Màn {levelId}</span>
          </button>

          {/* Center Moves Counter */}
          <div className="glass-panel flex h-11 items-center gap-2 rounded-xl px-4">
            <span className="text-xs text-white/70">Lượt</span>
            <span
              className={`font-[var(--font-display)] text-2xl font-bold tabular-nums leading-none ${
                lowMoves ? 'text-rose-300' : 'text-white'
              }`}
            >
              {snap.movesLeft}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={onOpenVolumeModal}
              className="glass-panel flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-95 text-white"
              aria-label="Điều chỉnh âm lượng"
            >
              <SlidersHorizontal size={16} />
            </button>
            <button
              onClick={onToggleMusic}
              className={`glass-panel flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-95 ${
                musicOn ? 'text-white' : 'text-white/45'
              }`}
              aria-label={musicOn ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
            >
              <Music size={17} />
            </button>
            <button
              onClick={onToggleSfx}
              className={`glass-panel flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-95 ${
                sfxOn ? 'text-white' : 'text-white/45'
              }`}
              aria-label={sfxOn ? 'Tắt âm thanh' : 'Bật âm thanh'}
            >
              {sfxOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
            </button>
          </div>
        </div>

        {/* Score + Goals Row */}
        <div className="glass-panel flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-[var(--font-display)] text-base font-bold tabular-nums leading-none">
                {snap.score.toLocaleString('vi-VN')}
              </span>
              <span className="inline-flex items-center gap-0.5">
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    size={12}
                    className={
                      n <= snap.starsEarned
                        ? 'fill-amber-300 text-amber-300'
                        : 'text-white/25'
                    }
                  />
                ))}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-300 via-rose-300 to-amber-200 transition-all duration-300"
                style={{ width: `${scorePct}%` }}
              />
            </div>
          </div>

          <div className="h-7 w-px bg-white/15 shrink-0" aria-hidden="true" />

          <div className="flex items-center gap-3 shrink-0">
            {snap.goals.map((g, idx) => {
              const done = g.current >= g.target;
              const remain = Math.max(0, g.target - g.current);
              return (
                <div key={`${g.type}-${g.color ?? idx}`} className="flex items-center gap-1.5">
                  <GoalGlyph type={g.type} color={g.color} size={20} />
                  {done ? (
                    <Check size={16} className="text-emerald-300" strokeWidth={3} />
                  ) : (
                    <span className="text-sm font-bold tabular-nums">
                      {g.type === 'score' ? remain.toLocaleString('vi-VN') : remain}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </header>

      {/* ========== LANDSCAPE LEFT RAIL (visible only in landscape) ========== */}
      <aside className="safe-top safe-bottom relative z-10 hidden w-[198px] shrink-0 flex-col justify-between gap-2.5 pl-[max(env(safe-area-inset-left),12px)] pr-2 landscape:flex lg:w-[238px]">
        <div className="flex flex-col gap-2.5">
          <button
            onClick={onOpenMap}
            className="glass-panel flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium whitespace-nowrap transition hover:bg-white/15 active:scale-95"
          >
            <ChevronLeft size={17} />
            <span className="truncate">{world.name}</span>
          </button>

          <div className="glass-panel rounded-2xl p-3">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-white/70">Màn {levelId}</span>
              <span className="text-xs text-white/70">Lượt còn lại</span>
            </div>
            <div className="mt-0.5 flex items-baseline justify-between">
              <span className="font-[var(--font-display)] text-lg font-bold tabular-nums">
                {snap.score.toLocaleString('vi-VN')}
              </span>
              <span
                className={`font-[var(--font-display)] text-3xl font-bold tabular-nums leading-none ${
                  lowMoves ? 'text-rose-300' : 'text-white'
                }`}
              >
                {snap.movesLeft}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-300 via-rose-300 to-amber-200 transition-all duration-300"
                style={{ width: `${scorePct}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-white/70">
              <span>Tiến độ sao</span>
              <span className="inline-flex items-center gap-0.5">
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    size={12}
                    className={
                      n <= snap.starsEarned
                        ? 'fill-amber-300 text-amber-300'
                        : 'text-white/25'
                    }
                  />
                ))}
              </span>
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-3">
            <div className="mb-2 text-xs font-medium text-white/75">Mục tiêu</div>
            <div className="flex flex-col gap-2">
              {snap.goals.map((g, idx) => {
                const done = g.current >= g.target;
                const remain = Math.max(0, g.target - g.current);
                const label =
                  g.type === 'ice'
                    ? 'Phá băng'
                    : g.type === 'frosting'
                    ? 'Phá đá đường'
                    : g.type === 'score'
                    ? 'Điểm'
                    : 'Thu thập';
                return (
                  <div
                    key={`${g.type}-${g.color ?? idx}`}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <GoalGlyph type={g.type} color={g.color} size={19} />
                      <span className="truncate text-xs text-white/85">{label}</span>
                    </div>
                    {done ? (
                      <Check size={16} className="text-emerald-300 shrink-0" strokeWidth={3} />
                    ) : (
                      <span className="font-bold tabular-nums shrink-0">
                        {g.type === 'score' ? remain.toLocaleString('vi-VN') : remain}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <button
          onClick={onOpenMap}
          className="glass-panel flex h-11 items-center justify-center gap-2 rounded-xl text-xs font-medium transition hover:bg-white/15 active:scale-95"
        >
          <Map size={15} />
          <span>Bản đồ 100 màn</span>
        </button>
      </aside>

      {/* ========== CENTER 60FPS CANVAS BOARD ========== */}
      <main className="relative z-10 flex min-h-0 min-w-0 flex-1 items-center justify-center p-2 sm:p-4 landscape:py-2 landscape:px-1 [container-type:size]">
        <div
          className="board-shell relative aspect-square overflow-hidden rounded-[22px] sm:rounded-[28px]"
          style={{
            width: 'min(calc(100cqw - 12px), calc(100cqh - 12px))',
            height: 'min(calc(100cqw - 12px), calc(100cqh - 12px))',
            backgroundColor: world.boardTint,
          }}
        >
          <canvas
            ref={canvasRef}
            className="block h-full w-full touch-none select-none cursor-pointer"
            style={{ touchAction: 'none' }}
            aria-label={`Bàn cờ xếp kẹo màn ${levelId}`}
          />

          {/* Subtle non-blocking toast for shuffle / bonus phase */}
          {snap.message && (
            <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-xl bg-black/75 px-3.5 py-1.5 text-xs font-semibold text-amber-200 backdrop-blur-md whitespace-nowrap">
              {snap.message}
            </div>
          )}
        </div>
      </main>

      {/* ========== LANDSCAPE RIGHT THUMB RAIL (visible only in landscape) ========== */}
      <aside className="safe-top safe-bottom relative z-10 hidden w-[90px] shrink-0 flex-col items-center justify-between gap-2 pl-2 pr-[max(env(safe-area-inset-right),12px)] landscape:flex">
        <div className="flex flex-col gap-2 w-full">
          <button
            onClick={onOpenVolumeModal}
            className="glass-panel flex h-11 w-full items-center justify-center rounded-xl transition active:scale-95 text-white"
            aria-label="Điều chỉnh âm lượng"
          >
            <SlidersHorizontal size={17} />
          </button>
          <button
            onClick={onToggleMusic}
            className={`glass-panel flex h-11 w-full items-center justify-center rounded-xl transition active:scale-95 ${
              musicOn ? 'text-white' : 'text-white/45'
            }`}
            aria-label={musicOn ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
          >
            <Music size={18} />
          </button>
          <button
            onClick={onToggleSfx}
            className={`glass-panel flex h-11 w-full items-center justify-center rounded-xl transition active:scale-95 ${
              sfxOn ? 'text-white' : 'text-white/45'
            }`}
            aria-label={sfxOn ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {sfxOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
        </div>

        <div className="flex flex-col gap-2.5 w-full">
          <button
            onClick={handleHint}
            className={`flex h-14 w-full flex-col items-center justify-center gap-0.5 rounded-2xl border text-[11px] font-semibold transition active:scale-95 ${
              snap.hintActive
                ? 'border-amber-200 bg-amber-400/35 text-amber-100 shadow-lg shadow-amber-500/25'
                : 'border-amber-200/40 bg-amber-400/20 text-amber-100 hover:bg-amber-400/30'
            } backdrop-blur-md`}
          >
            <Lightbulb size={19} />
            <span>Gợi ý</span>
          </button>

          <button
            onClick={handleShuffle}
            className="glass-panel flex h-13 w-full flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-medium transition hover:bg-white/15 active:scale-95"
          >
            <Shuffle size={18} />
            <span>Xáo</span>
          </button>

          <button
            onClick={handleRestart}
            className="glass-panel flex h-13 w-full flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-medium transition hover:bg-white/15 active:scale-95"
          >
            <RotateCcw size={17} />
            <span>Lại</span>
          </button>
        </div>
      </aside>

      {/* ========== PORTRAIT BOTTOM THUMB BAR (hidden in landscape) ========== */}
      <footer className="safe-bottom safe-x relative z-10 grid grid-cols-4 gap-2 pt-1 landscape:hidden">
        <button
          onClick={handleHint}
          className={`flex h-13 items-center justify-center gap-1.5 rounded-2xl border text-sm font-semibold transition active:scale-95 whitespace-nowrap ${
            snap.hintActive
              ? 'border-amber-200 bg-amber-400/35 text-amber-100 shadow-lg shadow-amber-500/25'
              : 'border-amber-200/40 bg-amber-400/20 text-amber-100 hover:bg-amber-400/30'
          } backdrop-blur-md`}
        >
          <Lightbulb size={18} />
          <span>Gợi ý</span>
        </button>

        <button
          onClick={handleShuffle}
          className="glass-panel flex h-13 items-center justify-center gap-1.5 rounded-2xl text-sm font-medium transition hover:bg-white/15 active:scale-95 whitespace-nowrap"
        >
          <Shuffle size={17} />
          <span>Xáo</span>
        </button>

        <button
          onClick={handleRestart}
          className="glass-panel flex h-13 items-center justify-center gap-1.5 rounded-2xl text-sm font-medium transition hover:bg-white/15 active:scale-95 whitespace-nowrap"
        >
          <RotateCcw size={16} />
          <span>Chơi lại</span>
        </button>

        <button
          onClick={onOpenMap}
          className="glass-panel flex h-13 items-center justify-center gap-1.5 rounded-2xl text-sm font-medium transition hover:bg-white/15 active:scale-95 whitespace-nowrap"
        >
          <Map size={17} />
          <span>100 màn</span>
        </button>
      </footer>

      <RoundModal
        status={snap.status}
        levelId={levelId}
        score={snap.score}
        bestScore={bestScore}
        stars={snap.starsEarned}
        onNext={() => onChangeLevel(Math.min(100, levelId + 1))}
        onRetry={handleRestart}
        onMap={onOpenMap}
      />
    </div>
  );
}
