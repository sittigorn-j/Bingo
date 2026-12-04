export type WinPattern = 'LINE_1' | 'LINE_2' | 'BLACKOUT';

export type GameStatus = 'LOBBY' | 'PLAYING' | 'PAUSED' | 'FINISHED';

export type ParticipantRole = 'HOST' | 'PLAYER' | 'DISPLAY';

export const MAX_SHUFFLES_PER_GAME = 3;

export interface PlayerPublic {
  id: string;
  name: string;
  role: ParticipantRole;
  isHost: boolean;
  connected: boolean;
  markedCount: number;
  bestLineRemaining: number;
  wins: number;
}

export interface ChatMessage {
  id: string;
  roomCode: string;
  type: 'user' | 'system';
  playerId?: string;
  playerName?: string;
  text: string;
  timestamp: number;
}

export interface WinnerInfo {
  playerId: string;
  playerName: string;
  board: number[];
  markedIndices: number[];
  winningLines: number[][];
  calledCount: number;
  claimedAt?: number;
  rank?: number;
  reactionTimeMs?: number;
  timeDeltaMs?: number;
}

export function formatRankMedal(rank?: number): string {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return '🎖️';
}

export function formatRankTitle(rank?: number): string {
  if (rank === 1) return 'อันดับ 1 (เร็วที่สุด)';
  if (rank === 2) return 'อันดับ 2';
  if (rank === 3) return 'อันดับ 3';
  if (rank) return `อันดับ ${rank}`;
  return 'ผู้ชนะ';
}

export function formatSpeedBadge(winner: WinnerInfo): string {
  if (winner.rank === 1 && winner.reactionTimeMs !== undefined) {
    return `ความเร็ว ${(winner.reactionTimeMs / 1000).toFixed(2)} วินาที`;
  }
  if (winner.timeDeltaMs !== undefined && winner.timeDeltaMs > 0) {
    return `+${(winner.timeDeltaMs / 1000).toFixed(2)} วินาที`;
  }
  if (winner.reactionTimeMs !== undefined) {
    return `ความเร็ว ${(winner.reactionTimeMs / 1000).toFixed(2)} วินาที`;
  }
  return '';
}

export interface RoomSnapshot {
  roomCode: string;
  status: GameStatus;
  round: number;
  winPattern: WinPattern;
  targetWinners: number;
  drawIntervalSec: number;
  assistNumberFind: boolean;
  hostPlays: boolean;
  calledNumbers: number[];
  currentNumber: number | null;
  players: PlayerPublic[];
  winner: WinnerInfo | null;
  winners: WinnerInfo[];
  myRole: ParticipantRole;
  myBoard: number[];
  myMarkedIndices: number[];
  myShufflesUsed: number;
  maxShuffles: number;
  messages: ChatMessage[];
}

export type ClientEvent =
  | {
      type: 'room:create';
      payload: {
        playerId: string;
        playerName: string;
        winPattern: WinPattern;
        targetWinners?: number;
        drawIntervalSec: number;
        assistNumberFind: boolean;
        hostPlays?: boolean;
      };
    }
  | {
      type: 'room:join';
      payload: {
        roomCode: string;
        playerId: string;
        playerName: string;
      };
    }
  | {
      type: 'room:watch';
      payload: {
        roomCode: string;
      };
    }
  | { type: 'room:leave'; payload: Record<string, never> }
  | {
      type: 'room:update_settings';
      payload: {
        winPattern?: WinPattern;
        targetWinners?: number;
        drawIntervalSec?: number;
        assistNumberFind?: boolean;
        hostPlays?: boolean;
      };
    }
  | { type: 'board:shuffle'; payload: Record<string, never> }
  | { type: 'board:toggle_mark'; payload: { index: number; marked?: boolean } }
  | { type: 'game:start'; payload: Record<string, never> }
  | { type: 'game:pause'; payload: Record<string, never> }
  | { type: 'game:draw_now'; payload: Record<string, never> }
  | { type: 'game:claim_bingo'; payload: Record<string, never> }
  | { type: 'game:finish_round'; payload: Record<string, never> }
  | { type: 'game:new_round'; payload: Record<string, never> }
  | { type: 'chat:send'; payload: { text: string } }
  | { type: 'ping'; payload: Record<string, never> };

export type ServerEvent =
  | { type: 'room:state'; payload: { room: RoomSnapshot } }
  | { type: 'room:players'; payload: { players: PlayerPublic[] } }
  | {
      type: 'board:updated';
      payload: {
        board: number[];
        markedIndices: number[];
        shufflesUsed: number;
        maxShuffles: number;
      };
    }
  | {
      type: 'game:ball_called';
      payload: {
        number: number;
        calledNumbers: number[];
        status: GameStatus;
      };
    }
  | {
      type: 'game:status';
      payload: { status: GameStatus; winner?: WinnerInfo | null; winners?: WinnerInfo[] };
    }
  | {
      type: 'game:winner';
      payload: {
        winner: WinnerInfo;
        winners: WinnerInfo[];
        latestWinner?: WinnerInfo;
        autoCloseMs?: number;
        players: PlayerPublic[];
        status?: GameStatus;
        targetWinners?: number;
      };
    }
  | {
      type: 'game:countdown';
      payload: { round: number; count: number };
    }
  | { type: 'chat:message'; payload: { message: ChatMessage } }
  | { type: 'error:toast'; payload: { code: string; message: string } }
  | { type: 'pong'; payload: Record<string, never> };

export const BINGO_LETTERS = ['B', 'I', 'N', 'G', 'O'] as const;

export function getBingoLetter(num: number): (typeof BINGO_LETTERS)[number] {
  if (num <= 15) return 'B';
  if (num <= 30) return 'I';
  if (num <= 45) return 'N';
  if (num <= 60) return 'G';
  return 'O';
}

export interface BingoColumnTheme {
  ball: string;
  miniBall: string;
  header: string;
  tileCalled: string;
  boardTileUnmarked: string;
}

export const BINGO_COLUMN_THEMES: BingoColumnTheme[] = [
  {
    ball: 'bg-blue-600 text-white border-blue-200',
    miniBall: 'bg-blue-600 text-white border-blue-700',
    header: 'bg-blue-600 text-white',
    tileCalled: 'bg-blue-600 border-blue-700 text-white',
    boardTileUnmarked: 'bg-blue-50/90 border-blue-300 text-blue-950 hover:bg-blue-100',
  },
  {
    ball: 'bg-orange-500 text-white border-orange-200',
    miniBall: 'bg-orange-500 text-white border-orange-600',
    header: 'bg-orange-500 text-white',
    tileCalled: 'bg-orange-500 border-orange-600 text-white',
    boardTileUnmarked: 'bg-orange-50/90 border-orange-300 text-orange-950 hover:bg-orange-100',
  },
  {
    ball: 'bg-amber-400 text-slate-950 border-amber-200',
    miniBall: 'bg-amber-400 text-slate-950 border-amber-500',
    header: 'bg-amber-400 text-slate-950',
    tileCalled: 'bg-amber-400 border-amber-500 text-slate-950',
    boardTileUnmarked: 'bg-amber-50/90 border-amber-300 text-amber-950 hover:bg-amber-100',
  },
  {
    ball: 'bg-emerald-600 text-white border-emerald-200',
    miniBall: 'bg-emerald-600 text-white border-emerald-700',
    header: 'bg-emerald-600 text-white',
    tileCalled: 'bg-emerald-600 border-emerald-700 text-white',
    boardTileUnmarked: 'bg-emerald-50/90 border-emerald-300 text-emerald-950 hover:bg-emerald-100',
  },
  {
    ball: 'bg-purple-600 text-white border-purple-200',
    miniBall: 'bg-purple-600 text-white border-purple-700',
    header: 'bg-purple-600 text-white',
    tileCalled: 'bg-purple-600 border-purple-700 text-white',
    boardTileUnmarked: 'bg-purple-50/90 border-purple-300 text-purple-950 hover:bg-purple-100',
  },
];

export function getBallTheme(num: number): BingoColumnTheme {
  const idx = Math.min(4, Math.max(0, Math.floor((num - 1) / 15)));
  return BINGO_COLUMN_THEMES[idx];
}

export const WINNING_LINES: number[][] = [
  [0, 1, 2, 3, 4],
  [5, 6, 7, 8, 9],
  [10, 11, 12, 13, 14],
  [15, 16, 17, 18, 19],
  [20, 21, 22, 23, 24],
  [0, 5, 10, 15, 20],
  [1, 6, 11, 16, 21],
  [2, 7, 12, 17, 22],
  [3, 8, 13, 18, 23],
  [4, 9, 14, 19, 24],
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
];

export function checkCompletedLines(
  board: number[],
  markedIndices: number[],
  calledNumbers?: number[]
): number[][] {
  if (board.length !== 25) return [];
  const markedSet = new Set(markedIndices);
  const calledSet = calledNumbers ? new Set(calledNumbers) : null;

  const isCellValid = (idx: number) => {
    if (!markedSet.has(idx)) return false;
    if (idx === 12 || board[idx] === 0) return true;
    if (calledSet) return calledSet.has(board[idx]);
    return true;
  };

  return WINNING_LINES.filter((line) => line.every(isCellValid));
}

export function getBestLineRemaining(
  markedIndices: number[],
  winPattern: WinPattern
): number {
  const markedSet = new Set(markedIndices);
  if (winPattern === 'BLACKOUT') {
    return Math.max(0, 25 - markedSet.size);
  }
  const lineMisses = WINNING_LINES.map((line) =>
    line.reduce((acc, idx) => (markedSet.has(idx) ? acc : acc + 1), 0)
  ).sort((a, b) => a - b);

  if (winPattern === 'LINE_2') {
    return (lineMisses[0] ?? 5) + (lineMisses[1] ?? 5);
  }
  return lineMisses[0] ?? 5;
}
