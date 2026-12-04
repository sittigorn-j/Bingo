import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Crown, RotateCcw, Sparkles, Timer, Trophy, X, Zap } from 'lucide-react';
import {
  WinPattern,
  WinnerInfo,
  formatRankMedal,
  formatRankTitle,
} from '../types/bingo';

interface WinnerPopupModalProps {
  winner: WinnerInfo;
  winners?: WinnerInfo[];
  focusPlayerId?: string;
  round: number;
  winPattern: WinPattern;
  currentPlayerId: string;
  isHost: boolean;
  isRoundFinished?: boolean;
  targetWinners?: number;
  autoCloseSec?: number | null;
  onNewRound: () => void;
  onClose: () => void;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  opacity: number;
}

const CONFETTI_COLORS = [
  '#FBBF24', // sunny gold
  '#34D399', // bright emerald
  '#FB7185', // coral rose
  '#60A5FA', // sky blue
  '#F97316', // tangerine
  '#FEF08A', // warm champagne
];

export const WinnerPopupModal: React.FC<WinnerPopupModalProps> = ({
  winner,
  winners,
  focusPlayerId,
  round,
  winPattern,
  currentPlayerId,
  isHost,
  isRoundFinished = true,
  targetWinners = 1,
  autoCloseSec = null,
  onNewRound,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const list = winners && winners.length > 0 ? winners : [winner];
  const [activeIdx, setActiveIdx] = React.useState<number>(() => {
    if (focusPlayerId) {
      const fIdx = list.findIndex((w) => w.playerId === focusPlayerId);
      if (fIdx !== -1) return fIdx;
    }
    const meIdx = list.findIndex((w) => w.playerId === currentPlayerId);
    return meIdx !== -1 ? meIdx : 0;
  });
  const [secondsLeft, setSecondsLeft] = React.useState<number>(
    () => autoCloseSec ?? 0
  );
  const currentWinner = list[activeIdx] || winner;
  const isMe = currentWinner.playerId === currentPlayerId;

  useEffect(() => {
    if (!autoCloseSec || autoCloseSec <= 0) return;
    setSecondsLeft(autoCloseSec);
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [autoCloseSec]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const pieces: ConfettiPiece[] = [];
    const spawnBurst = (originX: number, originY: number, count: number, spreadAngle: number, baseAngle: number) => {
      for (let i = 0; i < count; i++) {
        const angle = baseAngle + (Math.random() - 0.5) * spreadAngle;
        const speed = 6 + Math.random() * 11;
        pieces.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2,
          w: 6 + Math.random() * 6,
          h: 4 + Math.random() * 8,
          color:
            CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.24,
          opacity: 1,
        });
      }
    };

    const w = window.innerWidth;
    const h = window.innerHeight;
    spawnBurst(w * 0.15, h * 0.85, 55, Math.PI * 0.45, -Math.PI * 0.35);
    spawnBurst(w * 0.85, h * 0.85, 55, Math.PI * 0.45, -Math.PI * 0.65);
    spawnBurst(w * 0.5, h * 0.1, 45, Math.PI * 0.8, Math.PI * 0.5);

    const secondBurstTimer = window.setTimeout(() => {
      spawnBurst(window.innerWidth * 0.25, window.innerHeight * 0.75, 40, Math.PI * 0.5, -Math.PI * 0.4);
      spawnBurst(window.innerWidth * 0.75, window.innerHeight * 0.75, 40, Math.PI * 0.5, -Math.PI * 0.6);
    }, 450);

    const render = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let i = pieces.length - 1; i >= 0; i--) {
        const p = pieces[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22; // gravity
        p.vx *= 0.99; // air drag
        p.rotation += p.rotationSpeed;
        if (p.y > window.innerHeight * 0.85) {
          p.opacity -= 0.025;
        }
        if (p.opacity <= 0 || p.y > window.innerHeight + 40) {
          pieces.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.opacity);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      if (pieces.length > 0) {
        animId = window.requestAnimationFrame(render);
      }
    };

    animId = window.requestAnimationFrame(render);

    return () => {
      window.clearTimeout(secondBurstTimer);
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [currentWinner.playerId, round]);

  const winningCells = new Set<number>();
  currentWinner.winningLines.forEach((line) =>
    line.forEach((idx) => winningCells.add(idx))
  );
  const markedSet = new Set(currentWinner.markedIndices);

  const patternLabel =
    winPattern === 'LINE_1'
      ? 'ชนะ 1 แถว'
      : winPattern === 'LINE_2'
      ? 'ชนะ 2 แถว'
      : 'ชนะเต็มกระดาน';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="winner-popup-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-[#04110B]/80 backdrop-blur-md"
      />

      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-10"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.78, y: 28 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 16 }}
        transition={{ type: 'spring', stiffness: 280, damping: 22 }}
        onClick={(e) => e.stopPropagation()}
        className="relative z-20 w-full max-w-xl rounded-[32px] bg-gradient-to-b from-emerald-600 via-emerald-700 to-teal-900 border-2 border-amber-300/70 shadow-[0_24px_90px_rgba(0,0,0,0.65)] text-white overflow-hidden my-auto"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[460px] h-[280px] rounded-full bg-amber-300/30 blur-3xl"
        />

        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดประกาศผลรางวัล"
          className="absolute top-4 right-4 z-30 min-h-[44px] min-w-[44px] rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="relative p-6 sm:p-8 flex flex-col items-center text-center">
          {list.length > 1 && (
            <div className="w-full mb-4">
              <p className="text-[11px] sm:text-xs font-semibold text-emerald-200/90 mb-2">
                ผู้ชนะ BINGO ในรอบนี้ ({list.length} คน เรียงตามลำดับ):
              </p>
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                {list.map((w, i) => {
                  const rankNum = w.rank ?? i + 1;
                  const medal = formatRankMedal(rankNum);
                  const isWinnerMe = w.playerId === currentPlayerId;
                  const isSameBall =
                    w.calledCount === (list[0]?.calledCount ?? w.calledCount);
                  const deltaStr =
                    rankNum === 1
                      ? 'อันดับ 1'
                      : isSameBall && w.timeDeltaMs && w.timeDeltaMs > 0
                      ? `+${(w.timeDeltaMs / 1000).toFixed(2)}s`
                      : `เลขที่ ${w.calledCount}`;

                  return (
                    <button
                      key={w.playerId}
                      type="button"
                      onClick={() => setActiveIdx(i)}
                      className={`min-h-[38px] px-3 py-1 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${
                        activeIdx === i
                          ? 'bg-amber-300 border-amber-200 text-slate-950 shadow-md scale-105'
                          : 'bg-white/15 hover:bg-white/25 border-white/20 text-white'
                      }`}
                    >
                      <span>{medal}</span>
                      <span className="truncate max-w-[110px]">
                        {w.playerName}
                        {isWinnerMe ? ' (คุณ)' : ''}
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-md tabular-nums ${
                          activeIdx === i
                            ? 'bg-slate-950/20 text-slate-950 font-extrabold'
                            : 'bg-white/15 text-emerald-100 font-medium'
                        }`}
                      >
                        {deltaStr}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <motion.div
            initial={{ scale: 0.4, rotate: -14 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 16, delay: 0.08 }}
            className="relative mb-3"
          >
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-br from-amber-300 via-amber-400 to-orange-400 text-slate-950 flex items-center justify-center shadow-[0_12px_36px_rgba(251,191,36,0.5)] border-2 border-amber-100">
              {isMe ? (
                <Crown className="w-10 h-10 sm:w-12 sm:h-12" strokeWidth={2.2} />
              ) : (
                <Trophy className="w-10 h-10 sm:w-12 sm:h-12" strokeWidth={2.2} />
              )}
            </div>
            <motion.div
              animate={{ rotate: [0, 12, -12, 0], scale: [1, 1.15, 1] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-rose-500 border-2 border-amber-200 flex items-center justify-center text-white shadow-sm"
            >
              <Sparkles className="w-4 h-4" />
            </motion.div>
          </motion.div>

          {/* Rank Badge */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/35 border border-amber-300/40 text-amber-300 text-xs sm:text-sm font-extrabold mb-1">
            <span>{formatRankMedal(currentWinner.rank)}</span>
            <span>{formatRankTitle(currentWinner.rank)}</span>
            {isMe && <span className="text-emerald-300 font-bold">(ของคุณ)</span>}
          </div>

          <motion.h2
            id="winner-popup-title"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.16 }}
            className="mt-1 font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white [text-wrap:balance]"
          >
            {currentWinner.playerName}
          </motion.h2>

          {/* Speed & timing metadata */}
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm">
            {currentWinner.reactionTimeMs !== undefined && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-400/20 border border-amber-300/35 text-amber-200 font-semibold tabular-nums">
                <Zap className="w-3.5 h-3.5 text-amber-300" />
                ความเร็ว { (currentWinner.reactionTimeMs / 1000).toFixed(2) } วิ
              </span>
            )}
            {currentWinner.rank &&
              currentWinner.rank > 1 &&
              currentWinner.calledCount === (list[0]?.calledCount ?? currentWinner.calledCount) &&
              currentWinner.timeDeltaMs !== undefined &&
              currentWinner.timeDeltaMs > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/15 border border-white/20 text-emerald-100 font-semibold tabular-nums">
                  <Timer className="w-3.5 h-3.5 text-emerald-300" />
                  ช้ากว่าอันดับ 1 +{(currentWinner.timeDeltaMs / 1000).toFixed(2)} วิ
                </span>
              )}
            <span className="text-emerald-100/80 tabular-nums">
              รอบที่ {round} · {patternLabel} · สุ่มทั้งหมด {currentWinner.calledCount} หมายเลข
            </span>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.24 }}
            className="mt-6 w-full max-w-[290px] sm:max-w-[320px] bg-black/25 rounded-2xl border border-white/15 p-3.5 sm:p-4"
          >
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {currentWinner.board.map((num, idx) => {
                const isWin = winningCells.has(idx);
                const isMarked = markedSet.has(idx) || idx === 12;
                return (
                  <motion.div
                    key={idx}
                    initial={isWin ? { scale: 0.8 } : false}
                    animate={isWin ? { scale: [0.85, 1.08, 1] } : undefined}
                    transition={
                      isWin
                        ? { delay: 0.28 + (idx % 5) * 0.05, duration: 0.35 }
                        : undefined
                    }
                    className={`aspect-square rounded-xl font-display tabular-nums text-sm sm:text-base font-extrabold flex items-center justify-center ${
                      isWin
                        ? 'bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.5)]'
                        : isMarked
                        ? 'bg-white/25 text-white border border-white/20'
                        : 'bg-white/10 text-emerald-100/55'
                    }`}
                  >
                    {idx === 12 ? '★' : num}
                  </motion.div>
                );
              })}
            </div>
            <p className="mt-2.5 text-[11px] sm:text-xs text-amber-200/90">
              ช่องสีทองคือแถวที่ทำบิงโกสำเร็จ
            </p>
          </motion.div>

          <div className="mt-6 w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {!isRoundFinished ? (
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-300 via-amber-400 to-amber-300 hover:from-amber-200 hover:to-amber-300 text-slate-950 text-sm sm:text-base font-extrabold flex items-center justify-center gap-2 transition-colors whitespace-nowrap tabular-nums"
              >
                <span>
                  ได้ผู้ชนะ {list.length}/{targetWinners} คน · สุ่มเลขถัดไปใน{' '}
                  {Math.max(1, secondsLeft)} วิ
                </span>
              </button>
            ) : isHost ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNewRound();
                  }}
                  className="flex-1 min-h-[50px] px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-300 via-amber-400 to-amber-300 hover:from-amber-200 hover:to-amber-300 text-slate-950 text-sm sm:text-base font-extrabold flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-[0.98] whitespace-nowrap"
                >
                  <RotateCcw className="w-5 h-5" />
                  <span>เริ่มกระดานใหม่ (รอบที่ {round + 1})</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[50px] px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  ปิดหน้าต่าง
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-300 via-amber-400 to-amber-300 hover:from-amber-200 hover:to-amber-300 text-slate-950 text-sm sm:text-base font-extrabold transition-colors whitespace-nowrap"
              >
                ปิดหน้าต่างประกาศผล
              </button>
            )}
          </div>
        </div>

        {autoCloseSec && autoCloseSec > 0 && (
          <div className="h-1.5 w-full bg-black/30 overflow-hidden">
            <motion.div
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: autoCloseSec, ease: 'linear' }}
              style={{ transformOrigin: 'left center' }}
              className="h-full w-full bg-amber-300"
            />
          </div>
        )}
      </motion.div>
    </div>
  );
};
