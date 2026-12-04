import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs/promises';
import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';
import {
  ChatMessage,
  ClientEvent,
  GameStatus,
  MAX_SHUFFLES_PER_GAME,
  ParticipantRole,
  PlayerPublic,
  RoomSnapshot,
  ServerEvent,
  WinPattern,
  WinnerInfo,
  checkCompletedLines,
  getBestLineRemaining,
} from './src/types/bingo';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const PLAYERS_BROADCAST_INTERVAL_MS = 500;
const CHAT_COOLDOWN_MS = 500;
const MAX_ROOM_MESSAGES = 80;
const TTS_CACHE_DIR = path.resolve(process.cwd(), '.tts-cache');

const ttsAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const ttsMemoryCache = new Map<string, Buffer>();
const ttsInFlight = new Map<string, Promise<Buffer>>();

async function getOrCreateCachedTts(
  cacheKey: string,
  text: string,
  style: string
): Promise<Buffer> {
  const memCached = ttsMemoryCache.get(cacheKey);
  if (memCached) return memCached;

  const existingFlight = ttsInFlight.get(cacheKey);
  if (existingFlight) return existingFlight;

  const task = (async (): Promise<Buffer> => {
    const cacheFile = path.join(TTS_CACHE_DIR, `${cacheKey}.wav`);
    try {
      const diskBuf = await fs.readFile(cacheFile);
      if (diskBuf.length > 44) {
        ttsMemoryCache.set(cacheKey, diskBuf);
        return diskBuf;
      }
    } catch {
      // Cache miss on disk
    }

    if (!ttsAi) {
      throw new Error('GEMINI_API_KEY_MISSING');
    }

    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text,
              speechMetadata: { style },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Zephyr' },
          },
        },
      },
    });

    const base64Audio =
      response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error('TTS_EMPTY_AUDIO');
    }

    const wavBuffer = Buffer.from(base64Audio, 'base64');
    ttsMemoryCache.set(cacheKey, wavBuffer);

    try {
      await fs.mkdir(TTS_CACHE_DIR, { recursive: true });
      await fs.writeFile(cacheFile, wavBuffer);
    } catch (err) {
      console.warn(`Failed to persist TTS cache for ${cacheKey}:`, err);
    }

    return wavBuffer;
  })();

  ttsInFlight.set(cacheKey, task);
  try {
    return await task;
  } finally {
    ttsInFlight.delete(cacheKey);
  }
}

function numberToThaiWords(num: number): string {
  const digits = [
    '',
    'หนึ่ง',
    'สอง',
    'สาม',
    'สี่',
    'ห้า',
    'หก',
    'เจ็ด',
    'แปด',
    'เก้า',
  ];
  if (num < 10) return digits[num];
  const tens = Math.floor(num / 10);
  const ones = num % 10;
  const tensWord =
    tens === 1 ? 'สิบ' : tens === 2 ? 'ยี่สิบ' : `${digits[tens]}สิบ`;
  const onesWord = ones === 0 ? '' : ones === 1 ? 'เอ็ด' : digits[ones];
  return `${tensWord}${onesWord}`;
}

async function getOrCreateBallTts(num: number): Promise<Buffer> {
  return getOrCreateCachedTts(
    `ball-num-${num}`,
    numberToThaiWords(num),
    'Cute, bright, cheerful young Thai child voice clearly and playfully saying only this Thai number, short and crisp'
  );
}

async function getOrCreateBingoTts(): Promise<Buffer> {
  return getOrCreateCachedTts(
    'bingo-word',
    'Bingo!',
    'Cute, bright, cheerful young child voice excitedly shouting "Bingo!" when winning a game, joyful and energetic'
  );
}

function prewarmBallTts(num: number | undefined): void {
  if (!num || !ttsAi) return;
  const key = `ball-num-${num}`;
  if (ttsMemoryCache.has(key) || ttsInFlight.has(key)) return;
  void getOrCreateBallTts(num).catch((err) => {
    console.warn(`TTS prewarm skipped for ball ${num}:`, err?.message || err);
  });
}

function prewarmBingoTts(): void {
  if (!ttsAi) return;
  if (ttsMemoryCache.has('bingo-word') || ttsInFlight.has('bingo-word')) return;
  void getOrCreateBingoTts().catch((err) => {
    console.warn('TTS prewarm skipped for bingo:', err?.message || err);
  });
}

interface PlayerSession {
  id: string;
  name: string;
  role: ParticipantRole;
  isHost: boolean;
  connected: boolean;
  wins: number;
  board: number[];
  markedIndices: Set<number>;
  shufflesUsed: number;
  bestLineRemaining: number;
  lastChatAt: number;
  socket: WebSocket | null;
}

interface BingoRoom {
  code: string;
  hostId: string;
  status: GameStatus;
  round: number;
  winPattern: WinPattern;
  drawIntervalSec: number;
  assistNumberFind: boolean;
  deck: number[];
  calledNumbers: number[];
  calledSet: Set<number>;
  currentNumber: number | null;
  players: Map<string, PlayerSession>;
  displays: Set<WebSocket>;
  winner: WinnerInfo | null;
  winners: WinnerInfo[];
  messages: ChatMessage[];
  drawTimer: NodeJS.Timeout | null;
  cleanupTimer: NodeJS.Timeout | null;
  playersBroadcastTimer: NodeJS.Timeout | null;
  playersDirty: boolean;
  lastBallCalledAt: number | null;
  startCountdownTimer: NodeJS.Timeout | null;
}

interface AliveWebSocket extends WebSocket {
  isAlive?: boolean;
}

const rooms = new Map<string, BingoRoom>();
const socketMeta = new WeakMap<
  WebSocket,
  { roomCode: string; playerId: string; isDisplay?: boolean }
>();

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(5);
    for (let i = 0; i < 5; i++) {
      code += CODE_CHARS[bytes[i] % CODE_CHARS.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateBingoBoard(): number[] {
  const columns: number[][] = [];
  for (let col = 0; col < 5; col++) {
    const start = col * 15 + 1;
    const pool = Array.from({ length: 15 }, (_, idx) => start + idx);
    columns.push(shuffleArray(pool).slice(0, 5));
  }

  const board = new Array<number>(25);
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const idx = row * 5 + col;
      board[idx] = idx === 12 ? 0 : columns[col][row];
    }
  }
  return board;
}

function generateDeck(): number[] {
  return shuffleArray(Array.from({ length: 75 }, (_, i) => i + 1));
}

function sanitizeName(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 20);
  return cleaned || 'ผู้เล่น';
}

function sanitizeChatText(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 280);
}

function sendEvent(ws: WebSocket | null, event: ServerEvent): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify(event));
}

function recomputePlayerRemaining(
  player: PlayerSession,
  winPattern: WinPattern
): void {
  if (player.role === 'HOST') {
    player.bestLineRemaining = 99;
    return;
  }
  player.bestLineRemaining = getBestLineRemaining(
    Array.from(player.markedIndices),
    winPattern
  );
}

function serializePlayers(room: BingoRoom): PlayerPublic[] {
  const list: PlayerPublic[] = [];
  for (const p of room.players.values()) {
    list.push({
      id: p.id,
      name: p.name,
      role: p.role,
      isHost: p.isHost,
      connected: p.connected,
      markedCount: p.markedIndices.size,
      bestLineRemaining: p.bestLineRemaining,
      wins: p.wins,
    });
  }
  list.sort((a, b) => {
    if (a.isHost !== b.isHost) return a.isHost ? -1 : 1;
    if (a.connected !== b.connected) return a.connected ? -1 : 1;
    if (a.bestLineRemaining !== b.bestLineRemaining) {
      return a.bestLineRemaining - b.bestLineRemaining;
    }
    return b.wins - a.wins;
  });
  return list;
}

function buildSnapshot(
  room: BingoRoom,
  player: PlayerSession,
  cachedPlayers?: PlayerPublic[]
): RoomSnapshot {
  return {
    roomCode: room.code,
    status: room.status,
    round: room.round,
    winPattern: room.winPattern,
    drawIntervalSec: room.drawIntervalSec,
    assistNumberFind: room.assistNumberFind,
    calledNumbers: room.calledNumbers,
    currentNumber: room.currentNumber,
    players: cachedPlayers ?? serializePlayers(room),
    winner: room.winner,
    winners: room.winners,
    myRole: player.role,
    myBoard: player.board,
    myMarkedIndices: Array.from(player.markedIndices),
    myShufflesUsed: player.shufflesUsed,
    maxShuffles: MAX_SHUFFLES_PER_GAME,
    messages: room.messages,
  };
}

function buildDisplaySnapshot(
  room: BingoRoom,
  cachedPlayers?: PlayerPublic[]
): RoomSnapshot {
  return {
    roomCode: room.code,
    status: room.status,
    round: room.round,
    winPattern: room.winPattern,
    drawIntervalSec: room.drawIntervalSec,
    assistNumberFind: room.assistNumberFind,
    calledNumbers: room.calledNumbers,
    currentNumber: room.currentNumber,
    players: cachedPlayers ?? serializePlayers(room),
    winner: room.winner,
    winners: room.winners,
    myRole: 'DISPLAY',
    myBoard: [],
    myMarkedIndices: [],
    myShufflesUsed: 0,
    maxShuffles: MAX_SHUFFLES_PER_GAME,
    messages: room.messages,
  };
}

function broadcastEvent(room: BingoRoom, event: ServerEvent): void {
  const serialized = JSON.stringify(event);
  for (const player of room.players.values()) {
    if (player.socket && player.socket.readyState === WebSocket.OPEN) {
      player.socket.send(serialized);
    }
  }
  for (const displayWs of room.displays) {
    if (displayWs.readyState === WebSocket.OPEN) {
      displayWs.send(serialized);
    }
  }
}

function flushPlayersBroadcast(room: BingoRoom): void {
  if (room.playersBroadcastTimer) {
    clearTimeout(room.playersBroadcastTimer);
    room.playersBroadcastTimer = null;
  }
  if (!room.playersDirty) return;
  room.playersDirty = false;
  broadcastEvent(room, {
    type: 'room:players',
    payload: { players: serializePlayers(room) },
  });
}

function schedulePlayersBroadcast(room: BingoRoom, immediate = false): void {
  room.playersDirty = true;
  if (immediate) {
    flushPlayersBroadcast(room);
    return;
  }
  if (room.playersBroadcastTimer) return;
  room.playersBroadcastTimer = setTimeout(() => {
    flushPlayersBroadcast(room);
  }, PLAYERS_BROADCAST_INTERVAL_MS);
}

function broadcastFullState(room: BingoRoom): void {
  const cachedPlayers = serializePlayers(room);
  for (const player of room.players.values()) {
    sendEvent(player.socket, {
      type: 'room:state',
      payload: { room: buildSnapshot(room, player, cachedPlayers) },
    });
  }
  if (room.displays.size > 0) {
    const displaySerialized = JSON.stringify({
      type: 'room:state',
      payload: { room: buildDisplaySnapshot(room, cachedPlayers) },
    } satisfies ServerEvent);
    for (const displayWs of room.displays) {
      if (displayWs.readyState === WebSocket.OPEN) {
        displayWs.send(displaySerialized);
      }
    }
  }
}

function addSystemMessage(room: BingoRoom, text: string): void {
  const msg: ChatMessage = {
    id: crypto.randomUUID(),
    roomCode: room.code,
    type: 'system',
    text,
    timestamp: Date.now(),
  };
  room.messages.push(msg);
  if (room.messages.length > MAX_ROOM_MESSAGES) {
    room.messages = room.messages.slice(-MAX_ROOM_MESSAGES);
  }
  broadcastEvent(room, { type: 'chat:message', payload: { message: msg } });
}

function stopDrawTimer(room: BingoRoom): void {
  if (room.drawTimer) {
    clearInterval(room.drawTimer);
    room.drawTimer = null;
  }
}

function clearRoomTimers(room: BingoRoom): void {
  stopDrawTimer(room);
  if (room.startCountdownTimer) {
    clearTimeout(room.startCountdownTimer);
    room.startCountdownTimer = null;
  }
  if (room.cleanupTimer) {
    clearTimeout(room.cleanupTimer);
    room.cleanupTimer = null;
  }
  if (room.playersBroadcastTimer) {
    clearTimeout(room.playersBroadcastTimer);
    room.playersBroadcastTimer = null;
  }
}

function scheduleCleanupIfEmpty(room: BingoRoom): void {
  let anyConnected = room.displays.size > 0;
  if (!anyConnected) {
    for (const p of room.players.values()) {
      if (p.connected) {
        anyConnected = true;
        break;
      }
    }
  }
  if (anyConnected) {
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
    return;
  }

  stopDrawTimer(room);
  if (room.status === 'PLAYING') {
    room.status = 'PAUSED';
  }
  if (!room.cleanupTimer) {
    room.cleanupTimer = setTimeout(() => {
      clearRoomTimers(room);
      rooms.delete(room.code);
    }, 10 * 60 * 1000);
  }
}

function drawNextBall(room: BingoRoom): void {
  if (room.status !== 'PLAYING') return;
  if (room.deck.length === 0) {
    stopDrawTimer(room);
    room.status = 'FINISHED';
    addSystemMessage(room, 'สุ่มครบทั้ง 75 หมายเลขแล้ว จบรอบนี้');
    broadcastEvent(room, {
      type: 'game:status',
      payload: { status: room.status, winner: room.winner, winners: room.winners },
    });
    return;
  }

  const nextNum = room.deck.pop()!;
  room.calledNumbers.push(nextNum);
  room.calledSet.add(nextNum);
  room.currentNumber = nextNum;
  room.lastBallCalledAt = Date.now();

  broadcastEvent(room, {
    type: 'game:ball_called',
    payload: {
      number: nextNum,
      calledNumbers: room.calledNumbers,
      status: room.status,
    },
  });

  prewarmBallTts(nextNum);
  if (room.deck.length > 0) {
    prewarmBallTts(room.deck[room.deck.length - 1]);
  }

  if (room.deck.length === 0) {
    stopDrawTimer(room);
    addSystemMessage(
      room,
      'สุ่มครบทั้ง 75 หมายเลขแล้ว สามารถกด BINGO! ได้หากครบแถว หรือหัวหน้าห้องกดเริ่มกระดานใหม่ได้เลย'
    );
  }
}

function startDrawTimer(room: BingoRoom): void {
  stopDrawTimer(room);
  if (room.status !== 'PLAYING' || room.drawIntervalSec <= 0) return;

  room.drawTimer = setInterval(() => {
    drawNextBall(room);
  }, room.drawIntervalSec * 1000);
}

function promoteNextHostOnLeave(room: BingoRoom): void {
  const existingHost = room.players.get(room.hostId);
  if (existingHost) return;

  for (const p of room.players.values()) {
    if (p.connected) {
      p.isHost = true;
      p.role = 'HOST';
      p.board = [];
      p.markedIndices = new Set();
      p.shufflesUsed = 0;
      p.bestLineRemaining = 99;
      room.hostId = p.id;
      addSystemMessage(room, `${p.name} เป็นหัวหน้าห้องคนใหม่`);
      sendEvent(p.socket, {
        type: 'room:state',
        payload: { room: buildSnapshot(room, p) },
      });
      return;
    }
  }
}

function handleDisconnect(ws: WebSocket): void {
  const meta = socketMeta.get(ws);
  if (!meta) return;
  socketMeta.delete(ws);

  const room = rooms.get(meta.roomCode);
  if (!room) return;

  if (meta.isDisplay) {
    room.displays.delete(ws);
    scheduleCleanupIfEmpty(room);
    return;
  }

  const player = room.players.get(meta.playerId);
  if (!player || player.socket !== ws) return;

  player.connected = false;
  player.socket = null;

  if (player.isHost && room.status === 'PLAYING') {
    stopDrawTimer(room);
    room.status = 'PAUSED';
    broadcastEvent(room, {
      type: 'game:status',
      payload: { status: room.status, winner: room.winner, winners: room.winners },
    });
  }

  schedulePlayersBroadcast(room);
  scheduleCleanupIfEmpty(room);
}

function handleLeaveRoom(ws: WebSocket): void {
  const meta = socketMeta.get(ws);
  if (!meta) return;
  socketMeta.delete(ws);

  const room = rooms.get(meta.roomCode);
  if (!room) return;

  if (meta.isDisplay) {
    room.displays.delete(ws);
    if (room.players.size === 0 && room.displays.size === 0) {
      clearRoomTimers(room);
      rooms.delete(room.code);
      return;
    }
    scheduleCleanupIfEmpty(room);
    return;
  }

  const player = room.players.get(meta.playerId);
  if (!player) return;

  const leftName = player.name;
  const wasHost = player.isHost;
  room.players.delete(meta.playerId);

  if (room.players.size <= 30) {
    addSystemMessage(room, `${leftName} ออกจากห้องแล้ว`);
  }

  if (room.players.size === 0 && room.displays.size === 0) {
    clearRoomTimers(room);
    rooms.delete(room.code);
    return;
  }

  if (wasHost) {
    promoteNextHostOnLeave(room);
  }

  schedulePlayersBroadcast(room);
  scheduleCleanupIfEmpty(room);
}

function handleClientMessage(ws: WebSocket, raw: string): void {
  let event: ClientEvent;
  try {
    event = JSON.parse(raw) as ClientEvent;
  } catch {
    return;
  }

  if (event.type === 'ping') {
    sendEvent(ws, { type: 'pong', payload: {} });
    return;
  }

  if (event.type === 'room:create') {
    const playerId = String(event.payload.playerId || crypto.randomUUID());
    const playerName = sanitizeName(event.payload.playerName);
    const winPattern: WinPattern = ['LINE_1', 'LINE_2', 'BLACKOUT'].includes(
      event.payload.winPattern
    )
      ? event.payload.winPattern
      : 'LINE_1';
    const allowedIntervals = [0, 5, 8, 12];
    const drawIntervalSec = allowedIntervals.includes(
      Number(event.payload.drawIntervalSec)
    )
      ? Number(event.payload.drawIntervalSec)
      : 0;
    const assistNumberFind = Boolean(event.payload.assistNumberFind);

    handleLeaveRoom(ws);

    const code = generateRoomCode();
    const hostPlayer: PlayerSession = {
      id: playerId,
      name: playerName,
      role: 'HOST',
      isHost: true,
      connected: true,
      wins: 0,
      board: [],
      markedIndices: new Set(),
      shufflesUsed: 0,
      bestLineRemaining: 99,
      lastChatAt: 0,
      socket: ws,
    };

    const room: BingoRoom = {
      code,
      hostId: playerId,
      status: 'LOBBY',
      round: 1,
      winPattern,
      drawIntervalSec,
      assistNumberFind,
      deck: generateDeck(),
      calledNumbers: [],
      calledSet: new Set(),
      currentNumber: null,
      players: new Map([[playerId, hostPlayer]]),
      displays: new Set(),
      winner: null,
      winners: [],
      messages: [
        {
          id: crypto.randomUUID(),
          roomCode: code,
          type: 'system',
          text: `${playerName} เปิดห้อง ${code} ในฐานะหัวหน้าห้อง แชร์รหัสหรือ QR Code ให้ผู้เข้าร่วมได้เลย`,
          timestamp: Date.now(),
        },
      ],
      drawTimer: null,
      cleanupTimer: null,
      playersBroadcastTimer: null,
      playersDirty: false,
      lastBallCalledAt: null,
      startCountdownTimer: null,
    };

    rooms.set(code, room);
    socketMeta.set(ws, { roomCode: code, playerId });
    sendEvent(ws, {
      type: 'room:state',
      payload: { room: buildSnapshot(room, hostPlayer) },
    });
    return;
  }

  if (event.type === 'room:join') {
    const code = String(event.payload.roomCode || '')
      .trim()
      .toUpperCase();
    const playerId = String(event.payload.playerId || crypto.randomUUID());
    const playerName = sanitizeName(event.payload.playerName);

    const room = rooms.get(code);
    if (!room) {
      sendEvent(ws, {
        type: 'error:toast',
        payload: {
          code: 'ROOM_NOT_FOUND',
          message: `ไม่พบห้องรหัส "${code}" กรุณาตรวจสอบรหัสอีกครั้ง`,
        },
      });
      return;
    }

    const prevMeta = socketMeta.get(ws);
    if (prevMeta && prevMeta.roomCode !== code) {
      handleLeaveRoom(ws);
    }

    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }

    let player = room.players.get(playerId);
    const isReconnect = Boolean(player);

    if (player) {
      player.name = playerName;
      player.connected = true;
      player.socket = ws;
    } else {
      const isRoomHost = room.hostId === playerId;
      player = {
        id: playerId,
        name: playerName,
        role: isRoomHost ? 'HOST' : 'PLAYER',
        isHost: isRoomHost,
        connected: true,
        wins: 0,
        board: isRoomHost ? [] : generateBingoBoard(),
        markedIndices: isRoomHost ? new Set() : new Set([12]),
        shufflesUsed: 0,
        bestLineRemaining: 99,
        lastChatAt: 0,
        socket: ws,
      };
      recomputePlayerRemaining(player, room.winPattern);
      room.players.set(playerId, player);
    }

    socketMeta.set(ws, { roomCode: code, playerId });
    sendEvent(ws, {
      type: 'room:state',
      payload: { room: buildSnapshot(room, player) },
    });

    if (!isReconnect && room.players.size <= 30) {
      addSystemMessage(room, `${playerName} เข้าร่วมเล่นแล้ว`);
    }
    schedulePlayersBroadcast(room, room.players.size <= 20);
    return;
  }

  if (event.type === 'room:watch') {
    const code = String(event.payload.roomCode || '')
      .trim()
      .toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      sendEvent(ws, {
        type: 'error:toast',
        payload: {
          code: 'ROOM_NOT_FOUND',
          message: `ไม่พบห้องรหัส "${code}" กรุณาตรวจสอบรหัสอีกครั้ง`,
        },
      });
      return;
    }

    const prevMeta = socketMeta.get(ws);
    if (prevMeta && (prevMeta.roomCode !== code || !prevMeta.isDisplay)) {
      handleLeaveRoom(ws);
    }

    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }

    room.displays.add(ws);
    socketMeta.set(ws, { roomCode: code, playerId: '', isDisplay: true });
    sendEvent(ws, {
      type: 'room:state',
      payload: { room: buildDisplaySnapshot(room) },
    });
    return;
  }

  if (event.type === 'room:leave') {
    handleLeaveRoom(ws);
    return;
  }

  const meta = socketMeta.get(ws);
  if (!meta) return;
  const room = rooms.get(meta.roomCode);
  if (!room) return;
  const player = room.players.get(meta.playerId);
  if (!player) return;

  switch (event.type) {
    case 'room:update_settings': {
      if (!player.isHost || player.role !== 'HOST') return;

      const isLobbyOrFinished =
        room.status === 'LOBBY' || room.status === 'FINISHED';

      if (isLobbyOrFinished) {
        if (
          event.payload.winPattern &&
          ['LINE_1', 'LINE_2', 'BLACKOUT'].includes(event.payload.winPattern)
        ) {
          room.winPattern = event.payload.winPattern;
          for (const p of room.players.values()) {
            recomputePlayerRemaining(p, room.winPattern);
          }
        }
        if (
          event.payload.drawIntervalSec !== undefined &&
          [0, 5, 8, 12].includes(Number(event.payload.drawIntervalSec))
        ) {
          room.drawIntervalSec = Number(event.payload.drawIntervalSec);
        }
      }

      if (typeof event.payload.assistNumberFind === 'boolean') {
        const changed = room.assistNumberFind !== event.payload.assistNumberFind;
        room.assistNumberFind = event.payload.assistNumberFind;
        if (changed && (room.status === 'PLAYING' || room.status === 'PAUSED')) {
          addSystemMessage(
            room,
            room.assistNumberFind
              ? 'หัวหน้าห้องเปิดโหมดช่วยหาเลขแล้ว'
              : 'หัวหน้าห้องปิดโหมดช่วยหาเลข (ผู้เล่นหาเลขเอง)'
          );
        }
      }

      broadcastFullState(room);
      break;
    }

    case 'board:shuffle': {
      if (player.role !== 'PLAYER') return;
      if (room.status !== 'LOBBY') {
        sendEvent(ws, {
          type: 'error:toast',
          payload: {
            code: 'GAME_ACTIVE',
            message: 'สามารถสุ่มกระดานใหม่ได้ก่อนหัวหน้าห้องกดเริ่มเกมเท่านั้น',
          },
        });
        return;
      }
      if (player.shufflesUsed >= MAX_SHUFFLES_PER_GAME) {
        sendEvent(ws, {
          type: 'error:toast',
          payload: {
            code: 'SHUFFLE_LIMIT_REACHED',
            message: `คุณใช้สิทธิ์สุ่มกระดานใหม่ครบ ${MAX_SHUFFLES_PER_GAME} ครั้งในเกมนี้แล้ว`,
          },
        });
        return;
      }

      player.shufflesUsed += 1;
      player.board = generateBingoBoard();
      player.markedIndices = new Set([12]);
      recomputePlayerRemaining(player, room.winPattern);
      sendEvent(ws, {
        type: 'board:updated',
        payload: {
          board: player.board,
          markedIndices: Array.from(player.markedIndices),
          shufflesUsed: player.shufflesUsed,
          maxShuffles: MAX_SHUFFLES_PER_GAME,
        },
      });
      break;
    }

    case 'board:toggle_mark': {
      if (player.role !== 'PLAYER') return;
      if (room.status !== 'PLAYING' && room.status !== 'PAUSED') return;
      const idx = Number(event.payload.index);
      if (!Number.isInteger(idx) || idx < 0 || idx >= 25 || idx === 12) return;

      const cellValue = player.board[idx];
      if (!room.calledSet.has(cellValue)) {
        sendEvent(ws, {
          type: 'error:toast',
          payload: {
            code: 'NOT_CALLED',
            message: `หมายเลข ${cellValue} ยังไม่ถูกสุ่มออก`,
          },
        });
        return;
      }

      if (player.markedIndices.has(idx)) {
        player.markedIndices.delete(idx);
      } else {
        player.markedIndices.add(idx);
      }
      recomputePlayerRemaining(player, room.winPattern);

      sendEvent(ws, {
        type: 'board:updated',
        payload: {
          board: player.board,
          markedIndices: Array.from(player.markedIndices),
          shufflesUsed: player.shufflesUsed,
          maxShuffles: MAX_SHUFFLES_PER_GAME,
        },
      });
      schedulePlayersBroadcast(room);
      break;
    }

    case 'game:start': {
      if (!player.isHost || player.role !== 'HOST') return;
      if (room.status === 'LOBBY') {
        room.status = 'PLAYING';
        room.winner = null;
        room.winners = [];
        addSystemMessage(room, `หัวหน้าห้องเริ่มเกมรอบที่ ${room.round} แล้ว ขอให้โชคดี!`);

        broadcastEvent(room, {
          type: 'game:countdown',
          payload: { round: room.round, count: 3 },
        });

        broadcastEvent(room, {
          type: 'game:status',
          payload: { status: room.status, winner: null, winners: [] },
        });

        if (room.deck.length > 0) {
          prewarmBallTts(room.deck[room.deck.length - 1]);
        }
        prewarmBingoTts();

        if (room.startCountdownTimer) {
          clearTimeout(room.startCountdownTimer);
        }
        room.startCountdownTimer = setTimeout(() => {
          room.startCountdownTimer = null;
          if (room.status === 'PLAYING' && room.calledNumbers.length === 0) {
            drawNextBall(room);
            startDrawTimer(room);
          }
        }, 4000);
      } else if (room.status === 'PAUSED') {
        room.status = 'PLAYING';
        broadcastEvent(room, {
          type: 'game:status',
          payload: { status: room.status, winner: null, winners: room.winners },
        });
        startDrawTimer(room);
      }
      break;
    }

    case 'game:pause': {
      if (!player.isHost || player.role !== 'HOST') return;
      if (room.status === 'PLAYING') {
        room.status = 'PAUSED';
        stopDrawTimer(room);
        if (room.startCountdownTimer) {
          clearTimeout(room.startCountdownTimer);
          room.startCountdownTimer = null;
        }
        broadcastEvent(room, {
          type: 'game:status',
          payload: { status: room.status, winner: null, winners: room.winners },
        });
      } else if (room.status === 'PAUSED') {
        room.status = 'PLAYING';
        broadcastEvent(room, {
          type: 'game:status',
          payload: { status: room.status, winner: null, winners: room.winners },
        });
        startDrawTimer(room);
      }
      break;
    }

    case 'game:draw_now': {
      if (!player.isHost || player.role !== 'HOST') return;
      if (room.status !== 'PLAYING' && room.status !== 'PAUSED') return;
      if (room.startCountdownTimer) {
        clearTimeout(room.startCountdownTimer);
        room.startCountdownTimer = null;
      }
      if (room.status === 'PAUSED') {
        room.status = 'PLAYING';
        broadcastEvent(room, {
          type: 'game:status',
          payload: { status: room.status, winner: null, winners: room.winners },
        });
      }
      drawNextBall(room);
      startDrawTimer(room);
      break;
    }

    case 'game:claim_bingo': {
      if (player.role !== 'PLAYER') return;
      if (
        room.status !== 'PLAYING' &&
        room.status !== 'PAUSED' &&
        room.status !== 'FINISHED'
      )
        return;

      const markedArr = Array.from(player.markedIndices);
      const completedLines = checkCompletedLines(
        player.board,
        markedArr,
        room.calledNumbers
      );

      let isValidWin = false;
      let winningLines: number[][] = [];

      if (room.winPattern === 'LINE_1' && completedLines.length >= 1) {
        isValidWin = true;
        winningLines = completedLines;
      } else if (room.winPattern === 'LINE_2' && completedLines.length >= 2) {
        isValidWin = true;
        winningLines = completedLines;
      } else if (room.winPattern === 'BLACKOUT') {
        const allValid = Array.from({ length: 25 }, (_, i) => i).every(
          (idx) =>
            player.markedIndices.has(idx) &&
            (idx === 12 || room.calledSet.has(player.board[idx]))
        );
        if (allValid) {
          isValidWin = true;
          winningLines = [Array.from({ length: 25 }, (_, i) => i)];
        }
      }

      if (!isValidWin) {
        sendEvent(ws, {
          type: 'error:toast',
          payload: {
            code: 'INVALID_BINGO',
            message: 'ยังไม่ครบเงื่อนไขบิงโก ลองตรวจสอบช่องที่กาอีกครั้ง',
          },
        });
        return;
      }

      if (room.winners.some((w) => w.playerId === player.id)) {
        sendEvent(ws, {
          type: 'error:toast',
          payload: {
            code: 'ALREADY_CLAIMED',
            message: 'คุณได้ประกาศ BINGO! ไปแล้วในรอบนี้',
          },
        });
        return;
      }

      stopDrawTimer(room);
      room.status = 'FINISHED';
      player.wins += 1;

      const now = Date.now();
      const reactionTimeMs = room.lastBallCalledAt
        ? Math.max(0, now - room.lastBallCalledAt)
        : undefined;

      const topBefore = room.winners[0];
      const timeDeltaMs = topBefore
        ? Math.max(0, now - (topBefore.claimedAt ?? now))
        : 0;

      const winnerInfo: WinnerInfo = {
        playerId: player.id,
        playerName: player.name,
        board: player.board,
        markedIndices: markedArr,
        winningLines,
        calledCount: room.calledNumbers.length,
        claimedAt: now,
        rank: room.winners.length + 1,
        reactionTimeMs,
        timeDeltaMs,
      };

      room.winners.push(winnerInfo);
      room.winners.sort((a, b) => (a.claimedAt ?? 0) - (b.claimedAt ?? 0));
      const trueFirst = room.winners[0];
      room.winners.forEach((w, idx) => {
        w.rank = idx + 1;
        w.timeDeltaMs = Math.max(0, (w.claimedAt ?? 0) - (trueFirst.claimedAt ?? 0));
      });
      room.winner = trueFirst;
      room.playersDirty = false;
      if (room.playersBroadcastTimer) {
        clearTimeout(room.playersBroadcastTimer);
        room.playersBroadcastTimer = null;
      }

      if (winnerInfo.rank === 1) {
        const speedText =
          reactionTimeMs !== undefined
            ? ` (ความเร็ว: ${(reactionTimeMs / 1000).toFixed(2)} วินาที)`
            : '';
        addSystemMessage(
          room,
          `🏆 BINGO! ${player.name} กดเร็วที่สุด คว้าอันดับ 1 ในรอบที่ ${room.round}${speedText}`
        );
      } else {
        const diffText =
          winnerInfo.timeDeltaMs && winnerInfo.timeDeltaMs > 0
            ? ` (+${(winnerInfo.timeDeltaMs / 1000).toFixed(2)} วินาที)`
            : ' (เวลาเดียวกัน)';
        addSystemMessage(
          room,
          `🥈 BINGO! ${player.name} คว้าอันดับ ${winnerInfo.rank} ในรอบที่ ${room.round}${diffText}`
        );
      }

      broadcastEvent(room, {
        type: 'game:winner',
        payload: {
          winner: trueFirst,
          winners: room.winners,
          players: serializePlayers(room),
        },
      });
      break;
    }

    case 'game:new_round': {
      if (!player.isHost || player.role !== 'HOST') return;
      stopDrawTimer(room);
      if (room.startCountdownTimer) {
        clearTimeout(room.startCountdownTimer);
        room.startCountdownTimer = null;
      }
      room.status = 'LOBBY';
      room.round += 1;
      room.deck = generateDeck();
      room.calledNumbers = [];
      room.calledSet = new Set();
      room.currentNumber = null;
      room.lastBallCalledAt = null;
      room.winner = null;
      room.winners = [];

      for (const p of room.players.values()) {
        if (p.role === 'PLAYER') {
          p.board = generateBingoBoard();
          p.markedIndices = new Set([12]);
          p.shufflesUsed = 0;
        }
        recomputePlayerRemaining(p, room.winPattern);
      }

      addSystemMessage(
        room,
        `เตรียมพร้อมรอบที่ ${room.round} สุ่มตารางใหม่ให้ผู้เข้าร่วมทุกคนแล้ว (สุ่มเปลี่ยนได้สูงสุด ${MAX_SHUFFLES_PER_GAME} ครั้ง)`
      );
      broadcastFullState(room);
      break;
    }

    case 'chat:send': {
      const now = Date.now();
      if (now - player.lastChatAt < CHAT_COOLDOWN_MS) {
        return;
      }
      const text = sanitizeChatText(event.payload.text);
      if (!text) return;
      player.lastChatAt = now;

      const msg: ChatMessage = {
        id: crypto.randomUUID(),
        roomCode: room.code,
        type: 'user',
        playerId: player.id,
        playerName: player.name,
        text,
        timestamp: now,
      };
      room.messages.push(msg);
      if (room.messages.length > MAX_ROOM_MESSAGES) {
        room.messages = room.messages.slice(-MAX_ROOM_MESSAGES);
      }
      broadcastEvent(room, { type: 'chat:message', payload: { message: msg } });
      break;
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    let totalPlayers = 0;
    for (const r of rooms.values()) {
      totalPlayers += r.players.size;
    }
    res.json({ ok: true, activeRooms: rooms.size, totalPlayers });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '')
      .trim()
      .toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false });
      return;
    }
    res.json({
      exists: true,
      code: room.code,
      playerCount: room.players.size,
      status: room.status,
      winPattern: room.winPattern,
    });
  });

  app.get('/api/tts/ball/:number', async (req, res) => {
    const num = Number(req.params.number);
    if (!Number.isInteger(num) || num < 1 || num > 75) {
      res.status(400).json({ error: 'Invalid bingo number (must be 1-75)' });
      return;
    }

    try {
      const wavBuffer = await getOrCreateBallTts(num);
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
      res.send(wavBuffer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'TTS generation failed';
      if (msg === 'GEMINI_API_KEY_MISSING') {
        res.status(503).json({ error: 'Gemini TTS is not configured on this server' });
        return;
      }
      console.error(`Gemini TTS error for ball ${num}:`, err);
      res.status(502).json({ error: 'Failed to generate TTS audio' });
    }
  });

  app.get('/api/tts/bingo', async (_req, res) => {
    try {
      const wavBuffer = await getOrCreateBingoTts();
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
      res.send(wavBuffer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'TTS generation failed';
      if (msg === 'GEMINI_API_KEY_MISSING') {
        res.status(503).json({ error: 'Gemini TTS is not configured on this server' });
        return;
      }
      console.error('Gemini TTS error for bingo:', err);
      res.status(502).json({ error: 'Failed to generate TTS audio' });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 16 * 1024,
  });

  const heartbeatInterval = setInterval(() => {
    wss.clients.forEach((client) => {
      const ws = client as AliveWebSocket;
      if (ws.isAlive === false) {
        ws.terminate();
        return;
      }
      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  wss.on('connection', (client) => {
    const ws = client as AliveWebSocket;
    ws.isAlive = true;

    ws.on('pong', () => {
      ws.isAlive = true;
    });
    ws.on('message', (data) => {
      ws.isAlive = true;
      handleClientMessage(ws, data.toString());
    });
    ws.on('close', () => {
      handleDisconnect(ws);
    });
    ws.on('error', () => {
      handleDisconnect(ws);
    });
  });

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Bingo Club server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
