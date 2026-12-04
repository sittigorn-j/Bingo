import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ClientEvent,
  RoomSnapshot,
  ServerEvent,
  WinPattern,
  WinnerInfo,
} from '../types/bingo';
import { soundFx } from '../utils/sound';

function getOrCreatePlayerId(): string {
  try {
    const existing = localStorage.getItem('bingo_player_id');
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `p_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    localStorage.setItem('bingo_player_id', generated);
    return generated;
  } catch {
    return `p_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }
}

export function getSavedPlayerName(): string {
  try {
    return localStorage.getItem('bingo_player_name') || '';
  } catch {
    return '';
  }
}

export function savePlayerName(name: string): void {
  try {
    localStorage.setItem('bingo_player_name', name);
  } catch {
    // ignore
  }
}

export interface ToastNotice {
  id: string;
  message: string;
  variant: 'error' | 'info' | 'success';
}

export interface IntermediateWinnerPopup {
  key: string;
  winner: WinnerInfo;
  winners: WinnerInfo[];
  focusPlayerId: string;
  round: number;
  targetWinners: number;
  winPattern: WinPattern;
  autoCloseMs: number;
}

export function useBingoSocket() {
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [connected, setConnected] = useState<boolean>(false);
  const [connecting, setConnecting] = useState<boolean>(true);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [countdownInfo, setCountdownInfo] = useState<{
    round: number;
    count: number;
  } | null>(null);
  const [intermediatePopup, setIntermediatePopup] =
    useState<IntermediateWinnerPopup | null>(null);
  const [autoMark, setAutoMarkState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bingo_auto_mark') === '1';
    } catch {
      return false;
    }
  });

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const retryCountRef = useRef<number>(0);
  const activeSessionRef = useRef<
    | { mode: 'play'; roomCode: string; playerName: string }
    | { mode: 'display'; roomCode: string }
    | null
  >(null);
  const autoMarkRef = useRef<boolean>(autoMark);
  const roomRef = useRef<RoomSnapshot | null>(room);
  const onNewChatRef = useRef<((fromSelf: boolean) => void) | null>(null);

  useEffect(() => {
    autoMarkRef.current = autoMark;
  }, [autoMark]);

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  const setAutoMark = useCallback((val: boolean) => {
    setAutoMarkState(val);
    try {
      localStorage.setItem('bingo_auto_mark', val ? '1' : '0');
    } catch {
      // ignore
    }
  }, []);

  const clearCountdown = useCallback(() => {
    setCountdownInfo(null);
  }, []);

  const clearIntermediatePopup = useCallback(() => {
    setIntermediatePopup(null);
  }, []);

  useEffect(() => {
    if (!intermediatePopup) return;
    const timer = window.setTimeout(() => {
      setIntermediatePopup((prev) =>
        prev?.key === intermediatePopup.key ? null : prev
      );
    }, intermediatePopup.autoCloseMs);
    return () => window.clearTimeout(timer);
  }, [intermediatePopup]);

  const showToast = useCallback(
    (message: string, variant: ToastNotice['variant'] = 'info') => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      const id = `${Date.now()}_${Math.random()}`;
      setToast({ id, message, variant });
      toastTimerRef.current = window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3200);
    },
    []
  );

  const send = useCallback((event: ClientEvent) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(event));
      return true;
    }
    return false;
  }, []);

  const connect = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return;

    setConnecting(true);
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      retryCountRef.current = 0;
      setConnected(true);
      setConnecting(false);

      if (activeSessionRef.current) {
        if (activeSessionRef.current.mode === 'display') {
          ws.send(
            JSON.stringify({
              type: 'room:watch',
              payload: {
                roomCode: activeSessionRef.current.roomCode,
              },
            } satisfies ClientEvent)
          );
        } else {
          ws.send(
            JSON.stringify({
              type: 'room:join',
              payload: {
                roomCode: activeSessionRef.current.roomCode,
                playerId,
                playerName: activeSessionRef.current.playerName,
              },
            } satisfies ClientEvent)
          );
        }
      }

      if (pingTimerRef.current) window.clearInterval(pingTimerRef.current);
      pingTimerRef.current = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping', payload: {} }));
        }
      }, 20000);
    };

    ws.onmessage = (msgEvent) => {
      let data: ServerEvent;
      try {
        data = JSON.parse(String(msgEvent.data)) as ServerEvent;
      } catch {
        return;
      }

      switch (data.type) {
        case 'pong':
          break;

        case 'room:state': {
          const nextRoom = data.payload.room;
          if (nextRoom.myRole === 'DISPLAY') {
            activeSessionRef.current = {
              mode: 'display',
              roomCode: nextRoom.roomCode,
            };
          } else {
            const selfPlayer = nextRoom.players.find((p) => p.id === playerId);
            activeSessionRef.current = {
              mode: 'play',
              roomCode: nextRoom.roomCode,
              playerName:
                selfPlayer?.name ||
                (activeSessionRef.current?.mode === 'play'
                  ? activeSessionRef.current.playerName
                  : ''),
            };
          }
          setRoom(nextRoom);
          if (nextRoom.status !== 'PLAYING') {
            setCountdownInfo(null);
          }
          if (nextRoom.status === 'LOBBY' || nextRoom.status === 'FINISHED') {
            setIntermediatePopup(null);
          }
          try {
            const url = new URL(window.location.href);
            url.searchParams.set('room', nextRoom.roomCode);
            if (nextRoom.myRole === 'DISPLAY') {
              url.searchParams.set('mode', 'display');
            } else {
              url.searchParams.delete('mode');
            }
            window.history.replaceState({}, '', url.toString());
          } catch {
            // ignore
          }
          break;
        }

        case 'room:players': {
          setRoom((prev) =>
            prev ? { ...prev, players: data.payload.players } : prev
          );
          break;
        }

        case 'board:updated': {
          setRoom((prev) =>
            prev
              ? {
                  ...prev,
                  myBoard: data.payload.board,
                  myMarkedIndices: data.payload.markedIndices,
                  myShufflesUsed: data.payload.shufflesUsed,
                  maxShuffles: data.payload.maxShuffles,
                }
              : prev
          );
          break;
        }

        case 'game:ball_called': {
          const { number, calledNumbers, status } = data.payload;
          setIntermediatePopup(null);
          soundFx.playBallAnnouncement(number);
          setRoom((prev) =>
            prev
              ? {
                  ...prev,
                  currentNumber: number,
                  calledNumbers,
                  status,
                }
              : prev
          );

          const currentRoom = roomRef.current;
          const alreadyWonRound = Boolean(
            currentRoom?.winners.some((w) => w.playerId === playerId)
          );
          const canPlayMyBoard =
            currentRoom?.myRole === 'PLAYER' ||
            (currentRoom?.myRole === 'HOST' && currentRoom.hostPlays);
          if (
            autoMarkRef.current &&
            currentRoom &&
            currentRoom.assistNumberFind &&
            canPlayMyBoard &&
            !alreadyWonRound
          ) {
            const matchIdx = currentRoom.myBoard.indexOf(number);
            if (
              matchIdx !== -1 &&
              !currentRoom.myMarkedIndices.includes(matchIdx)
            ) {
              const jitterMs = 60 + Math.floor(Math.random() * 260);
              window.setTimeout(() => {
                if (ws.readyState === WebSocket.OPEN) {
                  ws.send(
                    JSON.stringify({
                      type: 'board:toggle_mark',
                      payload: { index: matchIdx, marked: true },
                    } satisfies ClientEvent)
                  );
                }
              }, jitterMs);
            }
          }
          break;
        }

        case 'game:status': {
          if (
            data.payload.status === 'FINISHED' ||
            data.payload.status === 'LOBBY'
          ) {
            setIntermediatePopup(null);
          }
          setRoom((prev) =>
            prev
              ? {
                  ...prev,
                  status: data.payload.status,
                  winner:
                    data.payload.winner !== undefined
                      ? data.payload.winner
                      : prev.winner,
                  winners:
                    data.payload.winners !== undefined
                      ? data.payload.winners
                      : prev.winners,
                }
              : prev
          );
          break;
        }

        case 'game:winner': {
          const prevRoom = roomRef.current;
          const nextStatus = data.payload.status ?? 'FINISHED';
          const nextWinners = data.payload.winners || [data.payload.winner];
          const nextTarget =
            data.payload.targetWinners ?? prevRoom?.targetWinners ?? 1;

          if (prevRoom?.status !== 'FINISHED') {
            soundFx.playBingoWin();
          } else {
            soundFx.playWin();
          }

          if (nextStatus === 'FINISHED') {
            setCountdownInfo(null);
            setIntermediatePopup(null);
          } else {
            const prevIds = new Set(
              (prevRoom?.winners || []).map((w) => w.playerId)
            );
            const newest =
              data.payload.latestWinner ||
              nextWinners.find((w) => !prevIds.has(w.playerId)) ||
              nextWinners[nextWinners.length - 1];
            if (newest && prevRoom) {
              setIntermediatePopup({
                key: `${prevRoom.round}:${nextWinners.length}:${newest.playerId}:${Date.now()}`,
                winner: data.payload.winner,
                winners: nextWinners,
                focusPlayerId: newest.playerId,
                round: prevRoom.round,
                targetWinners: nextTarget,
                winPattern: prevRoom.winPattern,
                autoCloseMs: data.payload.autoCloseMs ?? 5000,
              });
            }
          }

          setRoom((prev) =>
            prev
              ? {
                  ...prev,
                  status: nextStatus,
                  winner: data.payload.winner,
                  winners: nextWinners,
                  targetWinners: nextTarget,
                  players: data.payload.players,
                }
              : prev
          );
          break;
        }

        case 'game:countdown': {
          soundFx.preloadBingoAnnouncement();
          setCountdownInfo({
            round: data.payload.round,
            count: data.payload.count || 3,
          });
          break;
        }

        case 'chat:message': {
          const incoming = data.payload.message;
          setRoom((prev) => {
            if (!prev) return prev;
            if (prev.messages.some((m) => m.id === incoming.id)) {
              return prev;
            }
            const nextMessages = [...prev.messages, incoming].slice(-80);
            return { ...prev, messages: nextMessages };
          });
          if (incoming.type === 'user') {
            const fromSelf = incoming.playerId === playerId;
            onNewChatRef.current?.(fromSelf);
          }
          break;
        }

        case 'error:toast': {
          soundFx.playError();
          showToast(data.payload.message, 'error');
          break;
        }
      }
    };

    ws.onclose = () => {
      setConnected(false);
      if (pingTimerRef.current) {
        window.clearInterval(pingTimerRef.current);
        pingTimerRef.current = null;
      }
      const delay = Math.min(5000, 1000 * Math.pow(1.5, retryCountRef.current));
      retryCountRef.current += 1;
      setConnecting(true);
      reconnectTimerRef.current = window.setTimeout(() => {
        connect();
      }, delay);
    };
  }, [playerId, showToast]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (pingTimerRef.current) {
        window.clearInterval(pingTimerRef.current);
      }
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      wsRef.current?.close();
    };
  }, [connect]);

  const createRoom = useCallback(
    (
      playerName: string,
      winPattern: WinPattern,
      drawIntervalSec: number,
      assistNumberFind: boolean,
      targetWinners = 1,
      hostPlays = true
    ) => {
      const cleanName = playerName.trim() || 'ผู้เล่น';
      savePlayerName(cleanName);
      if (
        !send({
          type: 'room:create',
          payload: {
            playerId,
            playerName: cleanName,
            winPattern,
            targetWinners,
            drawIntervalSec,
            assistNumberFind,
            hostPlays,
          },
        })
      ) {
        showToast('กำลังเชื่อมต่อเซิร์ฟเวอร์ กรุณารอสักครู่', 'error');
      }
    },
    [playerId, send, showToast]
  );

  const joinRoom = useCallback(
    (roomCode: string, playerName: string) => {
      const cleanCode = roomCode.trim().toUpperCase();
      const cleanName = playerName.trim() || 'ผู้เล่น';
      if (!cleanCode) {
        showToast('กรุณากรอกรหัสห้อง', 'error');
        return;
      }
      savePlayerName(cleanName);
      activeSessionRef.current = {
        mode: 'play',
        roomCode: cleanCode,
        playerName: cleanName,
      };
      if (
        !send({
          type: 'room:join',
          payload: {
            roomCode: cleanCode,
            playerId,
            playerName: cleanName,
          },
        })
      ) {
        showToast('กำลังเชื่อมต่อเซิร์ฟเวอร์ กรุณารอสักครู่', 'error');
      }
    },
    [playerId, send, showToast]
  );

  const watchRoom = useCallback(
    (roomCode: string) => {
      const cleanCode = roomCode.trim().toUpperCase();
      if (!cleanCode) {
        showToast('กรุณากรอกรหัสห้อง', 'error');
        return;
      }
      activeSessionRef.current = { mode: 'display', roomCode: cleanCode };
      if (
        !send({
          type: 'room:watch',
          payload: {
            roomCode: cleanCode,
          },
        })
      ) {
        showToast('กำลังเชื่อมต่อเซิร์ฟเวอร์ กรุณารอสักครู่', 'error');
      }
    },
    [send, showToast]
  );

  const leaveRoom = useCallback(() => {
    soundFx.stopVoice();
    activeSessionRef.current = null;
    send({ type: 'room:leave', payload: {} });
    setCountdownInfo(null);
    setIntermediatePopup(null);
    setRoom(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('room');
      url.searchParams.delete('mode');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  }, [send]);

  const shuffleBoard = useCallback(() => {
    soundFx.playDaub();
    send({ type: 'board:shuffle', payload: {} });
  }, [send]);

  const toggleMark = useCallback(
    (index: number) => {
      soundFx.playDaub();
      send({ type: 'board:toggle_mark', payload: { index } });
    },
    [send]
  );

  const markCell = useCallback(
    (index: number) => {
      send({ type: 'board:toggle_mark', payload: { index, marked: true } });
    },
    [send]
  );

  const startGame = useCallback(() => {
    send({ type: 'game:start', payload: {} });
  }, [send]);

  const pauseGame = useCallback(() => {
    send({ type: 'game:pause', payload: {} });
  }, [send]);

  const drawNow = useCallback(() => {
    send({ type: 'game:draw_now', payload: {} });
  }, [send]);

  const claimBingo = useCallback(() => {
    send({ type: 'game:claim_bingo', payload: {} });
  }, [send]);

  const finishRound = useCallback(() => {
    send({ type: 'game:finish_round', payload: {} });
  }, [send]);

  const newRound = useCallback(() => {
    send({ type: 'game:new_round', payload: {} });
  }, [send]);

  const updateSettings = useCallback(
    (
      winPattern?: WinPattern,
      drawIntervalSec?: number,
      assistNumberFind?: boolean,
      targetWinners?: number,
      hostPlays?: boolean
    ) => {
      send({
        type: 'room:update_settings',
        payload: {
          winPattern,
          drawIntervalSec,
          assistNumberFind,
          targetWinners,
          hostPlays,
        },
      });
    },
    [send]
  );

  const sendChat = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      send({ type: 'chat:send', payload: { text: trimmed } });
    },
    [send]
  );

  const setOnNewChat = useCallback(
    (handler: ((fromSelf: boolean) => void) | null) => {
      onNewChatRef.current = handler;
    },
    []
  );

  return {
    playerId,
    connected,
    connecting,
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
  };
}
