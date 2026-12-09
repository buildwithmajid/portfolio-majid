import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export default function OpeningCurtain() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 520);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-50 pointer-events-none bg-[#0B0D0E] flex items-center justify-center"
        >
          <motion.div
            initial={{ opacity: 0.5, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.03 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center gap-2"
          >
            <div className="h-12 w-12 rounded-full border border-[#C5A267]/50 flex items-center justify-center font-editorial text-2xl text-[#DEC088]">
              M
            </div>
            <span className="font-mono-tech text-[10px] tracking-[0.28em] uppercase text-[#9FA4A8]">
              M · A · M
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
