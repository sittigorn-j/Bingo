import React, { useState } from 'react';
import { Grid, X } from 'lucide-react';
import {
  BINGO_COLUMN_THEMES,
  BINGO_LETTERS,
  GameStatus,
  getBallTheme,
} from '../types/bingo';

interface CallerBoardProps {
  status: GameStatus;
  round: number;
  currentNumber: number | null;
  calledNumbers: number[];
  drawIntervalSec: number;
}

export const CallerBoard: React.FC<CallerBoardProps> = ({
  status,
  round,
  currentNumber,
  calledNumbers,
  drawIntervalSec,
}) => {
  const [showMasterModal, setShowMasterModal] = useState(false);

  const recentBalls = [...calledNumbers].reverse().slice(1, 7);
  const calledSet = new Set(calledNumbers);

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="text-xs sm:text-sm text-slate-600">
          <span className="font-semibold text-slate-900">รอบที่ {round}</span>
          <span aria-hidden="true"> · </span>
          <span className="tabular-nums">สุ่มแล้ว {calledNumbers.length}/75</span>
          <span aria-hidden="true"> · </span>
          <span>
            {drawIntervalSec === 0
              ? 'หัวห้องกดสุ่มทีละเลข'
              : `สุ่มทุก ${drawIntervalSec} วิ`}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowMasterModal(true)}
          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Grid className="w-3.5 h-3.5 text-emerald-600" />
          <span>ตาราง 1–75</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
        <div className="flex items-center gap-4 w-full sm:w-auto justify-center sm:justify-start">
          {currentNumber !== null ? (
            <div
              key={currentNumber}
              className={`animate-ball-pop w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center shrink-0 shadow-md border-4 ${getBallTheme(currentNumber).ball}`}
            >
              <span className="font-display tabular-nums text-3xl sm:text-4xl font-extrabold leading-none">
                {currentNumber}
              </span>
            </div>
          ) : (
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-amber-50 border-2 border-dashed border-amber-300 text-amber-600 flex flex-col items-center justify-center shrink-0">
              <span className="text-xs font-semibold">รอเริ่ม</span>
            </div>
          )}

          <div className="flex-1 min-w-0 sm:hidden">
            <p className="text-xs text-slate-500 mb-1.5">เลขที่ออกล่าสุด</p>
            {recentBalls.length > 0 ? (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {recentBalls.slice(0, 4).map((num) => (
                  <span
                    key={num}
                    className={`w-10 h-10 rounded-full border flex items-center justify-center font-display tabular-nums text-sm font-bold leading-none shrink-0 shadow-sm ${getBallTheme(num).miniBall}`}
                  >
                    {num}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-600">ยังไม่มีเลขที่ถูกสุ่ม</p>
            )}
          </div>
        </div>

        <div className="hidden sm:block flex-1 min-w-0">
          <p className="text-xs text-slate-500 mb-2">เลขที่ออกก่อนหน้า</p>
          {recentBalls.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {recentBalls.map((num) => (
                <div
                  key={num}
                  className={`w-11 h-11 rounded-full border flex items-center justify-center shrink-0 shadow-sm ${getBallTheme(num).miniBall}`}
                >
                  <span className="font-display tabular-nums text-base font-bold leading-none">
                    {num}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-600">
              {status === 'LOBBY'
                ? 'หัวหน้าห้องจะเป็นผู้กดเริ่มเกมและสุ่มเลข'
                : 'ยังไม่มีเลขที่ออกก่อนหน้า'}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-200/80 text-xs text-slate-500">
        {status === 'LOBBY' &&
          'รอหัวหน้าห้องกดเริ่มเกม — คุณสามารถสุ่มเปลี่ยนกระดานได้สูงสุด 3 ครั้ง'}
        {status === 'PLAYING' &&
          (calledNumbers.length >= 75
            ? 'สุ่มครบทั้ง 75 เลขแล้ว — กด BINGO! ได้หากครบแถว หรือรอหัวหน้าห้องเริ่มกระดานใหม่'
            : 'แตะหมายเลขบนกระดานของคุณเมื่อตรงกับเลขที่หัวหน้าห้องสุ่มออก')}
        {status === 'PAUSED' && 'หัวหน้าห้องพักการสุ่มเลขชั่วคราว'}
        {status === 'FINISHED' && 'จบรอบแล้ว — รอหัวหน้าห้องกดเริ่มกระดานใหม่'}
      </div>

      {showMasterModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowMasterModal(false)}
        >
          <div
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 p-5 sm:p-6 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  หมายเลขที่สุ่มออกทั้งหมด ({calledNumbers.length}/75)
                </h3>
                <p className="text-xs text-slate-500">
                  ช่องสีเขียวคือหมายเลขที่ถูกเรียกแล้วในรอบนี้
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMasterModal(false)}
                aria-label="ปิดหน้าต่าง"
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {BINGO_LETTERS.map((letter, colIdx) => {
                const start = colIdx * 15 + 1;
                const nums = Array.from({ length: 15 }, (_, i) => start + i);
                const theme = BINGO_COLUMN_THEMES[colIdx];
                return (
                  <div key={letter} className="flex items-start gap-2">
                    <div
                      className={`w-8 h-8 rounded-lg font-display font-bold text-sm flex items-center justify-center shrink-0 ${theme.header}`}
                    >
                      {letter}
                    </div>
                    <div className="grid grid-cols-5 sm:grid-cols-8 gap-1.5 flex-1">
                      {nums.map((n) => {
                        const isCalled = calledSet.has(n);
                        const isLatest = n === currentNumber;
                        return (
                          <div
                            key={n}
                            className={`h-8 rounded-lg font-display tabular-nums text-xs font-bold flex items-center justify-center border ${
                              isLatest
                                ? 'bg-slate-950 border-amber-400 text-amber-300 ring-2 ring-amber-400'
                                : isCalled
                                ? theme.tileCalled
                                : 'bg-slate-50 border-slate-200 text-slate-400'
                            }`}
                          >
                            {n}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
