import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Crown, Sparkles } from 'lucide-react';
import { soundFx } from '../utils/sound';

interface GameStartCountdownModalProps {
  round: number;
  onClose: () => void;
}

export const GameStartCountdownModal: React.FC<GameStartCountdownModalProps> = ({
  round,
  onClose,
}) => {
  const [step, setStep] = useState<number>(3); // 3 -> 2 -> 1 -> 0 (เริ่ม!)

  useEffect(() => {
    // Initial sound for 3
    soundFx.playCountdownTick(3);

    const t1 = window.setTimeout(() => {
      setStep(2);
      soundFx.playCountdownTick(2);
    }, 1000);

    const t2 = window.setTimeout(() => {
      setStep(1);
      soundFx.playCountdownTick(1);
    }, 2000);

    const t3 = window.setTimeout(() => {
      setStep(0);
      soundFx.playCountdownStart();
    }, 3000);

    // Disappear 1 second after "เริ่ม!" appears
    const t4 = window.setTimeout(() => {
      onClose();
    }, 4000);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`เริ่มเกมรอบที่ ${round}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-hidden pointer-events-none"
    >
      {/* Dark Luxury Emerald Glass Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.3 }}
        className="fixed inset-0 bg-[#02140D]/80 backdrop-blur-md pointer-events-auto"
      />

      {/* Ambient Gold & Emerald Radial Halo */}
      <div
        aria-hidden="true"
        className="absolute w-[440px] h-[440px] rounded-full bg-gradient-to-tr from-emerald-500/25 via-amber-400/30 to-amber-300/20 blur-3xl pointer-events-none"
      />

      {/* Floating Emerald-Gold Modal Card */}
      <motion.div
        initial={{ scale: 0.65, opacity: 0, y: 28 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: -20 }}
        transition={{ type: 'spring', stiffness: 280, damping: 22 }}
        className="relative z-20 w-full max-w-sm sm:max-w-md rounded-[36px] bg-gradient-to-b from-[#0A3326] via-[#05241B] to-[#02150E] border-2 border-amber-300/80 shadow-[0_25px_80px_rgba(0,0,0,0.8),0_0_60px_rgba(251,191,36,0.4),inset_0_1px_2px_rgba(255,255,255,0.3)] text-white p-7 sm:p-10 flex flex-col items-center text-center pointer-events-auto my-auto"
      >
        {/* Decorative Top Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-400/15 border border-amber-300/45 text-amber-300 text-xs sm:text-sm font-extrabold tracking-widest uppercase mb-5 shadow-sm">
          <Crown className="w-4 h-4 text-amber-300" />
          <span>รอบที่ {round} กำลังจะเริ่ม</span>
        </div>

        {/* Central Circular Gilded Ring */}
        <div className="relative my-2">
          {/* Rotating dashed gold aura */}
          <div
            aria-hidden="true"
            className="absolute -inset-3.5 rounded-full border border-amber-300/35 border-dashed animate-[spin_12s_linear_infinite]"
          />

          {/* Floating Sparkle Icons */}
          <Sparkles
            aria-hidden="true"
            className="absolute -top-3 -right-2 w-7 h-7 text-amber-300 animate-pulse drop-shadow-[0_0_10px_rgba(251,191,36,0.8)]"
          />
          <Sparkles
            aria-hidden="true"
            className="absolute -bottom-2 -left-2 w-6 h-6 text-emerald-300 animate-pulse delay-200 drop-shadow-[0_0_8px_rgba(110,231,183,0.7)]"
          />

          <div className="w-40 h-40 sm:w-52 sm:h-52 rounded-full border-4 border-amber-300/85 bg-gradient-to-br from-emerald-800/85 via-teal-900/90 to-[#02160F] flex items-center justify-center shadow-[0_0_45px_rgba(251,191,36,0.5),inset_0_0_30px_rgba(251,191,36,0.25)]">
            <AnimatePresence mode="wait">
              {step > 0 ? (
                <motion.div
                  key={step}
                  initial={{ scale: 0.35, opacity: 0, y: 12 }}
                  animate={{ scale: [0.4, 1.18, 1], opacity: 1, y: 0 }}
                  exit={{ scale: 1.25, opacity: 0 }}
                  transition={{ duration: 0.35, ease: 'easeOut' }}
                  className="font-display font-black text-8xl sm:text-9xl leading-none tracking-tight bg-gradient-to-b from-amber-100 via-amber-300 to-amber-500 bg-clip-text text-transparent drop-shadow-[0_4px_28px_rgba(251,191,36,0.75)] select-none tabular-nums"
                >
                  {step}
                </motion.div>
              ) : (
                <motion.div
                  key="start-label"
                  initial={{ scale: 0.25, opacity: 0 }}
                  animate={{ scale: [0.35, 1.25, 1], opacity: 1 }}
                  exit={{ scale: 1.1, opacity: 0 }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                  className="flex flex-col items-center justify-center select-none"
                >
                  <span className="font-display font-black text-5xl sm:text-7xl tracking-wider bg-gradient-to-r from-amber-100 via-amber-300 to-yellow-300 bg-clip-text text-transparent drop-shadow-[0_6px_32px_rgba(251,191,36,0.9)]">
                    เริ่ม!
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Motivational Subtext */}
        <div className="mt-5 min-h-[30px] flex items-center justify-center">
          <AnimatePresence mode="wait">
            {step > 0 ? (
              <motion.p
                key="sub-prep"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="text-xs sm:text-sm font-semibold text-emerald-100/85"
              >
                เตรียมพร้อมกาตัวเลขบนกระดานของคุณ...
              </motion.p>
            ) : (
              <motion.p
                key="sub-start"
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="text-sm sm:text-base font-extrabold text-amber-300 drop-shadow-[0_0_12px_rgba(251,191,36,0.6)]"
              >
                ขอให้โชคดี คว้า BINGO!
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
};
