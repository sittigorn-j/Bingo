import React, { useState } from 'react';
import {
  Users,
  Grid3X3,
  MessageCircle,
  ArrowRight,
  QrCode,
  Monitor,
} from 'lucide-react';
import { WinPattern } from '../types/bingo';
import { getSavedPlayerName } from '../hooks/useBingoSocket';
import { QrScannerModal } from './QrScannerModal';

interface LandingViewProps {
  initialRoomCode: string;
  initialDisplayMode?: boolean;
  connected: boolean;
  onCreateRoom: (
    playerName: string,
    winPattern: WinPattern,
    drawIntervalSec: number,
    assistNumberFind: boolean,
    targetWinners: number
  ) => void;
  onJoinRoom: (roomCode: string, playerName: string) => void;
  onWatchRoom: (roomCode: string) => void;
  onNotify?: (message: string, variant?: 'error' | 'info' | 'success') => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  initialRoomCode,
  initialDisplayMode = false,
  connected,
  onCreateRoom,
  onJoinRoom,
  onWatchRoom,
  onNotify,
}) => {
  const [mode, setMode] = useState<'join' | 'create' | 'display'>(
    initialDisplayMode ? 'display' : initialRoomCode ? 'join' : 'create'
  );
  const [playerName, setPlayerName] = useState<string>(() => getSavedPlayerName());
  const [roomCode, setRoomCode] = useState<string>(initialRoomCode);
  const [winPattern, setWinPattern] = useState<WinPattern>('LINE_1');
  const [targetWinners, setTargetWinners] = useState<number>(1);
  const [drawIntervalSec, setDrawIntervalSec] = useState<number>(0);
  const [assistNumberFind, setAssistNumberFind] = useState<boolean>(false);
  const [imgError, setImgError] = useState<boolean>(false);
  const [showScanner, setShowScanner] = useState<boolean>(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'display') {
      onWatchRoom(roomCode);
      return;
    }
    const name = playerName.trim() || 'ผู้เล่น';
    if (mode === 'create') {
      onCreateRoom(
        name,
        winPattern,
        drawIntervalSec,
        assistNumberFind,
        Math.min(20, Math.max(1, targetWinners))
      );
    } else {
      onJoinRoom(roomCode, name);
    }
  };

  const handleQrDetected = (detectedCode: string) => {
    setShowScanner(false);
    setRoomCode(detectedCode);
    if (mode === 'display') {
      if (connected) {
        onNotify?.(`สแกนพบรหัสห้อง ${detectedCode} กำลังเปิดจอใหญ่...`, 'success');
        onWatchRoom(detectedCode);
      }
      return;
    }
    const trimmedName = playerName.trim();
    if (trimmedName && connected) {
      onNotify?.(`สแกนพบรหัสห้อง ${detectedCode} กำลังเข้าร่วม...`, 'success');
      onJoinRoom(detectedCode, trimmedName);
    } else {
      onNotify?.(
        `สแกนพบรหัสห้อง ${detectedCode} แล้ว กรุณากรอกชื่อเล่นและกดเข้าร่วม`,
        'success'
      );
      document.getElementById('player-name')?.focus();
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFBF2] text-slate-900">
      <header className="w-full border-b border-amber-200/70 bg-white/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="/"
            className="font-display text-lg font-extrabold tracking-tight text-emerald-700 whitespace-nowrap shrink-0"
          >
            Bingo Club
          </a>
          <nav className="hidden sm:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#how-to-play"
              className="hover:text-emerald-700 transition-colors whitespace-nowrap shrink-0"
            >
              กติกาการเล่น
            </a>
            <a
              href="#room-form"
              className="hover:text-emerald-700 transition-colors whitespace-nowrap shrink-0"
            >
              เข้าห้องเกม
            </a>
          </nav>
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'create' ? 'join' : 'create');
                document
                  .getElementById('room-form')
                  ?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0 shadow-sm"
            >
              {mode === 'create' ? 'มีรหัสห้องแล้ว' : 'สร้างห้องใหม่'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <section className="lg:col-span-7 flex flex-col bg-white rounded-3xl border border-amber-200/75 shadow-sm overflow-hidden">
            <div className="relative aspect-video lg:aspect-auto lg:flex-1 min-h-[240px] sm:min-h-[320px] w-full bg-emerald-600 overflow-hidden">
              {!imgError ? (
                <img
                  src="/src/assets/images/bingo_lounge_hero_1796265753214.jpg"
                  alt="ตารางบิงโกและลูกบอลตัวเลขบนโต๊ะสักหลาดสีเขียว"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-emerald-600 to-teal-800 text-white p-6 text-center">
                  <Grid3X3 className="w-12 h-12 mb-3 opacity-80" />
                  <p className="font-display text-xl font-bold">
                    B · I · N · G · O
                  </p>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/10 flex items-end p-5 sm:p-8">
                <div className="w-full">
                  <h1 className="text-2xl sm:text-3xl xl:text-[34px] font-bold text-white leading-tight drop-shadow-sm">
                    เล่นบิงโกกับเพื่อนแบบเรียลไทม์
                  </h1>
                  <p className="mt-2.5 text-sm sm:text-base text-white/95 leading-relaxed">
                    <span className="block">
                      ผ่านมือถือทุกเครื่อง หัวหน้าห้องเป็นผู้กดสุ่มเลขเพียงคนเดียว
                    </span>
                    <span className="block">
                      ส่วนผู้เข้าร่วมรับกระดาน 5×5 อัตโนมัติ พร้อมแชทกลุ่ม
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <div
              id="how-to-play"
              className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-t border-slate-200 bg-white shrink-0"
            >
              <div className="p-5 flex items-start gap-3">
                <Grid3X3 className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    สุ่มกระดานได้ 3 ครั้ง
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    ผู้เข้าร่วมได้กระดานสุ่มอัตโนมัติ และขอเปลี่ยนกระดานใหม่ได้สูงสุด 3 ครั้งต่อเกม
                  </p>
                </div>
              </div>

              <div className="p-5 flex items-start gap-3">
                <Users className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    หัวหน้าห้องคุมการสุ่ม
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    แยกมุมมองหัวหน้าห้องสำหรับกดสุ่มเลขเพียงคนเดียว รองรับผู้เล่น 200+ คน
                  </p>
                </div>
              </div>

              <div className="p-5 flex items-start gap-3">
                <MessageCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    แชทกลุ่มในห้องเกม
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    ส่งข้อความหรือปุ่มตอบด่วนคุยกับเพื่อนระหว่างรอเลขที่ต้องการ
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section
            id="room-form"
            className="lg:col-span-5 bg-white rounded-3xl border border-amber-200/75 shadow-sm p-5 sm:p-7 flex flex-col justify-center"
          >
            <div className="flex items-center justify-between gap-4 mb-5">
              <h2 className="text-xl font-bold text-slate-900">
                {mode === 'create'
                  ? 'เปิดห้อง (มุมมองหัวหน้าห้อง)'
                  : mode === 'display'
                  ? 'โหมดสะท้อนขึ้นจอใหญ่'
                  : 'เข้าร่วมเล่นด้วยรหัส'}
              </h2>
              <span className="text-xs text-slate-500 whitespace-nowrap">
                {connected ? 'พร้อมเชื่อมต่อ' : 'กำลังเชื่อมต่อ...'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => setMode('create')}
                className={`min-h-[44px] px-2 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'create'
                    ? 'bg-white text-[#059669] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                หัวหน้าห้อง
              </button>
              <button
                type="button"
                onClick={() => setMode('join')}
                className={`min-h-[44px] px-2 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'join'
                    ? 'bg-white text-[#059669] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ผู้เล่น
              </button>
              <button
                type="button"
                onClick={() => setMode('display')}
                className={`min-h-[44px] px-2 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap flex items-center justify-center gap-1 ${
                  mode === 'display'
                    ? 'bg-white text-[#059669] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Monitor className="w-3.5 h-3.5 shrink-0" />
                <span>จอใหญ่</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {mode !== 'display' && (
                <div>
                  <label
                    htmlFor="player-name"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    ชื่อเล่นของคุณ
                  </label>
                  <input
                    id="player-name"
                    type="text"
                    maxLength={20}
                    required
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="เช่น มินท์, ต้น, แนน"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#059669] focus:border-transparent"
                  />
                </div>
              )}

              {mode === 'display' && (
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  สำหรับเปิดบนทีวีหรือโปรเจคเตอร์ในห้องประชุม เพื่อแสดงเลขที่สุ่ม ตาราง 1–75 และ QR Code เข้าห้องแบบเต็มจอโดยไม่นับรวมเป็นผู้เล่น
                </p>
              )}

              {mode === 'join' || mode === 'display' ? (
                <div>
                  <label
                    htmlFor="room-code"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    รหัสห้อง (5 ตัวอักษร) หรือสแกน QR Code
                  </label>
                  <div className="flex items-stretch gap-2">
                    <input
                      id="room-code"
                      type="text"
                      maxLength={8}
                      required
                      value={roomCode}
                      onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                      placeholder="เช่น K7M9P"
                      className="flex-1 min-w-0 min-h-[52px] px-4 rounded-xl border border-slate-300 bg-white font-mono text-xl font-bold tracking-widest uppercase text-center text-slate-900 placeholder:text-slate-400 placeholder:font-sans placeholder:text-sm placeholder:tracking-normal placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#059669] focus:border-transparent"
                    />
                    <button
                      type="button"
                      onClick={() => setShowScanner(true)}
                      className="min-h-[52px] px-4 rounded-xl border border-[#059669] bg-emerald-50 hover:bg-emerald-100 text-[#059669] text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
                    >
                      <QrCode className="w-5 h-5" />
                      <span>สแกน QR</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <span className="block text-sm font-medium text-slate-800 mb-2">
                      เงื่อนไขชนะบิงโก
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'LINE_1', label: '1 แถว' },
                          { id: 'LINE_2', label: '2 แถว' },
                          { id: 'BLACKOUT', label: 'เต็มกระดาน' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setWinPattern(opt.id)}
                          className={`min-h-[44px] px-2 py-2 rounded-xl border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                            winPattern === opt.id
                              ? 'border-[#059669] bg-[#059669] text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-sm font-medium text-slate-800 mb-2">
                      จำนวนผู้ชนะบิงโกต่อรอบ
                    </span>
                    <div className="grid grid-cols-4 gap-2">
                      {[1, 2, 3].map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => setTargetWinners(count)}
                          className={`min-h-[44px] px-2 py-2 rounded-xl border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                            targetWinners === count
                              ? 'border-[#059669] bg-[#059669] text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {count} คน
                        </button>
                      ))}
                      <div className="relative">
                        <input
                          type="number"
                          min={1}
                          max={20}
                          aria-label="ระบุจำนวนผู้ชนะเอง"
                          value={targetWinners}
                          onChange={(e) => {
                            const v = Math.floor(Number(e.target.value));
                            if (Number.isFinite(v)) {
                              setTargetWinners(Math.min(20, Math.max(1, v)));
                            }
                          }}
                          className={`w-full min-h-[44px] px-2 pr-7 rounded-xl border text-xs sm:text-sm font-semibold text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-[#059669] ${
                            targetWinners > 3
                              ? 'border-[#059669] bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-slate-50 text-slate-800'
                          }`}
                        />
                        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-slate-500">
                          คน
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <span className="block text-sm font-medium text-slate-800 mb-2">
                      รูปแบบการสุ่มตัวเลข
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { val: 0, label: 'กดสุ่มเอง' },
                        { val: 5, label: 'ทุก 5 วิ' },
                        { val: 8, label: 'ทุก 8 วิ' },
                        { val: 12, label: 'ทุก 12 วิ' },
                      ].map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => setDrawIntervalSec(opt.val)}
                          className={`min-h-[44px] px-2 py-2 rounded-xl border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                            drawIntervalSec === opt.val
                              ? 'border-[#059669] bg-[#059669] text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-sm font-medium text-slate-800 mb-2">
                      การช่วยหาเลขบนกระดานผู้เล่น
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setAssistNumberFind(false)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                          !assistNumberFind
                            ? 'border-[#059669] bg-[#059669] text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        ปิด (หาเลขเอง ลุ้นสนุก)
                      </button>
                      <button
                        type="button"
                        onClick={() => setAssistNumberFind(true)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                          assistNumberFind
                            ? 'border-[#059669] bg-[#059669] text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        เปิด (มีไฮไลต์ช่วยหา)
                      </button>
                    </div>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={!connected}
                className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-semibold text-base flex items-center justify-center gap-2 transition-colors shadow-sm active:scale-[0.99] whitespace-nowrap"
              >
                <span>
                  {mode === 'create'
                    ? 'สร้างห้องในฐานะหัวหน้าห้อง'
                    : mode === 'display'
                    ? 'เปิดโหมดสะท้อนขึ้นจอใหญ่'
                    : 'เข้าร่วมห้องและรับกระดาน'}
                </span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </form>
          </section>
        </div>
      </main>

      {showScanner && (
        <QrScannerModal
          onDetected={handleQrDetected}
          onClose={() => setShowScanner(false)}
        />
      )}
    </div>
  );
};
