import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, Send } from 'lucide-react';
import { ChatMessage } from '../types/bingo';

interface GroupChatProps {
  messages: ChatMessage[];
  currentPlayerId: string;
  onSendMessage: (text: string) => void;
}

const QUICK_REPLIES = [
  'ใกล้บิงโกแล้ว!',
  'ขอเลขนี้หน่อย',
  '555+',
  'ยินดีด้วย!',
  'รออีกตัวเดียว',
];

export const GroupChat: React.FC<GroupChatProps> = ({
  messages,
  currentPlayerId,
  onSendMessage,
}) => {
  const [text, setText] = useState('');
  const [isNearBottom, setIsNearBottom] = useState(true);
  const [hasNewBelow, setHasNewBelow] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el || el.clientHeight === 0) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distanceFromBottom < 80;
    setIsNearBottom(near);
    if (near) {
      setHasNewBelow(false);
    }
  };

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (isNearBottom) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      setHasNewBelow(false);
    } else if (messages.length > 0) {
      setHasNewBelow(true);
    }
  }, [messages.length, isNearBottom]);

  const scrollToBottom = () => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
    setHasNewBelow(false);
    setIsNearBottom(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setText('');
    setIsNearBottom(true);
  };

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-160px)] min-h-[380px] max-h-[520px] lg:h-[520px] bg-white rounded-3xl border border-slate-200 overflow-hidden">
      <div className="shrink-0 px-4 py-3 border-b border-slate-200/80 flex items-center justify-between bg-white">
        <h2 className="text-sm font-bold text-slate-900">แชทกลุ่มในห้อง</h2>
        <span className="text-xs text-slate-500 tabular-nums">
          {messages.filter((m) => m.type === 'user').length} ข้อความล่าสุด
        </span>
      </div>

      <div className="relative flex-1 min-h-0 overflow-hidden">
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="absolute inset-0 overflow-y-auto overscroll-contain p-4 space-y-3 bg-[#FFFDF8]"
        >
          {messages.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              เริ่มทักทายเพื่อนในห้องได้เลย
            </div>
          ) : (
            messages.map((msg) => {
              if (msg.type === 'system') {
                return (
                  <div
                    key={msg.id}
                    className="text-center text-xs text-slate-500 py-1 px-2"
                  >
                    {msg.text}
                  </div>
                );
              }

              const isMine = msg.playerId === currentPlayerId;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    isMine ? 'items-end' : 'items-start'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1 text-[11px] text-slate-500">
                    <span className="font-medium text-slate-700">
                      {isMine ? 'คุณ' : msg.playerName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatTime(msg.timestamp)}
                    </span>
                  </div>
                  <div
                    className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed break-words ${
                      isMine
                        ? 'bg-emerald-600 text-white rounded-tr-sm shadow-sm'
                        : 'bg-white border border-slate-200 text-slate-900 rounded-tl-sm'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {hasNewBelow && (
          <button
            type="button"
            onClick={scrollToBottom}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-md flex items-center gap-1.5 whitespace-nowrap"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            <span>ข้อความใหม่</span>
          </button>
        )}
      </div>

      <div className="shrink-0 px-3 pt-2 pb-1.5 border-t border-slate-200/80 bg-white flex items-center gap-1.5 overflow-x-auto">
        {QUICK_REPLIES.map((phrase) => (
          <button
            key={phrase}
            type="button"
            onClick={() => onSendMessage(phrase)}
            className="min-h-[36px] px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
          >
            {phrase}
          </button>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        className="shrink-0 p-3 bg-white flex items-center gap-2 border-t border-slate-100"
      >
        <input
          type="text"
          maxLength={280}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="พิมพ์ข้อความคุยกับเพื่อน..."
          className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
        />
        <button
          type="submit"
          aria-label="ส่งข้อความ"
          disabled={!text.trim()}
          className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white flex items-center justify-center transition-colors shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
