import React, { useState } from 'react';
import { Trophy, RotateCcw, Sparkles, Zap, Timer } from 'lucide-react';
import {
  GameStatus,
  WinnerInfo,
  formatRankMedal,
  formatRankTitle,
} from '../types/bingo';

interface WinnerBannerProps {
  winner: WinnerInfo;
  winners?: WinnerInfo[];
  status: GameStatus;
  targetWinners: number;
  currentPlayerId: string;
  isHost: boolean;
  onFinishRound?: () => void;
  onNewRound: () => void;
  onReplayPopup?: () => void;
}

export const WinnerBanner: React.FC<WinnerBannerProps> = ({
  winner,
  winners,
  status,
  targetWinners,
  currentPlayerId,
  isHost,
  onFinishRound,
  onNewRound,
  onReplayPopup,
}) => {
  const list = winners && winners.length > 0 ? winners : [winner];
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const currentWinner = list[activeIdx] || list[0] || winner;

  const winningCells = new Set<number>();
  currentWinner.winningLines.forEach((line) =>
    line.forEach((idx) => winningCells.add(idx))
  );
  const markedSet = new Set(currentWinner.markedIndices);

  const isCurrentMe = currentWinner.playerId === currentPlayerId;
  const isRoundFinished = status === 'FINISHED';
  const sameBallAsFirst =
    currentWinner.calledCount === (list[0]?.calledCount ?? currentWinner.calledCount);

  if (!isRoundFinished) {
    return (
      <div className="bg-gradient-to-r from-emerald-700 via-emerald-800 to-teal-900 text-white rounded-3xl p-4 sm:p-5 border border-amber-300/60 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-amber-300 tabular-nums">
                ได้ผู้ชนะ BINGO แล้ว {list.length}/{targetWinners} คน — กำลังลุ้นอันดับ {list.length + 1} ต่อ!
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {list.map((w, idx) => {
                  const rankNum = w.rank ?? idx + 1;
                  return (
                    <span
                      key={w.playerId}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/15 border border-white/20 text-xs font-bold"
                    >
                      <span>{formatRankMedal(rankNum)}</span>
                      <span>
                        อันดับ {rankNum}: {w.playerName}
                        {w.playerId === currentPlayerId ? ' (คุณ)' : ''}
                      </span>
                      <span className="text-[10px] text-amber-200 tabular-nums">
                        · เลขที่ {w.calledCount}
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {isHost && onFinishRound && (
            <button
              type="button"
              onClick={onFinishRound}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0"
            >
              สรุปผลรอบนี้เลย ({list.length} คน)
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white rounded-3xl p-5 sm:p-6 border border-emerald-500 shadow-md">
      {list.length > 1 && (
        <div className="mb-4 pb-3 border-b border-white/20">
          <p className="text-xs font-semibold text-emerald-200 mb-2">
            ผู้ชนะ BINGO ในรอบนี้ ({list.length} คน เรียงตามลำดับและเวลา):
          </p>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {list.map((w, idx) => {
              const rankNum = w.rank ?? idx + 1;
              const medal = formatRankMedal(rankNum);
              const isSameBall = w.calledCount === (list[0]?.calledCount ?? w.calledCount);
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
                  onClick={() => setActiveIdx(idx)}
                  className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${
                    activeIdx === idx
                      ? 'bg-amber-300 border-amber-200 text-slate-950 shadow-md scale-105'
                      : 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
                  }`}
                >
                  <span>{medal}</span>
                  <span className="truncate max-w-[120px]">
                    {w.playerName}
                    {w.playerId === currentPlayerId ? ' (คุณ)' : ''}
                  </span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded ${
                      activeIdx === idx
                        ? 'bg-slate-950/20 text-slate-950 font-extrabold'
                        : 'bg-white/15 text-emerald-100'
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

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 text-[11px] font-extrabold tabular-nums">
                {formatRankMedal(currentWinner.rank)} {formatRankTitle(currentWinner.rank)}
              </span>
              {currentWinner.reactionTimeMs !== undefined && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/25 text-amber-200 text-[11px] font-semibold tabular-nums">
                  <Zap className="w-3 h-3 text-amber-300" />
                  {(currentWinner.reactionTimeMs / 1000).toFixed(2)} วิ
                </span>
              )}
              {currentWinner.rank &&
                currentWinner.rank > 1 &&
                sameBallAsFirst &&
                currentWinner.timeDeltaMs !== undefined &&
                currentWinner.timeDeltaMs > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-emerald-100 text-[11px] font-medium tabular-nums">
                    <Timer className="w-3 h-3 text-emerald-300" />
                    +{(currentWinner.timeDeltaMs / 1000).toFixed(2)} วิ
                  </span>
                )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold leading-tight mt-1">
              {isCurrentMe
                ? `ยินดีด้วย! คุณชนะ BINGO (${formatRankTitle(currentWinner.rank)})`
                : `${currentWinner.playerName} ชนะ BINGO!`}
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100 mt-0.5 tabular-nums">
              สุ่มทั้งหมด {currentWinner.calledCount} หมายเลข
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
          {onReplayPopup && (
            <button
              type="button"
              onClick={onReplayPopup}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>แสดงฉลองผล</span>
            </button>
          )}
          {isHost ? (
            <button
              type="button"
              onClick={onNewRound}
              className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              <span>เริ่มกระดานใหม่</span>
            </button>
          ) : (
            <span className="text-xs text-emerald-100">
              รอหัวหน้าห้องกดเริ่มกระดานใหม่
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-white/15 flex items-center gap-4">
        <div className="w-36 shrink-0">
          <div className="grid grid-cols-5 gap-1">
            {currentWinner.board.map((num, idx) => {
              const isWin = winningCells.has(idx);
              const isMarked = markedSet.has(idx) || idx === 12;
              return (
                <div
                  key={idx}
                  className={`aspect-square rounded text-[10px] font-display tabular-nums font-bold flex items-center justify-center ${
                    isWin
                      ? 'bg-amber-400 text-slate-950'
                      : isMarked
                      ? 'bg-white/25 text-white'
                      : 'bg-white/10 text-emerald-200/70'
                  }`}
                >
                  {idx === 12 ? '★' : num}
                </div>
              );
            })}
          </div>
        </div>
        <div className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
          ช่องสีเหลืองทองคือแถวที่ทำบิงโกสำเร็จในกระดานของ {currentWinner.playerName}
        </div>
      </div>
    </div>
  );
};
