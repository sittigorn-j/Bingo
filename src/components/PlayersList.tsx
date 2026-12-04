import React, { useMemo, useState } from 'react';
import { Crown, Search, Trophy } from 'lucide-react';
import {
  GameStatus,
  PlayerPublic,
  WinnerInfo,
  formatRankMedal,
} from '../types/bingo';

interface PlayersListProps {
  players: PlayerPublic[];
  currentPlayerId: string;
  status: GameStatus;
  winners?: WinnerInfo[];
  hostPlays?: boolean;
}

const PAGE_SIZE = 30;

export const PlayersList: React.FC<PlayersListProps> = ({
  players,
  currentPlayerId,
  status,
  winners = [],
  hostPlays = false,
}) => {
  const [query, setQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  const participantPlayers = useMemo(
    () =>
      players.filter(
        (p) => p.role === 'PLAYER' || (p.role === 'HOST' && hostPlays)
      ),
    [players, hostPlays]
  );

  const onlineCount = useMemo(
    () => players.filter((p) => p.connected).length,
    [players]
  );

  const oneAwayCount = useMemo(
    () =>
      status === 'PLAYING' || status === 'PAUSED'
        ? participantPlayers.filter(
            (p) => p.connected && p.bestLineRemaining === 1
          ).length
        : 0,
    [participantPlayers, status]
  );

  const filteredPlayers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...players].sort((a, b) => {
      if (a.isHost !== b.isHost) return a.isHost ? -1 : 1;
      if (a.id === currentPlayerId) return -1;
      if (b.id === currentPlayerId) return 1;
      if (a.connected !== b.connected) return a.connected ? -1 : 1;
      if (a.bestLineRemaining !== b.bestLineRemaining) {
        return a.bestLineRemaining - b.bestLineRemaining;
      }
      return b.wins - a.wins;
    });

    if (!q) return sorted;
    return sorted.filter((p) => p.name.toLowerCase().includes(q));
  }, [players, currentPlayerId, query]);

  const displayedPlayers = filteredPlayers.slice(0, visibleLimit);
  const remainingCount = Math.max(0, filteredPlayers.length - displayedPlayers.length);

  return (
    <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200/80 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">ผู้คนในห้อง</h2>
          {oneAwayCount > 0 && (
            <p className="text-[11px] font-semibold text-amber-700 tabular-nums mt-0.5">
              ผู้เข้าร่วม {oneAwayCount} คน เหลืออีก 1 ช่องบิงโก!
            </p>
          )}
        </div>
        <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
          ผู้เข้าร่วม {participantPlayers.length} คน · {onlineCount} ออนไลน์
        </span>
      </div>

      {players.length > 12 && (
        <div className="px-3 py-2.5 border-b border-slate-100 bg-slate-50/70">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleLimit(PAGE_SIZE);
              }}
              placeholder={`ค้นหาจาก ${players.length} คน...`}
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
        </div>
      )}

      {displayedPlayers.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs text-slate-500">
          ไม่พบผู้เล่นชื่อ "{query}"
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
          {displayedPlayers.map((player) => {
            const isMe = player.id === currentPlayerId;
            const isHostRole = player.role === 'HOST';
            const canParticipate = !isHostRole || hostPlays;
            const roundWin = winners.find((w) => w.playerId === player.id);
            const isOneAway =
              canParticipate &&
              !roundWin &&
              (status === 'PLAYING' || status === 'PAUSED') &&
              player.bestLineRemaining === 1;

            return (
              <li
                key={player.id}
                className="px-4 py-3 flex items-center justify-between gap-3 min-h-[54px]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl font-display font-bold text-sm flex items-center justify-center shrink-0 ${
                      isHostRole
                        ? 'bg-amber-400 text-slate-950'
                        : isMe
                        ? 'bg-emerald-600 text-white'
                        : 'bg-blue-50 text-blue-700'
                    }`}
                  >
                    {player.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {player.name}
                        {isMe ? ' (คุณ)' : ''}
                      </span>
                      {isHostRole && (
                        <Crown
                          className="w-3.5 h-3.5 text-amber-600 shrink-0"
                          aria-label="หัวหน้าห้อง"
                        />
                      )}
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {isHostRole
                        ? hostPlays
                          ? 'หัวหน้าห้อง (ร่วมลุ้นด้วย)'
                          : 'หัวหน้าห้อง (ผู้สุ่มเลข)'
                        : 'ผู้เข้าร่วม'}
                      <span aria-hidden="true"> · </span>
                      <span>
                        {player.connected ? 'ออนไลน์' : 'หลุดการเชื่อมต่อ'}
                      </span>
                      {canParticipate && status !== 'LOBBY' && (
                        <>
                          <span aria-hidden="true"> · </span>
                          {roundWin ? (
                            <span className="text-amber-700 font-bold">
                              {formatRankMedal(roundWin.rank)} บิงโกอันดับ{' '}
                              {roundWin.rank}
                            </span>
                          ) : (
                            <span
                              className={
                                isOneAway ? 'text-amber-700 font-semibold' : ''
                              }
                            >
                              {player.bestLineRemaining === 0
                                ? 'ครบเงื่อนไขแล้ว'
                                : `เหลือ ${player.bestLineRemaining} ช่อง`}
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {canParticipate && (roundWin || player.wins > 0) && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {roundWin && (
                      <span className="px-2 py-0.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold">
                        {formatRankMedal(roundWin.rank)} #{roundWin.rank}
                      </span>
                    )}
                    {player.wins > 0 && (
                      <div className="flex items-center gap-1 text-xs font-semibold text-amber-700 tabular-nums">
                        <Trophy className="w-3.5 h-3.5" />
                        <span>{player.wins}</span>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {remainingCount > 0 && (
        <div className="p-3 border-t border-slate-100 bg-slate-50/50">
          <button
            type="button"
            onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
            className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors tabular-nums"
          >
            แสดงเพิ่มอีก {Math.min(PAGE_SIZE, remainingCount)} คน (เหลือ{' '}
            {remainingCount} คน)
          </button>
        </div>
      )}
    </div>
  );
};
