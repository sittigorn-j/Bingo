import React from 'react';
import { Check, Shuffle, Sparkles, Trophy } from 'lucide-react';
import {
  BINGO_COLUMN_THEMES,
  BINGO_LETTERS,
  GameStatus,
  WinPattern,
  WinnerInfo,
  checkCompletedLines,
  formatRankMedal,
  getBestLineRemaining,
} from '../types/bingo';

interface BingoCardProps {
  title?: string;
  board: number[];
  markedIndices: number[];
  calledNumbers: number[];
  currentNumber: number | null;
  status: GameStatus;
  winPattern: WinPattern;
  targetWinners?: number;
  winnersCount?: number;
  myWinInfo?: WinnerInfo | null;
  assistNumberFind: boolean;
  shufflesUsed: number;
  maxShuffles: number;
  autoMark: boolean;
  onToggleAutoMark: (val: boolean) => void;
  onToggleCell: (index: number) => void;
  onShuffleBoard: () => void;
  onClaimBingo: () => void;
}

export const BingoCard: React.FC<BingoCardProps> = ({
  title = 'กระดานบิงโกของคุณ',
  board,
  markedIndices,
  calledNumbers,
  currentNumber,
  status,
  winPattern,
  targetWinners = 1,
  winnersCount = 0,
  myWinInfo = null,
  assistNumberFind,
  shufflesUsed,
  maxShuffles,
  autoMark,
  onToggleAutoMark,
  onToggleCell,
  onShuffleBoard,
  onClaimBingo,
}) => {
  const markedSet = new Set(markedIndices);
  const calledSet = new Set(calledNumbers);

  const completedLines = checkCompletedLines(board, markedIndices, calledNumbers);
  const isReadyToClaim =
    (status === 'PLAYING' || status === 'PAUSED') &&
    ((winPattern === 'LINE_1' && completedLines.length >= 1) ||
      (winPattern === 'LINE_2' && completedLines.length >= 2) ||
      (winPattern === 'BLACKOUT' &&
        markedIndices.length === 25 &&
        board.every((n, i) => i === 12 || calledSet.has(n))));

  const winningCellSet = new Set<number>();
  if (isReadyToClaim) {
    if (winPattern === 'BLACKOUT') {
      for (let i = 0; i < 25; i++) winningCellSet.add(i);
    } else {
      completedLines.forEach((line) =>
        line.forEach((idx) => winningCellSet.add(idx))
      );
    }
  }

  const remainingToWin = getBestLineRemaining(markedIndices, winPattern);
  const shufflesRemaining = Math.max(0, maxShuffles - shufflesUsed);

  const patternLabel =
    winPattern === 'LINE_1'
      ? 'ชนะเมื่อครบ 1 แถว'
      : winPattern === 'LINE_2'
      ? 'ชนะเมื่อครบ 2 แถว'
      : 'ชนะเมื่อเต็ม 25 ช่อง';

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            {title}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {patternLabel} · กาแล้ว {markedIndices.length}/25 ช่อง
            {targetWinners > 1 && (
              <span className="text-emerald-700 font-semibold">
                {' '}
                · เป้าหมาย {targetWinners} คน (บิงโกแล้ว {winnersCount}/
                {targetWinners})
              </span>
            )}
            {status !== 'LOBBY' &&
              !myWinInfo &&
              remainingToWin > 0 &&
              remainingToWin <= 2 && (
                <span className="text-amber-700 font-semibold">
                  {' '}
                  · อีก {remainingToWin} ช่องบิงโก!
                </span>
              )}
          </p>
        </div>

        {status === 'LOBBY' ? (
          <button
            type="button"
            disabled={shufflesRemaining <= 0}
            onClick={onShuffleBoard}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              shufflesRemaining > 0
                ? 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
                : 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Shuffle
              className={`w-4 h-4 ${
                shufflesRemaining > 0 ? 'text-emerald-600' : 'text-slate-400'
              }`}
            />
            <span>
              {shufflesRemaining > 0
                ? `สุ่มกระดานใหม่ (${shufflesRemaining}/${maxShuffles})`
                : `ใช้สิทธิ์สุ่มครบ ${maxShuffles} ครั้งแล้ว`}
            </span>
          </button>
        ) : assistNumberFind ? (
          <button
            type="button"
            role="switch"
            aria-checked={autoMark}
            onClick={() => onToggleAutoMark(!autoMark)}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              autoMark
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span>กาอัตโนมัติ</span>
            <span className="font-mono text-xs">{autoMark ? 'เปิด' : 'ปิด'}</span>
          </button>
        ) : (
          <span className="text-xs font-medium text-amber-700 whitespace-nowrap">
            โหมดหาเลขเอง
          </span>
        )}
      </div>

      <div className="max-w-md mx-auto">
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2 mb-1.5 sm:mb-2">
          {BINGO_LETTERS.map((letter, colIdx) => (
            <div
              key={letter}
              className={`h-10 sm:h-11 rounded-xl flex items-center justify-center font-display font-extrabold text-lg sm:text-xl select-none shadow-sm ${BINGO_COLUMN_THEMES[colIdx].header}`}
            >
              {letter}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {board.map((num, idx) => {
            const isFree = idx === 12 || num === 0;
            const isMarked = markedSet.has(idx) || isFree;
            const isCurrentBall = !isFree && num === currentNumber;
            const isCalledUnmarked =
              !isFree && !isMarked && calledSet.has(num);
            const isWinningCell = winningCellSet.has(idx);

            return (
              <button
                key={idx}
                type="button"
                disabled={
                  isFree ||
                  status === 'LOBBY' ||
                  status === 'FINISHED' ||
                  Boolean(myWinInfo)
                }
                onClick={() => onToggleCell(idx)}
                aria-label={
                  isFree
                    ? 'ช่องฟรี'
                    : `หมายเลข ${num} ${isMarked ? 'กาแล้ว' : 'ยังไม่กา'}`
                }
                className={`relative aspect-square min-h-[48px] rounded-xl sm:rounded-2xl border flex flex-col items-center justify-center transition-transform duration-150 select-none ${
                  isFree
                    ? 'bg-orange-100 border-orange-300 text-orange-800 cursor-default shadow-sm'
                    : isWinningCell
                    ? 'bg-amber-400 border-yellow-200 text-slate-950 ring-4 ring-amber-300 shadow-lg scale-[1.03]'
                    : isMarked
                    ? 'bg-rose-600 border-rose-700 text-white shadow-md active:scale-95'
                    : assistNumberFind && isCurrentBall
                    ? 'bg-white border-amber-400 text-slate-950 ring-4 ring-amber-400 shadow-md active:scale-95'
                    : assistNumberFind && isCalledUnmarked
                    ? 'bg-white border-emerald-500 text-slate-950 ring-2 ring-emerald-500 shadow-sm active:scale-95'
                    : 'bg-white border-slate-200 text-slate-950 hover:bg-slate-50 active:scale-95'
                }`}
              >
                {isFree ? (
                  <>
                    <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-orange-500" />
                    <span className="text-[10px] sm:text-xs font-bold tracking-wider mt-0.5">
                      FREE
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-display tabular-nums text-lg sm:text-2xl font-bold leading-none">
                      {num}
                    </span>
                    {isMarked && (
                      <Check
                        className="w-3 h-3 sm:w-3.5 sm:h-3.5 absolute top-1 right-1 opacity-90"
                        strokeWidth={3}
                      />
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>

        {(status === 'PLAYING' || status === 'PAUSED') && (
          <div className="mt-5">
            {myWinInfo ? (
              <div className="w-full min-h-[54px] px-5 py-3 rounded-2xl bg-amber-100 border border-amber-300 text-amber-950 font-bold text-sm sm:text-base flex items-center justify-center gap-2 text-center">
                <Trophy className="w-5 h-5 text-amber-600 shrink-0" />
                <span>
                  {formatRankMedal(myWinInfo.rank)} คุณได้ BINGO อันดับ{' '}
                  {myWinInfo.rank} แล้ว! กำลังลุ้นอันดับถัดไป ({winnersCount}/
                  {targetWinners})
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={onClaimBingo}
                className={`w-full min-h-[54px] px-6 py-3 rounded-2xl font-display font-extrabold text-lg tracking-wide transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
                  isReadyToClaim
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md active:scale-[0.98]'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                }`}
              >
                <span>
                  {isReadyToClaim
                    ? winnersCount > 0 && targetWinners > 1
                      ? `กดประกาศ BINGO! ชิงอันดับ ${winnersCount + 1}`
                      : 'กดประกาศ BINGO! ตอนนี้'
                    : 'BINGO! (ยังไม่ครบเงื่อนไข)'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
