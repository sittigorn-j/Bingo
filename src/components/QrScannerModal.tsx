import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, ImageUp, X } from 'lucide-react';
import { soundFx } from '../utils/sound';

interface QrScannerModalProps {
  onDetected: (roomCode: string) => void;
  onClose: () => void;
}

function extractRoomCode(rawText: string): string | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const param = parsed.searchParams.get('room');
    if (param && /^[A-Z0-9]{4,8}$/i.test(param.trim())) {
      return param.trim().toUpperCase();
    }
  } catch {
    // not a full URL
  }

  const queryMatch = trimmed.match(/room=([A-Z0-9]{4,8})/i);
  if (queryMatch?.[1]) {
    return queryMatch[1].toUpperCase();
  }

  if (/^[A-Z0-9]{4,8}$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }

  return null;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  onDetected,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState<boolean>(false);
  const [scanHint, setScanHint] = useState<string>(
    'เล็งกล้องไปที่ QR Code ของห้องที่ต้องการเข้าร่วม'
  );

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;
    let rafId = 0;
    let lastScanAt = 0;

    const stopStream = () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
        stream = null;
      }
    };

    const tick = (now: number) => {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (
        video &&
        canvas &&
        video.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA &&
        now - lastScanAt >= 110
      ) {
        lastScanAt = now;
        const w = video.videoWidth;
        const h = video.videoHeight;
        if (w > 0 && h > 0) {
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, w, h);
            const imgData = ctx.getImageData(0, 0, w, h);
            const result = jsQR(imgData.data, w, h, {
              inversionAttempts: 'dontInvert',
            });
            if (result?.data) {
              const code = extractRoomCode(result.data);
              if (code) {
                cancelled = true;
                stopStream();
                soundFx.playDaub();
                onDetected(code);
                return;
              } else {
                setScanHint('พบ QR Code แต่ไม่ใช่ลิงก์หรือรหัสห้อง Bingo Club');
              }
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'เบราว์เซอร์นี้ไม่รองรับการเปิดกล้องโดยตรง สามารถเลือกรูปภาพ QR Code ด้านล่างแทนได้'
        );
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });

        if (cancelled) {
          stopStream();
          return;
        }

        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play();
          setCameraReady(true);
          rafId = requestAnimationFrame(tick);
        }
      } catch {
        if (!cancelled) {
          setCameraError(
            'ไม่สามารถเปิดกล้องได้ (กรุณาอนุญาตสิทธิ์กล้อง หรือใช้ปุ่มเลือกรูปภาพด้านล่าง)'
          );
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [onDetected]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current || document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, img.width, img.height);
        const result = jsQR(imgData.data, img.width, img.height, {
          inversionAttempts: 'attemptBoth',
        });

        if (result?.data) {
          const code = extractRoomCode(result.data);
          if (code) {
            soundFx.playDaub();
            onDetected(code);
            return;
          }
        }
        setScanHint('ไม่พบรหัสห้อง Bingo Club ในรูปภาพนี้ ลองถ่ายใหม่อีกครั้ง');
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              สแกน QR Code เข้าห้อง
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{scanHint}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดกล้องสแกน"
            className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative aspect-square w-full max-w-[300px] mx-auto rounded-2xl overflow-hidden bg-slate-950 flex items-center justify-center">
          {cameraError ? (
            <div className="p-6 text-center text-white/90 space-y-3">
              <Camera className="w-10 h-10 mx-auto text-slate-400" />
              <p className="text-xs leading-relaxed text-slate-300">
                {cameraError}
              </p>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {!cameraReady && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70 text-white text-xs font-medium">
                  กำลังเปิดกล้อง...
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-48 h-48 rounded-2xl border-2 border-emerald-400/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
              </div>
            </>
          )}
        </div>

        <canvas ref={canvasRef} className="hidden" />

        <div className="mt-5 space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleImageUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <ImageUp className="w-4 h-4 text-[#059669]" />
            <span>เลือกรูปภาพ / ถ่ายรูป QR Code</span>
          </button>
        </div>
      </div>
    </div>
  );
};
