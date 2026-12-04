import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Dices,
  LogOut,
  Maximize2,
  Minimize2,
  MessageCircle,
  Moon,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Sparkles,
  Sun,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  BINGO_COLUMN_THEMES,
  BINGO_LETTERS,
  ChatMessage,
  GameStatus,
  PlayerPublic,
  WinPattern,
  WinnerInfo,
  formatRankMedal,
  formatRankTitle,
  getBallTheme,
} from '../types/bingo';

interface BigScreenViewProps {
  roomCode: string;
  shareUrl: string;
  status: GameStatus;
  round: number;
  winPattern: WinPattern;
  targetWinners: number;
  hostPlays?: boolean;
  drawIntervalSec: number;
  currentNumber: number | null;
  calledNumbers: number[];
  players: PlayerPublic[];
  winner: WinnerInfo | null;
  winners?: WinnerInfo[];
  messages: ChatMessage[];
  connected: boolean;
  isHost: boolean;
  isStandaloneDisplay: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onStartGame: () => void;
  onPauseGame: () => void;
  onDrawNow: () => void;
  onFinishRound?: () => void;
  onNewRound: () => void;
  onReplayWinnerPopup?: () => void;
}

const NUMBER_ROWS = [
  Array.from({ length: 15 }, (_, i) => i + 1),
  Array.from({ length: 15 }, (_, i) => i + 16),
  Array.from({ length: 15 }, (_, i) => i + 31),
  Array.from({ length: 15 }, (_, i) => i + 46),
  Array.from({ length: 15 }, (_, i) => i + 61),
];

export const BigScreenView: React.FC<BigScreenViewProps> = ({
  roomCode,
  shareUrl,
  status,
  round,
  winPattern,
  targetWinners,
  hostPlays = false,
  drawIntervalSec,
  currentNumber,
  calledNumbers,
  players,
  winner,
  winners,
  messages,
  connected,
  isHost,
  isStandaloneDisplay,
  muted,
  onToggleMute,
  onExit,
  onStartGame,
  onPauseGame,
  onDrawNow,
  onFinishRound,
  onNewRound,
  onReplayWinnerPopup,
}) => {
  const [darkStage, setDarkStage] = useState<boolean>(true);
  const [showQr, setShowQr] = useState<boolean>(true);
  const [showChatStrip, setShowChatStrip] = useState<boolean>(true);
  const [activeWinnerIdx, setActiveWinnerIdx] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    Boolean(document.fullscreenElement)
  );

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement && !isStandaloneDisplay) {
        onExit();
        return;
      }
      if (
        isHost &&
        e.code === 'Space' &&
        (status === 'PLAYING' || status === 'PAUSED') &&
        calledNumbers.length < 75
      ) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
        e.preventDefault();
        onDrawNow();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isHost, isStandaloneDisplay, status, calledNumbers.length, onDrawNow, onExit]);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if fullscreen is restricted by embed/browser
    }
  };

  const handleExitBigScreen = async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // ignore
      }
    }
    onExit();
  };

  const calledSet = new Set(calledNumbers);
  const recentBalls = [...calledNumbers].reverse().slice(1, 6);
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

  const recentUserChats = messages.filter((m) => m.type === 'user').slice(-3);

  const patternLabel =
    winPattern === 'LINE_1'
      ? 'ชนะ 1 แถว'
      : winPattern === 'LINE_2'
      ? 'ชนะ 2 แถว'
      : 'ชนะเต็มกระดาน';

  const statusLabel =
    status === 'LOBBY'
      ? 'รอเริ่มเกม'
      : status === 'PLAYING'
      ? drawIntervalSec > 0
        ? `สุ่มทุก ${drawIntervalSec} วินาที`
        : 'หัวหน้าห้องกดสุ่มทีละเลข'
      : status === 'PAUSED'
      ? 'พักการสุ่มชั่วคราว'
      : 'จบรอบแล้ว';

  const surfaceBg = darkStage
    ? 'bg-[#071D17] text-slate-100'
    : 'bg-[#FFFBF2] text-slate-900';
  const panelBg = darkStage
    ? 'bg-[#0E2B22] border-emerald-700/45'
    : 'bg-white border-amber-200/80 shadow-sm';
  const headerBg = darkStage
    ? 'bg-[#0B231C]/95 border-emerald-700/45'
    : 'bg-white/95 border-amber-200/80';
  const mutedText = darkStage ? 'text-emerald-200/80' : 'text-slate-500';
  const controlBtn = darkStage
    ? 'border-emerald-700/70 bg-[#14392E] hover:bg-[#1B4A3C] text-emerald-50'
    : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700';

  const list =
    winners && winners.length > 0 ? winners : winner ? [winner] : [];
  const currentWinner = list[activeWinnerIdx] || list[0] || winner;

  const winningCells = new Set<number>();
  if (currentWinner) {
    currentWinner.winningLines.forEach((line) =>
      line.forEach((idx) => winningCells.add(idx))
    );
  }
  const winnerMarkedSet = new Set(currentWinner?.markedIndices ?? []);

  return (
    <div className={`min-h-screen flex flex-col ${surfaceBg} transition-colors`}>
      <header className={`border-b ${headerBg} px-4 sm:px-6 lg:px-8 py-3`}>
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 min-w-0">
            <span
              className={`font-display text-lg sm:text-2xl font-extrabold tracking-tight whitespace-nowrap ${
                darkStage ? 'text-white' : 'text-emerald-700'
              }`}
            >
              ห้อง <span className="font-mono tracking-widest">{roomCode}</span>
            </span>
            <span className={`text-xs sm:text-sm tabular-nums ${mutedText}`}>
              รอบที่ {round}
              <span aria-hidden="true"> · </span>
              {patternLabel}
              <span aria-hidden="true"> · </span>
              ผู้เล่น {onlineParticipants}/{participantPlayers.length} คน
              <span aria-hidden="true"> · </span>
              สุ่มแล้ว {calledNumbers.length}/75
              {targetWinners > 1 && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-bold text-amber-400">
                    หาผู้ชนะ {list.length}/{targetWinners} คน
                  </span>
                </>
              )}
            </span>
            {!connected && (
              <span className="text-xs font-semibold text-amber-400">
                กำลังเชื่อมต่อกลับอัตโนมัติ...
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={() => setShowQr((v) => !v)}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${controlBtn}`}
            >
              <QrCode className="w-4 h-4" />
              <span>{showQr ? 'ซ่อน QR' : 'แสดง QR'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowChatStrip((v) => !v)}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${controlBtn}`}
            >
              <MessageCircle className="w-4 h-4" />
              <span>{showChatStrip ? 'ซ่อนแชท' : 'แสดงแชท'}</span>
            </button>

            <button
              type="button"
              onClick={() => setDarkStage((v) => !v)}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${controlBtn}`}
            >
              {darkStage ? (
                <>
                  <Sun className="w-4 h-4 text-amber-300" />
                  <span>จอสว่าง</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-emerald-700" />
                  <span>จอมืด</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'เปิดเสียง' : 'ปิดเสียง'}
              className={`min-h-[40px] min-w-[40px] px-2.5 rounded-xl border flex items-center justify-center transition-colors shrink-0 ${controlBtn}`}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 opacity-60" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${controlBtn}`}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-4 h-4" />
                  <span className="hidden sm:inline">ย่อจอ</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-4 h-4" />
                  <span className="hidden sm:inline">เต็มจอ</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExitBigScreen}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${controlBtn}`}
            >
              <LogOut className="w-4 h-4" />
              <span>{isStandaloneDisplay ? 'ออก' : 'กลับหน้าหลัก'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1600px] w-full mx-auto p-4 sm:p-6 lg:p-8 flex flex-col justify-center gap-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
          <section className="lg:col-span-5 flex flex-col gap-5">
            {status === 'FINISHED' && currentWinner ? (
              <div
                className={`rounded-3xl border p-6 sm:p-7 flex-1 flex flex-col justify-between ${
                  darkStage
                    ? 'bg-[#12291F] border-amber-400/50 text-white'
                    : 'bg-gradient-to-br from-emerald-600 to-teal-700 border-emerald-500 text-white'
                }`}
              >
                <div>
                  {list.length > 1 && (
                    <div className="mb-4 pb-3 border-b border-white/20">
                      <p className="text-xs font-semibold text-amber-300 mb-2">
                        ผู้ชนะ BINGO ในรอบนี้ ({list.length} คน เรียงตามลำดับ):
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        {list.map((w, idx) => {
                          const rankNum = w.rank ?? idx + 1;
                          const medal = formatRankMedal(rankNum);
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
                              onClick={() => setActiveWinnerIdx(idx)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${
                                activeWinnerIdx === idx
                                  ? 'bg-amber-300 border-amber-200 text-slate-950 shadow-md scale-105'
                                  : 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
                              }`}
                            >
                              <span>{medal}</span>
                              <span className="truncate max-w-[120px]">{w.playerName}</span>
                              <span
                                className={`text-[10px] px-1.5 py-0.5 rounded ${
                                  activeWinnerIdx === idx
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

                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
                      <Trophy className="w-8 h-8" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-300 text-slate-950 text-xs font-extrabold tabular-nums">
                          {formatRankMedal(currentWinner.rank)} {formatRankTitle(currentWinner.rank)}
                        </span>
                        {currentWinner.reactionTimeMs !== undefined && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/30 text-amber-200 text-xs font-semibold tabular-nums">
                            <Zap className="w-3 h-3 text-amber-300" />
                            ความเร็ว {(currentWinner.reactionTimeMs / 1000).toFixed(2)} วิ
                          </span>
                        )}
                        {currentWinner.rank && currentWinner.rank > 1 && currentWinner.timeDeltaMs !== undefined && currentWinner.timeDeltaMs > 0 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 text-emerald-100 text-xs font-medium tabular-nums">
                            <Timer className="w-3 h-3 text-emerald-300" />
                            ช้ากว่าอันดับ 1 +{(currentWinner.timeDeltaMs / 1000).toFixed(2)} วิ
                          </span>
                        )}
                      </div>
                      <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight truncate mt-1">
                        {currentWinner.playerName} ชนะ BINGO!
                      </h1>
                      <p className="text-xs sm:text-sm text-emerald-100/85 mt-1 tabular-nums">
                        รอบที่ {round} · สุ่มทั้งหมด {currentWinner.calledCount} หมายเลข
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-col sm:flex-row items-center gap-5">
                    <div className="w-52 shrink-0">
                      <div className="grid grid-cols-5 gap-1.5">
                        {currentWinner.board.map((num, idx) => {
                          const isWin = winningCells.has(idx);
                          const isMarked = winnerMarkedSet.has(idx) || idx === 12;
                          return (
                            <div
                              key={idx}
                              className={`aspect-square rounded-lg text-sm font-display tabular-nums font-bold flex items-center justify-center ${
                                isWin
                                  ? 'bg-amber-400 text-slate-950'
                                  : isMarked
                                  ? 'bg-white/25 text-white'
                                  : 'bg-white/10 text-emerald-100/60'
                              }`}
                            >
                              {idx === 12 ? '★' : num}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed text-center sm:text-left">
                      ช่องสีเหลืองทองคือแถวที่ทำบิงโกสำเร็จบนกระดานของ {currentWinner.playerName}
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex flex-col gap-2.5">
                  {isHost ? (
                    <button
                      type="button"
                      onClick={onNewRound}
                      className="w-full min-h-[54px] px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-base font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-5 h-5" />
                      <span>เริ่มกระดานใหม่ (เปิดรอบที่ {round + 1})</span>
                    </button>
                  ) : (
                    <p className="text-sm text-emerald-100/80 text-center">
                      รอหัวหน้าห้องกดเริ่มกระดานใหม่
                    </p>
                  )}
                  {onReplayWinnerPopup && (
                    <button
                      type="button"
                      onClick={onReplayWinnerPopup}
                      className="w-full min-h-[44px] px-4 py-2 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>แสดงป๊อปอัปประกาศผู้ชนะอีกครั้ง</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div
                className={`rounded-3xl border p-6 sm:p-8 flex-1 flex flex-col items-center justify-between text-center ${panelBg}`}
              >
                <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={mutedText}>{statusLabel}</span>
                    {isHost && hostPlays && !isStandaloneDisplay && (
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${
                          darkStage
                            ? 'bg-emerald-800/70 text-emerald-200 border border-emerald-600/50'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        กระดานหัวห้อง: อัตโนมัติ
                      </span>
                    )}
                  </div>
                  {oneAwayCount > 0 && (
                    <span className="font-bold text-amber-400 tabular-nums">
                      ใกล้บิงโกแล้ว {oneAwayCount} คน!
                    </span>
                  )}
                </div>

                {list.length > 0 && (
                  <div className="w-full mt-3 rounded-2xl bg-amber-400/15 border border-amber-300/40 px-3.5 py-2.5 text-left">
                    <p className="text-xs font-bold text-amber-300 tabular-nums">
                      🏆 ได้ผู้ชนะแล้ว {list.length}/{targetWinners} คน — กำลังลุ้นอันดับ {list.length + 1}!
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {list.map((w, idx) => (
                        <span
                          key={w.playerId}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-black/25 text-white text-xs font-semibold"
                        >
                          <span>{formatRankMedal(w.rank ?? idx + 1)}</span>
                          <span>{w.playerName}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="my-6 flex flex-col items-center">
                {currentNumber !== null ? (
                    <div
                      key={currentNumber}
                      className={`animate-ball-pop w-44 h-44 sm:w-52 sm:h-52 xl:w-60 xl:h-60 rounded-full flex items-center justify-center shadow-xl border-8 ${getBallTheme(currentNumber).ball}`}
                    >
                      <span className="font-display tabular-nums text-7xl sm:text-8xl font-extrabold leading-none">
                        {currentNumber}
                      </span>
                    </div>
                  ) : (
                    <div
                      className={`w-44 h-44 sm:w-52 sm:h-52 xl:w-60 xl:h-60 rounded-full border-4 border-dashed flex flex-col items-center justify-center px-6 ${
                        darkStage
                          ? 'bg-[#09211A] border-emerald-600/50 text-emerald-200/80'
                          : 'bg-amber-50 border-amber-300 text-amber-700'
                      }`}
                    >
                      <span className="text-base sm:text-lg font-bold">
                        รอเริ่มเกม
                      </span>
                      <span className="text-xs mt-1 opacity-80">
                        สแกน QR เพื่อเข้าห้องได้ทันที
                      </span>
                    </div>
                  )}
                </div>

                <div className="w-full">
                  <p className={`text-xs sm:text-sm mb-3 ${mutedText}`}>
                    หมายเลขที่ออกก่อนหน้า
                  </p>
                  {recentBalls.length > 0 ? (
                    <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                      {recentBalls.map((num) => (
                        <div
                          key={num}
                          className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 flex items-center justify-center shrink-0 shadow-md ${getBallTheme(num).miniBall}`}
                        >
                          <span className="font-display tabular-nums text-xl sm:text-2xl font-bold leading-none">
                            {num}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className={`text-sm ${mutedText}`}>
                      ยังไม่มีหมายเลขที่ออกก่อนหน้า
                    </p>
                  )}
                </div>

                {isHost ? (
                  <div className="w-full mt-6 pt-5 border-t border-emerald-700/25 flex flex-wrap items-center gap-3">
                    {status === 'LOBBY' ? (
                      <button
                        type="button"
                        onClick={onStartGame}
                        className="w-full min-h-[52px] px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-base font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                      >
                        <Play className="w-5 h-5" />
                        <span>เริ่มเกมรอบที่ {round}</span>
                      </button>
                    ) : status === 'FINISHED' || calledNumbers.length >= 75 ? (
                      <button
                        type="button"
                        onClick={onNewRound}
                        className="w-full min-h-[52px] px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-base font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                      >
                        <RotateCcw className="w-5 h-5" />
                        <span>เริ่มกระดานใหม่ (เปิดรอบที่ {round + 1})</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={onDrawNow}
                          className="flex-1 min-h-[52px] px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-base font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                        >
                          <Dices className="w-5 h-5" />
                          <span>กดสุ่มเลขถัดไป (Space)</span>
                        </button>
                        {drawIntervalSec > 0 && (
                          <button
                            type="button"
                            onClick={onPauseGame}
                            className={`min-h-[52px] px-4 py-3 rounded-2xl border text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${controlBtn}`}
                          >
                            {status === 'PLAYING' ? (
                              <>
                                <Pause className="w-4 h-4" />
                                <span>พัก</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-4 h-4" />
                                <span>ต่อ</span>
                              </>
                            )}
                          </button>
                        )}
                        {isHost && list.length > 0 && onFinishRound && (
                          <button
                            type="button"
                            onClick={onFinishRound}
                            className="min-h-[52px] px-4 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                          >
                            <Trophy className="w-4 h-4" />
                            <span>สรุปผล ({list.length})</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={onNewRound}
                          className={`min-h-[52px] px-4 py-3 rounded-2xl border text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${controlBtn}`}
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>เริ่มใหม่</span>
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  (status === 'FINISHED' || calledNumbers.length >= 75) && (
                    <p className={`mt-5 text-sm font-medium ${mutedText}`}>
                      สุ่มครบทั้ง 75 เลขแล้ว — รอหัวหน้าห้องกดเริ่มกระดานใหม่
                    </p>
                  )
                )}
              </div>
            )}

            {showQr && (
              <div
                className={`rounded-3xl border p-4 sm:p-5 flex items-center gap-5 ${panelBg}`}
              >
                <div className="p-2.5 bg-white rounded-2xl border border-slate-200 shrink-0">
                  <QRCodeSVG
                    value={shareUrl}
                    size={112}
                    level="M"
                    bgColor="#FFFFFF"
                    fgColor="#0F172A"
                  />
                </div>
                <div className="min-w-0">
                  <p className={`text-xs sm:text-sm ${mutedText}`}>
                    สแกน QR Code บนมือถือเพื่อเข้าเล่นทันที
                  </p>
                  <p
                    className={`font-mono text-3xl sm:text-4xl font-extrabold tracking-[0.18em] mt-1 ${
                      darkStage ? 'text-amber-300' : 'text-emerald-700'
                    }`}
                  >
                    {roomCode}
                  </p>
                </div>
              </div>
            )}
          </section>

          <section className="lg:col-span-7 flex flex-col gap-5">
            <div className={`rounded-3xl border p-5 sm:p-7 flex-1 flex flex-col justify-between ${panelBg}`}>
              <div className="flex items-center justify-between gap-3 mb-5">
                <h2 className="text-base sm:text-xl font-bold">
                  ตารางตัวเลขที่ออกทั้งหมด (1–75)
                </h2>
                <span className={`text-sm font-semibold tabular-nums ${mutedText}`}>
                  ออกแล้ว {calledNumbers.length} / 75
                </span>
              </div>

              <div className="space-y-2.5 sm:space-y-3 flex-1 flex flex-col justify-center">
                {NUMBER_ROWS.map((rowNums, rIdx) => {
                  const letter = BINGO_LETTERS[rIdx];
                  const rowTheme = BINGO_COLUMN_THEMES[rIdx];
                  return (
                    <div key={rIdx} className="flex items-center gap-2 sm:gap-2.5">
                      <div
                        className={`w-9 h-9 sm:w-11 sm:h-11 xl:w-12 xl:h-12 rounded-xl font-display font-extrabold text-base sm:text-lg xl:text-xl flex items-center justify-center shrink-0 shadow-md select-none ${rowTheme.header}`}
                      >
                        {letter}
                      </div>
                      <div className="grid grid-cols-5 sm:grid-cols-15 gap-1.5 sm:gap-2 flex-1">
                        {rowNums.map((num) => {
                          const isCalled = calledSet.has(num);
                          const isLatest = num === currentNumber;
                          return (
                            <div
                              key={num}
                              className={`aspect-square sm:aspect-[1/1.08] rounded-xl font-display tabular-nums text-base sm:text-lg xl:text-xl font-bold flex items-center justify-center border transition-transform ${
                                isLatest
                                  ? 'bg-white border-amber-400 text-slate-950 ring-4 ring-amber-400 scale-105 shadow-lg'
                                  : isCalled
                                  ? rowTheme.tileCalled
                                  : darkStage
                                  ? 'bg-[#09211A] border-emerald-900/60 text-emerald-100/35'
                                  : 'bg-slate-50 border-slate-200 text-slate-400'
                              }`}
                            >
                              {num}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {showChatStrip && (
              <div className={`rounded-3xl border px-5 py-4 ${panelBg}`}>
                <div className="flex items-center justify-between gap-3 mb-2">
                  <span className={`text-xs font-semibold ${mutedText}`}>
                    ข้อความล่าสุดจากผู้เล่นในห้อง
                  </span>
                  <span className={`text-xs tabular-nums ${mutedText}`}>
                    แสดง 3 ข้อความล่าสุด
                  </span>
                </div>
                {recentUserChats.length > 0 ? (
                  <div className="space-y-1.5">
                    {recentUserChats.map((msg) => (
                      <p
                        key={msg.id}
                        className="text-sm sm:text-base truncate"
                      >
                        <span
                          className={`font-bold ${
                            darkStage ? 'text-amber-300' : 'text-emerald-700'
                          }`}
                        >
                          {msg.playerName}:
                        </span>{' '}
                        <span>{msg.text}</span>
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className={`text-sm ${mutedText}`}>
                    ยังไม่มีข้อความแชทจากผู้เล่นในรอบนี้
                  </p>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
