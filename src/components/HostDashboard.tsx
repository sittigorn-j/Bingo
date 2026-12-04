import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Play, Pause, Dices, RotateCcw, QrCode, Monitor, Trophy, Grid3X3 } from 'lucide-react';
import {
  BINGO_COLUMN_THEMES,
  BINGO_LETTERS,
  GameStatus,
  PlayerPublic,
  WinPattern,
  WinnerInfo,
  formatRankMedal,
  getBallTheme,
} from '../types/bingo';

interface HostDashboardProps {
  roomCode: string;
  shareUrl: string;
  status: GameStatus;
  round: number;
  currentNumber: number | null;
  calledNumbers: number[];
  drawIntervalSec: number;
  winPattern: WinPattern;
  targetWinners: number;
  assistNumberFind: boolean;
  hostPlays: boolean;
  players: PlayerPublic[];
  winners: WinnerInfo[];
  hostBoardSlot?: React.ReactNode;
  onStartGame: () => void;
  onPauseGame: () => void;
  onDrawNow: () => void;
  onFinishRound: () => void;
  onNewRound: () => void;
  onUpdateSettings: (
    winPattern?: WinPattern,
    drawIntervalSec?: number,
    assistNumberFind?: boolean,
    targetWinners?: number,
    hostPlays?: boolean
  ) => void;
  onOpenQr: () => void;
  onOpenBigScreen: () => void;
}

export const HostDashboard: React.FC<HostDashboardProps> = ({
  roomCode,
  shareUrl,
  status,
  round,
  currentNumber,
  calledNumbers,
  drawIntervalSec,
  winPattern,
  targetWinners,
  assistNumberFind,
  hostPlays,
  players,
  winners,
  hostBoardSlot,
  onStartGame,
  onPauseGame,
  onDrawNow,
  onFinishRound,
  onNewRound,
  onUpdateSettings,
  onOpenQr,
  onOpenBigScreen,
}) => {
  const calledSet = new Set(calledNumbers);
  const recentBalls = [...calledNumbers].reverse().slice(1, 7);

  const participantPlayers = players.filter(
    (p) => p.role === 'PLAYER' || (p.role === 'HOST' && hostPlays)
  );
  const onlineParticipants = participantPlayers.filter((p) => p.connected).length;
  const oneAwayCount =
    status === 'PLAYING' || status === 'PAUSED'
      ? participantPlayers.filter(
          (p) => p.connected && p.bestLineRemaining === 1
        ).length
      : 0;

  return (
    <div className="space-y-4">
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              แผงควบคุมหัวหน้าห้อง
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 tabular-nums">
              รอบที่ {round}
              <span aria-hidden="true"> · </span>
              ผู้เข้าร่วม {onlineParticipants}/{participantPlayers.length} คน
              <span aria-hidden="true"> · </span>
              สุ่มแล้ว {calledNumbers.length}/75
              {targetWinners > 1 && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-semibold text-emerald-700">
                    หาผู้ชนะ {winners.length}/{targetWinners} คน
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {oneAwayCount > 0 && (
              <span className="text-xs sm:text-sm font-semibold text-amber-700 tabular-nums">
                ใกล้บิงโก {oneAwayCount} คน!
              </span>
            )}
            <button
              type="button"
              role="switch"
              aria-checked={hostPlays}
              onClick={() =>
                onUpdateSettings(
                  undefined,
                  undefined,
                  undefined,
                  undefined,
                  !hostPlays
                )
              }
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                hostPlays
                  ? 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
              }`}
            >
              <Grid3X3 className="w-4 h-4" />
              <span>กระดานหัวห้อง: {hostPlays ? 'เปิด' : 'ปิด'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenBigScreen}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Monitor className="w-4 h-4 text-emerald-600" />
              <span>สะท้อนขึ้นจอใหญ่</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-5">
          {currentNumber !== null ? (
            <div
              key={currentNumber}
              className={`animate-ball-pop w-24 h-24 sm:w-28 sm:h-28 rounded-full flex items-center justify-center shrink-0 shadow-md border-4 ${getBallTheme(currentNumber).ball}`}
            >
              <span className="font-display tabular-nums text-4xl sm:text-5xl font-extrabold leading-none">
                {currentNumber}
              </span>
            </div>
          ) : (
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-amber-50 border-2 border-dashed border-amber-300 text-amber-600 flex flex-col items-center justify-center shrink-0">
              <span className="text-xs font-semibold">รอเริ่มเกม</span>
            </div>
          )}

          <div className="flex-1 w-full min-w-0">
            <p className="text-xs text-slate-500 mb-2 text-center sm:text-left">
              หมายเลขที่ออกล่าสุด
            </p>
            {recentBalls.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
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
              <p className="text-sm text-slate-600 text-center sm:text-left">
                {status === 'LOBBY'
                  ? 'มีเพียงหัวหน้าห้องเท่านั้นที่สามารถเริ่มเกมและกดสุ่มเลขได้'
                  : 'ยังไม่มีเลขที่ออกก่อนหน้า'}
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-slate-200/80 space-y-4">
          {status === 'LOBBY' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label
                    htmlFor="host-win-pattern"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    เงื่อนไขชนะบิงโก
                  </label>
                  <select
                    id="host-win-pattern"
                    value={winPattern}
                    onChange={(e) =>
                      onUpdateSettings(e.target.value as WinPattern, undefined)
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800"
                  >
                    <option value="LINE_1">ชนะเมื่อครบ 1 แถว</option>
                    <option value="LINE_2">ชนะเมื่อครบ 2 แถว</option>
                    <option value="BLACKOUT">ชนะเมื่อเต็มกระดาน (25 ช่อง)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="host-target-winners"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    จำนวนผู้ชนะต่อรอบ
                  </label>
                  <div className="flex items-center gap-1.5">
                    <select
                      id="host-target-winners"
                      value={targetWinners <= 5 ? targetWinners : 'custom'}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === 'custom') {
                          onUpdateSettings(undefined, undefined, undefined, Math.max(6, targetWinners));
                        } else {
                          onUpdateSettings(undefined, undefined, undefined, Number(val));
                        }
                      }}
                      className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800"
                    >
                      <option value={1}>1 คน</option>
                      <option value={2}>2 คน</option>
                      <option value={3}>3 คน</option>
                      <option value={4}>4 คน</option>
                      <option value={5}>5 คน</option>
                      <option value="custom">ระบุเอง...</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      aria-label="กำหนดจำนวนผู้ชนะเอง"
                      value={targetWinners}
                      onChange={(e) => {
                        const n = Math.floor(Number(e.target.value));
                        if (Number.isFinite(n)) {
                          onUpdateSettings(
                            undefined,
                            undefined,
                            undefined,
                            Math.min(20, Math.max(1, n))
                          );
                        }
                      }}
                      className="w-16 min-h-[44px] px-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-center text-slate-800 tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="host-draw-speed"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    รูปแบบการสุ่มเลข
                  </label>
                  <select
                    id="host-draw-speed"
                    value={drawIntervalSec}
                    onChange={(e) =>
                      onUpdateSettings(undefined, Number(e.target.value))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800"
                  >
                    <option value={0}>หัวห้องกดสุ่ม</option>
                    <option value={5}>สุ่มทุก 5 วิ</option>
                    <option value={8}>สุ่มทุก 8 วิ</option>
                    <option value={12}>สุ่มทุก 12 วิ</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="host-assist-mode"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    การช่วยหาเลขของผู้เล่น
                  </label>
                  <select
                    id="host-assist-mode"
                    value={assistNumberFind ? 'on' : 'off'}
                    onChange={(e) =>
                      onUpdateSettings(
                        undefined,
                        undefined,
                        e.target.value === 'on'
                      )
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800"
                  >
                    <option value="off">ปิด</option>
                    <option value="on">เปิด</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={onStartGame}
                className="w-full min-h-[52px] px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-base font-bold flex items-center justify-center gap-2 transition-colors shadow-sm active:scale-[0.99] whitespace-nowrap"
              >
                <Play className="w-5 h-5" />
                <span>เริ่มเกมรอบที่ {round}</span>
              </button>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-100">
                <div className="flex items-center gap-3.5">
                  <div className="p-2 bg-white rounded-xl border border-slate-200 shrink-0">
                    <QRCodeSVG
                      value={shareUrl}
                      size={76}
                      level="M"
                      bgColor="#FFFFFF"
                      fgColor="#0F172A"
                    />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">
                      ให้ผู้เข้าร่วมสแกน QR Code หรือกรอกรหัส
                    </p>
                    <p className="font-mono text-xl font-bold tracking-widest text-emerald-700 mt-0.5">
                      {roomCode}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={onOpenBigScreen}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs sm:text-sm font-semibold text-emerald-800 flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Monitor className="w-4 h-4 text-emerald-600" />
                    <span>โหมดจอใหญ่</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenQr}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs sm:text-sm font-semibold text-slate-800 flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
                  >
                    <QrCode className="w-4 h-4 text-emerald-600" />
                    <span>ขยาย QR Code</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {(status === 'PLAYING' || status === 'PAUSED') &&
            calledNumbers.length < 75 && (
              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={onDrawNow}
                  className="flex-1 min-h-[54px] px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-base font-bold flex items-center justify-center gap-2.5 transition-colors shadow-sm active:scale-[0.98] whitespace-nowrap"
                >
                  <Dices className="w-5 h-5" />
                  <span>กดสุ่มเลขถัดไป</span>
                </button>

                {drawIntervalSec > 0 && (
                  <button
                    type="button"
                    onClick={onPauseGame}
                    className="min-h-[54px] px-5 py-3 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                  >
                    {status === 'PLAYING' ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>พักการสุ่มอัตโนมัติ</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 text-emerald-600" />
                        <span>สุ่มอัตโนมัติต่อ</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  role="switch"
                  aria-checked={assistNumberFind}
                  onClick={() =>
                    onUpdateSettings(undefined, undefined, !assistNumberFind)
                  }
                  className={`min-h-[54px] px-4 py-3 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                    assistNumberFind
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <span>ช่วยหาเลข:</span>
                  <span>{assistNumberFind ? 'เปิด' : 'ปิด (หาเอง)'}</span>
                </button>

                {winners.length > 0 && (
                  <button
                    type="button"
                    onClick={onFinishRound}
                    className="min-h-[54px] px-4 py-3 rounded-2xl border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Trophy className="w-4 h-4 text-amber-500" />
                    <span>
                      สรุปผลรอบนี้ ({winners.length}/{targetWinners})
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onNewRound}
                  className="min-h-[54px] px-4 py-3 rounded-2xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>เริ่มกระดานใหม่</span>
                </button>
              </div>
            )}

          {(status === 'PLAYING' || status === 'PAUSED') && (
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <div className="flex flex-wrap items-center gap-2">
                <span>จำนวนผู้ชนะรอบนี้:</span>
                {[1, 2, 3].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() =>
                      onUpdateSettings(undefined, undefined, undefined, c)
                    }
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg border font-semibold transition-colors ${
                      targetWinners === c
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    {c} คน
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={20}
                  aria-label="ปรับจำนวนผู้ชนะระหว่างเล่น"
                  value={targetWinners}
                  onChange={(e) => {
                    const n = Math.floor(Number(e.target.value));
                    if (Number.isFinite(n)) {
                      onUpdateSettings(
                        undefined,
                        undefined,
                        undefined,
                        Math.min(20, Math.max(1, n))
                      );
                    }
                  }}
                  className="w-14 min-h-[32px] px-1.5 rounded-lg border border-slate-200 bg-slate-50 text-center font-bold text-slate-800 tabular-nums"
                />
              </div>

              {winners.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-emerald-700">
                    บิงโกแล้ว:
                  </span>
                  {winners.map((w) => (
                    <span
                      key={w.playerId}
                      className="px-2 py-0.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-950 font-semibold"
                    >
                      {formatRankMedal(w.rank)} {w.playerName}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {(status === 'FINISHED' || calledNumbers.length >= 75) && (
            <div className="space-y-3">
              {status !== 'FINISHED' && calledNumbers.length >= 75 && (
                <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
                  <p className="text-xs sm:text-sm text-slate-600 text-center">
                    สุ่มครบทั้ง 75 หมายเลขแล้ว สามารถรอผู้เล่นกด BINGO! หรือสรุปผลได้ทันที
                  </p>
                  {winners.length > 0 && (
                    <button
                      type="button"
                      onClick={onFinishRound}
                      className="min-h-[40px] px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold whitespace-nowrap"
                    >
                      สรุปผลรอบนี้ ({winners.length} คน)
                    </button>
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={onNewRound}
                className="w-full min-h-[54px] px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-base font-extrabold flex items-center justify-center gap-2 transition-colors shadow-sm whitespace-nowrap"
              >
                <RotateCcw className="w-5 h-5" />
                <span>เริ่มกระดานใหม่ (เปิดรอบที่ {round + 1})</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {hostPlays && hostBoardSlot}

      <section className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            ตารางตรวจสอบตัวเลขทั้งหมด (1–75)
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            ออกแล้ว {calledNumbers.length} เลข
          </span>
        </div>

        <div className="space-y-2.5">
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
                <div className="grid grid-cols-5 sm:grid-cols-8 xl:grid-cols-15 gap-1.5 flex-1">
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
      </section>
    </div>
  );
};
