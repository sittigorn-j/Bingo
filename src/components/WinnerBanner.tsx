import React from 'react';
import { Trophy, RotateCcw, Sparkles } from 'lucide-react';
import { WinnerInfo } from '../types/bingo';

interface WinnerBannerProps {
  winner: WinnerInfo;
  isMe: boolean;
  isHost: boolean;
  onNewRound: () => void;
  onReplayPopup?: () => void;
}

export const WinnerBanner: React.FC<WinnerBannerProps> = ({
  winner,
  isMe,
  isHost,
  onNewRound,
  onReplayPopup,
}) => {
  const winningCells = new Set<number>();
  winner.winningLines.forEach((line) =>
    line.forEach((idx) => winningCells.add(idx))
  );
  const markedSet = new Set(winner.markedIndices);

  return (
    <div className="bg-gradient-to-br from-emerald-600 to-teal-700 text-white rounded-3xl p-5 sm:p-6 border border-emerald-500 shadow-sm">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold leading-tight">
              {isMe ? 'ยินดีด้วย! คุณชนะ BINGO!' : `${winner.playerName} ชนะ BINGO!`}
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100 mt-0.5 tabular-nums">
              สุ่มทั้งหมด {winner.calledCount} หมายเลข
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
            {winner.board.map((num, idx) => {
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
          ช่องสีเหลืองทองคือแถวที่ทำบิงโกสำเร็จในกระดานของ {winner.playerName}
        </div>
      </div>
    </div>
  );
};
