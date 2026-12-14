import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { detectDeviceTier } from '../lib/deviceTier';

export default function OpeningCurtain() {
  const [visible, setVisible] = useState(() => !detectDeviceTier().reducedMotion);

  useEffect(() => {
    if (!visible) return undefined;
    const timer = window.setTimeout(() => setVisible(false), 540);
    return () => window.clearTimeout(timer);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          aria-hidden="true"
          initial={{ clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 }}
          exit={{ clipPath: 'inset(0% 0% 100% 0%)', opacity: 0.96 }}
          transition={{ duration: 0.68, ease: [0.76, 0, 0.24, 1] }}
          className="fixed inset-0 z-50 pointer-events-none bg-[#060708] flex flex-col items-center justify-center"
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
            <div className="w-32 h-px bg-white/10 overflow-hidden">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '0%' }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="h-full w-full bg-[#D9A464]"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
