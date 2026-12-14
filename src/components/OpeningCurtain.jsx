import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useProgress } from '@react-three/drei';
import { detectDeviceTier } from '../lib/deviceTier';

export default function OpeningCurtain() {
  const { progress, active } = useProgress();
  const [visible, setVisible] = useState(() => !detectDeviceTier().reducedMotion);
  const [displayPct, setDisplayPct] = useState(0);

  // Smoothly climb display counter and guarantee release within 1.35s max (never stalls at 95%)
  useEffect(() => {
    if (!visible) return undefined;
    const target = active ? Math.min(98, Math.round(progress)) : 100;
    setDisplayPct((prev) => Math.max(prev, target));

    if (!active && progress >= 100) {
      const fastRelease = window.setTimeout(() => setVisible(false), 320);
      return () => window.clearTimeout(fastRelease);
    }
    return undefined;
  }, [active, progress, visible]);

  useEffect(() => {
    if (!visible) return undefined;
    const minRelease = window.setTimeout(() => {
      setDisplayPct(100);
    }, 680);
    const hardCap = window.setTimeout(() => {
      setVisible(false);
    }, 1350);
    return () => {
      window.clearTimeout(minRelease);
      window.clearTimeout(hardCap);
    };
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          aria-hidden="true"
          initial={{ clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 }}
          exit={{ clipPath: 'inset(0% 0% 100% 0%)', opacity: 0.96 }}
          transition={{ duration: 0.72, ease: [0.76, 0, 0.24, 1] }}
          className="fixed inset-0 z-50 pointer-events-none bg-[#06070a] flex flex-col items-center justify-center"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, y: -18 }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center gap-4"
          >
            <span className="font-editorial text-2xl sm:text-3xl tracking-[0.26em] text-[#F2F0EB] uppercase">
              M · A · M
            </span>
            <div className="w-40 h-px bg-white/12 overflow-hidden">
              <div
                className="h-full bg-[#D9A464] transition-[width] duration-300 ease-out"
                style={{ width: `${Math.max(12, displayPct)}%` }}
              />
            </div>
            <span className="font-mono-tech text-[10px] tracking-[0.24em] text-[#939AA4]">
              {String(displayPct).padStart(2, '0')} / 100
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
