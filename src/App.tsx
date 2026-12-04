import { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import {
  Copy,
  Check,
  Volume2,
  VolumeX,
  LogOut,
  Grid3X3,
  MessageCircle,
  Users,
  Dices,
  QrCode,
  Monitor,
} from 'lucide-react';
import { useBingoSocket } from './hooks/useBingoSocket';
import { checkCompletedLines } from './types/bingo';
import { soundFx } from './utils/sound';
import { LandingView } from './components/LandingView';
import { HostDashboard } from './components/HostDashboard';
import { CallerBoard } from './components/CallerBoard';
import { BingoCard } from './components/BingoCard';
import { GroupChat } from './components/GroupChat';
import { PlayersList } from './components/PlayersList';
import { WinnerBanner } from './components/WinnerBanner';
import { RoomQrModal } from './components/RoomQrModal';
import { BigScreenView } from './components/BigScreenView';
import { WinnerPopupModal } from './components/WinnerPopupModal';
import { GameStartCountdownModal } from './components/GameStartCountdownModal';

type MobileTab = 'board' | 'chat' | 'players';

function getInitialUrlParams(): { roomCode: string; displayMode: boolean } {
  try {
    const params = new URLSearchParams(window.location.search);
    return {
      roomCode: (params.get('room') || '').trim().toUpperCase(),
      displayMode: params.get('mode') === 'display',
    };
  } catch {
    return { roomCode: '', displayMode: false };
  }
}

export default function App() {
  const {
    playerId,
    connected,
    room,
    toast,
    showToast,
    countdownInfo,
    clearCountdown,
    intermediatePopup,
    clearIntermediatePopup,
    autoMark,
    setAutoMark,
    createRoom,
    joinRoom,
    watchRoom,
    leaveRoom,
    shuffleBoard,
    toggleMark,
    markCell,
    startGame,
    pauseGame,
    drawNow,
    claimBingo,
    finishRound,
    newRound,
    updateSettings,
    sendChat,
    setOnNewChat,
  } = useBingoSocket();

  const [initialUrl] = useState(() => getInitialUrlParams());
  const [mobileTab, setMobileTab] = useState<MobileTab>('board');
  const [unreadChat, setUnreadChat] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(() => soundFx.isMuted());
  const [copied, setCopied] = useState<boolean>(false);
  const [copiedDisplay, setCopiedDisplay] = useState<boolean>(false);
  const [showQrModal, setShowQrModal] = useState<boolean>(false);
  const [bigScreenOpen, setBigScreenOpen] = useState<boolean>(false);
  const [dismissedWinnerKey, setDismissedWinnerKey] = useState<string | null>(
    null
  );
  const autoWatchedRef = useRef<boolean>(false);
  const pendingBigScreenMarksRef = useRef<{
    round: number;
    indices: Set<number>;
  }>({ round: 0, indices: new Set() });
  const autoClaimedRoundRef = useRef<number | null>(null);

  useEffect(() => {
    if (!room || !bigScreenOpen || room.myRole !== 'HOST' || !room.hostPlays) {
      pendingBigScreenMarksRef.current = {
        round: room?.round ?? 0,
        indices: new Set(),
      };
      return;
    }
    if (room.status !== 'PLAYING' && room.status !== 'PAUSED') {
      return;
    }
    if (room.winners.some((w) => w.playerId === playerId)) {
      return;
    }
    if (room.myBoard.length !== 25) {
      return;
    }

    if (pendingBigScreenMarksRef.current.round !== room.round) {
      pendingBigScreenMarksRef.current = {
        round: room.round,
        indices: new Set(),
      };
    }

    const calledSet = new Set(room.calledNumbers);
    const markedSet = new Set(room.myMarkedIndices);

    for (let idx = 0; idx < 25; idx++) {
      if (idx === 12) continue;
      const num = room.myBoard[idx];
      if (
        calledSet.has(num) &&
        !markedSet.has(idx) &&
        !pendingBigScreenMarksRef.current.indices.has(idx)
      ) {
        pendingBigScreenMarksRef.current.indices.add(idx);
        markCell(idx);
      }
    }

    const completedLines = checkCompletedLines(
      room.myBoard,
      room.myMarkedIndices,
      room.calledNumbers
    );
    const readyToClaim =
      (room.winPattern === 'LINE_1' && completedLines.length >= 1) ||
      (room.winPattern === 'LINE_2' && completedLines.length >= 2) ||
      (room.winPattern === 'BLACKOUT' &&
        room.myMarkedIndices.length === 25 &&
        room.myBoard.every((n, i) => i === 12 || calledSet.has(n)));

    if (readyToClaim && autoClaimedRoundRef.current !== room.round) {
      autoClaimedRoundRef.current = room.round;
      claimBingo();
    }
  }, [room, bigScreenOpen, playerId, markCell, claimBingo]);

  useEffect(() => {
    if (
      connected &&
      !room &&
      initialUrl.displayMode &&
      initialUrl.roomCode &&
      !autoWatchedRef.current
    ) {
      autoWatchedRef.current = true;
      watchRoom(initialUrl.roomCode);
    }
  }, [connected, room, initialUrl.displayMode, initialUrl.roomCode, watchRoom]);

  useEffect(() => {
    setOnNewChat((fromSelf) => {
      if (fromSelf) return;
      if (mobileTab !== 'chat') {
        setUnreadChat((c) => c + 1);
        soundFx.playChat();
      }
    });
  }, [mobileTab, setOnNewChat]);

  useEffect(() => {
    if (mobileTab === 'chat') {
      setUnreadChat(0);
    }
  }, [mobileTab]);

  const handleToggleMute = () => {
    const next = !muted;
    soundFx.setMuted(next);
    setMuted(next);
  };

  const shareUrl = room
    ? `${window.location.origin}/?room=${room.roomCode}`
    : '';
  const displayUrl = room
    ? `${window.location.origin}/?room=${room.roomCode}&mode=display`
    : '';

  const handleCopyInvite = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      showToast(`คัดลอกลิงก์ห้อง ${room.roomCode} แล้ว`, 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(`รหัสห้องของคุณคือ ${room.roomCode}`, 'info');
    }
  };

  const handleCopyDisplayLink = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(displayUrl);
      setCopiedDisplay(true);
      showToast('คัดลอกลิงก์สำหรับเปิดบนจอโปรเจคเตอร์แล้ว', 'success');
      window.setTimeout(() => setCopiedDisplay(false), 2000);
    } catch {
      showToast(`เปิดลิงก์ ?room=${room.roomCode}&mode=display บนจอใหญ่`, 'info');
    }
  };

  const handleOpenBigScreen = () => {
    setBigScreenOpen(true);
    if (room?.myRole === 'HOST' && room.hostPlays) {
      showToast(
        'เปิดโหมดจอใหญ่: กระดานหัวห้องจะกาเลขและประกาศ BINGO อัตโนมัติ',
        'info'
      );
    }
  };

  const handleLeave = () => {
    setBigScreenOpen(false);
    leaveRoom();
  };

  if (!room) {
    return (
      <>
        <LandingView
          initialRoomCode={initialUrl.roomCode}
          initialDisplayMode={initialUrl.displayMode}
          connected={connected}
          onCreateRoom={createRoom}
          onJoinRoom={joinRoom}
          onWatchRoom={watchRoom}
          onNotify={showToast}
        />
        {toast && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-xl bg-slate-900 text-white text-sm font-medium shadow-lg max-w-[90vw] text-center">
            {toast.message}
          </div>
        )}
      </>
    );
  }

  const isStandaloneDisplay = room.myRole === 'DISPLAY';
  const isHostView = room.myRole === 'HOST';
  const winnerKey =
    room.status === 'FINISHED' && room.winner
      ? `${room.round}:${room.winner.playerId}:done`
      : null;
  const showFinishedPopup = Boolean(
    room.status === 'FINISHED' &&
      room.winner &&
      winnerKey &&
      dismissedWinnerKey !== winnerKey
  );
  const showIntermediatePopup = Boolean(
    room.status !== 'FINISHED' && intermediatePopup
  );

  const winnerPopupNode = (
    <AnimatePresence>
      {showFinishedPopup && room.winner ? (
        <WinnerPopupModal
          key={winnerKey}
          winner={room.winner}
          winners={room.winners}
          round={room.round}
          winPattern={room.winPattern}
          currentPlayerId={playerId}
          isHost={isHostView}
          isRoundFinished={true}
          targetWinners={room.targetWinners}
          onNewRound={newRound}
          onClose={() => setDismissedWinnerKey(winnerKey)}
        />
      ) : showIntermediatePopup && intermediatePopup ? (
        <WinnerPopupModal
          key={intermediatePopup.key}
          winner={intermediatePopup.winner}
          winners={intermediatePopup.winners}
          focusPlayerId={intermediatePopup.focusPlayerId}
          round={intermediatePopup.round}
          winPattern={intermediatePopup.winPattern}
          currentPlayerId={playerId}
          isHost={isHostView}
          isRoundFinished={false}
          targetWinners={intermediatePopup.targetWinners}
          autoCloseSec={Math.max(
            1,
            Math.round(intermediatePopup.autoCloseMs / 1000)
          )}
          onNewRound={newRound}
          onClose={clearIntermediatePopup}
        />
      ) : null}
    </AnimatePresence>
  );

  const countdownModalNode = (
    <AnimatePresence>
      {countdownInfo && (
        <GameStartCountdownModal
          key={`countdown-${room.roomCode}-${countdownInfo.round}`}
          round={countdownInfo.round}
          onClose={clearCountdown}
        />
      )}
    </AnimatePresence>
  );

  if (isStandaloneDisplay || bigScreenOpen) {
    return (
      <>
        <BigScreenView
          roomCode={room.roomCode}
          shareUrl={shareUrl}
          status={room.status}
          round={room.round}
          winPattern={room.winPattern}
          targetWinners={room.targetWinners}
          hostPlays={room.hostPlays}
          drawIntervalSec={room.drawIntervalSec}
          currentNumber={room.currentNumber}
          calledNumbers={room.calledNumbers}
          players={room.players}
          winner={room.winner}
          winners={room.winners}
          messages={room.messages}
          connected={connected}
          isHost={isHostView}
          isStandaloneDisplay={isStandaloneDisplay}
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={() => {
            if (isStandaloneDisplay) {
              handleLeave();
            } else {
              setBigScreenOpen(false);
            }
          }}
          onStartGame={startGame}
          onPauseGame={pauseGame}
          onDrawNow={drawNow}
          onFinishRound={finishRound}
          onNewRound={newRound}
          onReplayWinnerPopup={() => setDismissedWinnerKey(null)}
        />
        {winnerPopupNode}
        {countdownModalNode}
        {toast && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-medium shadow-lg max-w-[90vw] text-center">
            {toast.message}
          </div>
        )}
      </>
    );
  }

  const participantCount = room.players.filter(
    (p) => p.role === 'PLAYER' || (p.role === 'HOST' && room.hostPlays)
  ).length;
  const latestUserMessage = [...room.messages]
    .reverse()
    .find((m) => m.type === 'user');

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFBF2] text-slate-900">
      <header className="sticky top-0 z-30 h-[52px] bg-white/95 backdrop-blur-md border-b border-amber-200/70">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-full flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <span className="font-display font-extrabold text-sm sm:text-base text-emerald-700 whitespace-nowrap truncate">
              ห้อง <span className="font-mono tracking-wider">{room.roomCode}</span>
              <span className="hidden md:inline font-sans font-medium text-xs text-slate-500">
                {' '}
                · {isHostView ? 'มุมมองหัวหน้าห้อง' : 'มุมมองผู้เข้าร่วม'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-medium text-emerald-800 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <QrCode className="w-3.5 h-3.5 text-emerald-600" />
              <span>QR Code</span>
            </button>
            <button
              type="button"
              onClick={handleOpenBigScreen}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-xs font-medium text-amber-900 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Monitor className="w-3.5 h-3.5 text-amber-600" />
              <span className="hidden sm:inline">จอใหญ่</span>
            </button>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#059669]" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-600" />
              )}
              <span className="hidden md:inline">
                {copied ? 'คัดลอกแล้ว' : 'แชร์ลิงก์'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'เปิดเสียง' : 'ปิดเสียง'}
              className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-700 transition-colors"
            >
              {muted ? (
                <VolumeX className="w-5 h-5 text-slate-400" />
              ) : (
                <Volume2 className="w-5 h-5 text-[#059669]" />
              )}
            </button>

            <button
              type="button"
              onClick={handleLeave}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>ออก</span>
            </button>
          </div>
        </div>
      </header>

      {!connected && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-medium text-amber-900">
          การเชื่อมต่อขาดหาย กำลังเชื่อมต่อกลับเข้าห้องอัตโนมัติ...
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-20 lg:pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div
            className={`lg:col-span-7 space-y-4 ${
              mobileTab === 'board' ? 'block' : 'hidden lg:block'
            }`}
          >
            {room.winner && (
              <WinnerBanner
                winner={room.winner}
                winners={room.winners}
                status={room.status}
                targetWinners={room.targetWinners}
                currentPlayerId={playerId}
                isHost={isHostView}
                onFinishRound={finishRound}
                onNewRound={newRound}
                onReplayPopup={() => setDismissedWinnerKey(null)}
              />
            )}

            {isHostView ? (
              <HostDashboard
                roomCode={room.roomCode}
                shareUrl={shareUrl}
                status={room.status}
                round={room.round}
                currentNumber={room.currentNumber}
                calledNumbers={room.calledNumbers}
                drawIntervalSec={room.drawIntervalSec}
                winPattern={room.winPattern}
                targetWinners={room.targetWinners}
                assistNumberFind={room.assistNumberFind}
                hostPlays={room.hostPlays}
                players={room.players}
                winners={room.winners}
                hostBoardSlot={
                  room.hostPlays && room.myBoard.length === 25 ? (
                    <BingoCard
                      title="กระดานบิงโกของคุณ (หัวหน้าห้อง)"
                      board={room.myBoard}
                      markedIndices={room.myMarkedIndices}
                      calledNumbers={room.calledNumbers}
                      currentNumber={room.currentNumber}
                      status={room.status}
                      winPattern={room.winPattern}
                      targetWinners={room.targetWinners}
                      winnersCount={room.winners.length}
                      myWinInfo={
                        room.winners.find((w) => w.playerId === playerId) ||
                        null
                      }
                      assistNumberFind={room.assistNumberFind}
                      shufflesUsed={room.myShufflesUsed}
                      maxShuffles={room.maxShuffles}
                      autoMark={autoMark}
                      onToggleAutoMark={setAutoMark}
                      onToggleCell={toggleMark}
                      onShuffleBoard={shuffleBoard}
                      onClaimBingo={claimBingo}
                    />
                  ) : null
                }
                onStartGame={startGame}
                onPauseGame={pauseGame}
                onDrawNow={drawNow}
                onFinishRound={finishRound}
                onNewRound={newRound}
                onUpdateSettings={updateSettings}
                onOpenQr={() => setShowQrModal(true)}
                onOpenBigScreen={handleOpenBigScreen}
              />
            ) : (
              <>
                <CallerBoard
                  status={room.status}
                  round={room.round}
                  currentNumber={room.currentNumber}
                  calledNumbers={room.calledNumbers}
                  drawIntervalSec={room.drawIntervalSec}
                />

                <BingoCard
                  board={room.myBoard}
                  markedIndices={room.myMarkedIndices}
                  calledNumbers={room.calledNumbers}
                  currentNumber={room.currentNumber}
                  status={room.status}
                  winPattern={room.winPattern}
                  targetWinners={room.targetWinners}
                  winnersCount={room.winners.length}
                  myWinInfo={
                    room.winners.find((w) => w.playerId === playerId) || null
                  }
                  assistNumberFind={room.assistNumberFind}
                  shufflesUsed={room.myShufflesUsed}
                  maxShuffles={room.maxShuffles}
                  autoMark={autoMark}
                  onToggleAutoMark={setAutoMark}
                  onToggleCell={toggleMark}
                  onShuffleBoard={shuffleBoard}
                  onClaimBingo={claimBingo}
                />
              </>
            )}

            {latestUserMessage && (
              <button
                type="button"
                onClick={() => setMobileTab('chat')}
                className="lg:hidden w-full bg-white rounded-2xl border border-slate-200 px-4 py-3 flex items-center justify-between gap-3 text-left"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <MessageCircle className="w-4 h-4 text-[#059669] shrink-0" />
                  <p className="text-xs text-slate-700 truncate">
                    <span className="font-semibold text-slate-900">
                      {latestUserMessage.playerId === playerId
                        ? 'คุณ'
                        : latestUserMessage.playerName}
                      :
                    </span>{' '}
                    {latestUserMessage.text}
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-[#059669] whitespace-nowrap shrink-0">
                  เปิดแชท
                </span>
              </button>
            )}
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className={mobileTab === 'chat' ? 'block' : 'hidden lg:block'}>
              <GroupChat
                messages={room.messages}
                currentPlayerId={playerId}
                onSendMessage={sendChat}
              />
            </div>

            <div
              className={mobileTab === 'players' ? 'block' : 'hidden lg:block'}
            >
              <PlayersList
                players={room.players}
                currentPlayerId={playerId}
                status={room.status}
                winners={room.winners}
                hostPlays={room.hostPlays}
              />
            </div>
          </div>
        </div>
      </main>

      <nav
        aria-label="เมนูหลักบนมือถือ"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-3 h-14 pb-safe"
      >
        <button
          type="button"
          onClick={() => setMobileTab('board')}
          className={`flex flex-col items-center justify-center gap-0.5 transition-colors ${
            mobileTab === 'board'
              ? 'text-[#059669] font-semibold'
              : 'text-slate-500'
          }`}
        >
          {isHostView ? (
            <Dices className="w-5 h-5" />
          ) : (
            <Grid3X3 className="w-5 h-5" />
          )}
          <span className="text-[11px] leading-none">
            {isHostView
              ? room.hostPlays
                ? 'คุมเกม/กระดาน'
                : 'คุมเกมสุ่มเลข'
              : 'กระดานเกม'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileTab('chat')}
          className={`relative flex flex-col items-center justify-center gap-0.5 transition-colors ${
            mobileTab === 'chat'
              ? 'text-[#059669] font-semibold'
              : 'text-slate-500'
          }`}
        >
          <div className="relative">
            <MessageCircle className="w-5 h-5" />
            {unreadChat > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadChat > 9 ? '9+' : unreadChat}
              </span>
            )}
          </div>
          <span className="text-[11px] leading-none">แชทกลุ่ม</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileTab('players')}
          className={`flex flex-col items-center justify-center gap-0.5 transition-colors ${
            mobileTab === 'players'
              ? 'text-[#059669] font-semibold'
              : 'text-slate-500'
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[11px] leading-none tabular-nums">
            ผู้เล่น ({participantCount})
          </span>
        </button>
      </nav>

      {showQrModal && (
        <RoomQrModal
          roomCode={room.roomCode}
          shareUrl={shareUrl}
          displayUrl={displayUrl}
          copied={copied}
          copiedDisplay={copiedDisplay}
          onCopyLink={handleCopyInvite}
          onCopyDisplayLink={handleCopyDisplayLink}
          onOpenBigScreen={() => {
            setShowQrModal(false);
            handleOpenBigScreen();
          }}
          onClose={() => setShowQrModal(false)}
        />
      )}

      {winnerPopupNode}
      {countdownModalNode}

      {toast && (
        <div className="fixed bottom-16 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-medium shadow-lg max-w-[90vw] text-center">
          {toast.message}
        </div>
      )}
    </div>
  );
}
