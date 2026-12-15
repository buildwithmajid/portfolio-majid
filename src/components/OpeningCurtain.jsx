import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useProgress } from '@react-three/drei';
import { useTheme } from '../context/ThemeContext';

export default function OpeningCurtain() {
  const { progress, active } = useProgress();
  const { isLight } = useTheme();
  const [visible, setVisible] = useState(true);
  const [displayPct, setDisplayPct] = useState(0);

  // Fast shutter lift (~0.55s-0.9s max) so the Hybrid Agent Blueprint Hero Sweep takes center stage immediately
  useEffect(() => {
    if (!visible) return undefined;
    const target = active ? Math.min(98, Math.round(progress)) : 100;
    setDisplayPct((prev) => Math.max(prev, target));

    if (!active && progress >= 100) {
      const fastRelease = window.setTimeout(() => setVisible(false), 180);
      return () => window.clearTimeout(fastRelease);
    }
    return undefined;
  }, [active, progress, visible]);

  useEffect(() => {
    if (!visible) return undefined;
    const minRelease = window.setTimeout(() => {
      setDisplayPct(100);
    }, 360);
    const hardCap = window.setTimeout(() => {
      setVisible(false);
    }, 820);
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
          transition={{ duration: 0.56, ease: [0.76, 0, 0.24, 1] }}
          className="fixed inset-0 z-50 pointer-events-none flex flex-col items-center justify-center"
          style={{ backgroundColor: isLight ? '#EFECE6' : '#060708' }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center gap-3.5"
          >
            <span
              className="font-editorial text-2xl sm:text-3xl tracking-[0.26em] uppercase"
              style={{ color: isLight ? '#111316' : '#F2F0EB' }}
            >
              M · A · M
            </span>
            <div
              className="w-36 h-px overflow-hidden"
              style={{ backgroundColor: isLight ? 'rgba(17,19,22,0.14)' : 'rgba(255,255,255,0.12)' }}
            >
              <div
                className="h-full transition-[width] duration-250 ease-out"
                style={{
                  width: `${Math.max(18, displayPct)}%`,
                  backgroundColor: isLight ? '#8E6733' : '#D9A464',
                }}
              />
            </div>
            <span
              className="font-mono-tech text-[10px] tracking-[0.24em]"
              style={{ color: isLight ? '#525963' : '#939AA4' }}
            >
              {String(displayPct).padStart(2, '0')} / 100
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
