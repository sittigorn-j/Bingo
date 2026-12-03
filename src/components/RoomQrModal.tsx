import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Copy, Check, X, Monitor } from 'lucide-react';

interface RoomQrModalProps {
  roomCode: string;
  shareUrl: string;
  displayUrl: string;
  copied: boolean;
  copiedDisplay: boolean;
  onCopyLink: () => void;
  onCopyDisplayLink: () => void;
  onOpenBigScreen: () => void;
  onClose: () => void;
}

export const RoomQrModal: React.FC<RoomQrModalProps> = ({
  roomCode,
  shareUrl,
  displayUrl,
  copied,
  copiedDisplay,
  onCopyLink,
  onCopyDisplayLink,
  onOpenBigScreen,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              สแกน QR Code เพื่อเข้าห้อง
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ใช้กล้องมือถือหรือปุ่มสแกน QR ในหน้าเข้าร่วมห้อง
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง QR Code"
            className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col items-center py-4">
          <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm">
            <QRCodeSVG
              value={shareUrl}
              size={224}
              level="M"
              bgColor="#FFFFFF"
              fgColor="#0F172A"
            />
          </div>

          <div className="mt-4 text-center">
            <p className="text-xs text-slate-500">รหัสห้อง</p>
            <p className="font-mono text-3xl font-bold tracking-[0.22em] text-emerald-700 mt-0.5">
              {roomCode}
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onCopyLink}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" />
                <span>คัดลอกลิงก์เชิญเพื่อนแล้ว</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>คัดลอกลิงก์เชิญผู้เล่นเข้าห้อง</span>
              </>
            )}
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenBigScreen}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Monitor className="w-4 h-4 text-emerald-600" />
              <span>ขึ้นจอใหญ่บนเครื่องนี้</span>
            </button>
            <button
              type="button"
              onClick={onCopyDisplayLink}
              title={displayUrl}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              {copiedDisplay ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>คัดลอกลิงก์จอใหญ่แล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-slate-600" />
                  <span>ลิงก์เปิดบนจอโปรเจคเตอร์</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
