import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useProgress } from '@react-three/drei';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';

const RING_RADIUS = 88;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export default function OpeningCurtain() {
  const { progress, active } = useProgress();
  const { isLight } = useTheme();
  const { lang } = useLanguage();
  const uid = useId().replace(/:/g, '');

  const [visible, setVisible] = useState(true);
  const [displayPct, setDisplayPct] = useState(0);
  const [locked, setLocked] = useState(false);

  const progressRef = useRef(0);
  const activeRef = useRef(true);
  progressRef.current = progress;
  activeRef.current = active;

  // Smooth 60fps calibrated counter (~1.05s crisp cinematic duration, hard-capped at 1.35s)
  useEffect(() => {
    if (!visible) return undefined;

    const start = performance.now();
    const minDuration = 980;
    const hardCapMs = 1350;
    let rafId = 0;
    let exitTimer = 0;
    let done = false;

    const tick = (now) => {
      if (done) return;
      const elapsed = now - start;
      const timeEase = 1 - Math.pow(1 - Math.min(1, elapsed / minDuration), 2.4);
      const assetCap =
        activeRef.current && elapsed < hardCapMs
          ? Math.max(progressRef.current, timeEase * 92)
          : 100;

      const pct = Math.min(100, Math.round(Math.min(timeEase * 100, assetCap)));
      setDisplayPct((prev) => (pct > prev ? pct : prev));

      if ((elapsed >= minDuration && (!activeRef.current || progressRef.current >= 100)) || elapsed >= hardCapMs) {
        done = true;
        setDisplayPct(100);
        setLocked(true);
        exitTimer = window.setTimeout(() => setVisible(false), 170);
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      done = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(exitTimer);
    };
  }, [visible]);

  const statusText = useMemo(() => {
    if (lang === 'id') {
      if (displayPct < 36) return 'KALIBRASI PANGGUNG 3D';
      if (displayPct < 78) return 'MENYELARASKAN OPTIK STUDIO';
      return 'STAGE TERKUNCI · SIAP';
    }
    if (displayPct < 36) return 'CALIBRATING 3D STAGE';
    if (displayPct < 78) return 'ALIGNING STUDIO OPTICS';
    return 'STAGE LOCKED · READY';
  }, [displayPct, lang]);

  // Precompute 36 crisp engraved lens degree ticks around outer bezel
  const ticks = useMemo(() => {
    return Array.from({ length: 36 }, (_, i) => {
      const deg = i * 10;
      const rad = (deg * Math.PI) / 180;
      const major = i % 9 === 0;
      const mid = i % 3 === 0;
      const rInner = major ? 102 : mid ? 105 : 107.5;
      const rOuter = 112;
      return {
        key: i,
        major,
        x1: 130 + Math.cos(rad) * rInner,
        y1: 130 + Math.sin(rad) * rInner,
        x2: 130 + Math.cos(rad) * rOuter,
        y2: 130 + Math.sin(rad) * rOuter,
      };
    });
  }, []);

  const strokeOffset = RING_CIRCUMFERENCE * (1 - displayPct / 100);

  const bladeBg = isLight ? '#EFECE6' : '#060708';
  const inkPrimary = isLight ? '#111316' : '#F2F0EB';
  const inkMuted = isLight ? '#525963' : '#8A919C';
  const accent = isLight ? '#8E6733' : '#D9A464';
  const accentSoft = isLight ? '#A97B3E' : '#F3D2A2';
  const hairline = isLight ? 'rgba(17, 19, 22, 0.14)' : 'rgba(242, 240, 235, 0.14)';

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 1 }}
          exit={{ opacity: 1 }}
          transition={{ duration: 0.62 }}
          className="fixed inset-0 z-50 pointer-events-none select-none overflow-hidden"
        >
          {/* ================= TOP STUDIO SHUTTER BLADE ================= */}
          <motion.div
            initial={{ y: '0%' }}
            exit={{ y: '-102%' }}
            transition={{ duration: 0.62, ease: [0.76, 0, 0.24, 1] }}
            className="absolute inset-x-0 top-0 h-1/2 will-change-transform"
            style={{
              background: isLight
                ? 'radial-gradient(ellipse 68% 95% at 50% 100%, #F7F4EE 0%, #EFECE6 62%, #E5E0D6 100%)'
                : 'radial-gradient(ellipse 68% 95% at 50% 100%, #151820 0%, #090B0E 58%, #050607 100%)',
            }}
          >
            {/* Precision top viewfinder crop marks & studio telemetry */}
            <div className="absolute inset-x-6 sm:inset-x-10 top-6 sm:top-9 flex items-start justify-between">
              <div className="flex items-start gap-2.5">
                <span
                  className="block w-4 h-4 border-l border-t"
                  style={{ borderColor: accent }}
                />
                <div className="font-mono-tech text-[9.5px] sm:text-[10px] tracking-[0.18em] uppercase leading-relaxed">
                  <div style={{ color: inkPrimary }}>ATELIER · SEMARANG</div>
                  <div style={{ color: inkMuted }}>6.9667° S · 110.4167° E</div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-right">
                <div className="font-mono-tech text-[9.5px] sm:text-[10px] tracking-[0.18em] uppercase leading-relaxed">
                  <div style={{ color: inkPrimary }}>PORTFOLIO · 2026</div>
                  <div style={{ color: accent }}>3D DEPTH STAGE</div>
                </div>
                <span
                  className="block w-4 h-4 border-r border-t"
                  style={{ borderColor: accent }}
                />
              </div>
            </div>

            {/* Razor-thin glowing brass shutter seam along bottom edge of top blade */}
            <div
              className="absolute inset-x-0 bottom-0 h-px transition-opacity duration-200"
              style={{
                background: `linear-gradient(90deg, transparent 5%, ${accent} 50%, transparent 95%)`,
                opacity: locked ? 0.95 : 0.28,
              }}
            />
          </motion.div>

          {/* ================= BOTTOM STUDIO SHUTTER BLADE ================= */}
          <motion.div
            initial={{ y: '0%' }}
            exit={{ y: '102%' }}
            transition={{ duration: 0.62, ease: [0.76, 0, 0.24, 1] }}
            className="absolute inset-x-0 bottom-0 h-1/2 will-change-transform"
            style={{
              background: isLight
                ? 'radial-gradient(ellipse 68% 95% at 50% 0%, #F7F4EE 0%, #EFECE6 62%, #E5E0D6 100%)'
                : 'radial-gradient(ellipse 68% 95% at 50% 0%, #151820 0%, #090B0E 58%, #050607 100%)',
            }}
          >
            {/* Precision bottom viewfinder crop marks & optical telemetry */}
            <div className="absolute inset-x-6 sm:inset-x-10 bottom-6 sm:bottom-9 flex items-end justify-between">
              <div className="flex items-end gap-2.5">
                <span
                  className="block w-4 h-4 border-l border-b"
                  style={{ borderColor: accent }}
                />
                <span
                  className="font-mono-tech text-[9.5px] sm:text-[10px] tracking-[0.18em] uppercase"
                  style={{ color: inkMuted }}
                >
                  {statusText}
                </span>
              </div>

              <div className="flex items-end gap-2.5">
                <span
                  className="font-mono-tech text-[9.5px] sm:text-[10px] tracking-[0.18em] uppercase"
                  style={{ color: inkMuted }}
                >
                  F/1.4 · 60FPS
                </span>
                <span
                  className="block w-4 h-4 border-r border-b"
                  style={{ borderColor: accent }}
                />
              </div>
            </div>
          </motion.div>

          {/* ================= CENTER OPTICAL LENS CALIBRATION RETICLE ================= */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{
              opacity: 1,
              scale: locked ? 1.03 : 1,
            }}
            exit={{ opacity: 0, scale: 1.14 }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 flex flex-col items-center justify-center will-change-transform"
          >
            <div className="relative w-[228px] h-[228px] sm:w-[260px] sm:h-[260px] flex items-center justify-center">
              {/* Crisp High-DPI Vector Lens Bezel */}
              <svg
                viewBox="0 0 260 260"
                className="absolute inset-0 w-full h-full overflow-visible"
              >
                <defs>
                  <linearGradient id={`ring-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={accentSoft} />
                    <stop offset="50%" stopColor={accent} />
                    <stop offset="100%" stopColor={isLight ? '#5C401B' : '#966A34'} />
                  </linearGradient>
                  <radialGradient id={`glow-${uid}`} cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor={accent} stopOpacity={isLight ? '0.12' : '0.18'} />
                    <stop offset="70%" stopColor={accent} stopOpacity="0.02" />
                    <stop offset="100%" stopColor={accent} stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Subtle warm optical aperture glow */}
                <circle cx="130" cy="130" r="108" fill={`url(#glow-${uid})`} />

                {/* Rotating engraved degree scale */}
                <g
                  style={{
                    transformOrigin: '130px 130px',
                    transform: `rotate(${(displayPct * 0.45).toFixed(2)}deg)`,
                  }}
                >
                  {ticks.map((tk) => (
                    <line
                      key={tk.key}
                      x1={tk.x1}
                      y1={tk.y1}
                      x2={tk.x2}
                      y2={tk.y2}
                      stroke={tk.major ? accent : hairline}
                      strokeWidth={tk.major ? '1.35' : '0.85'}
                    />
                  ))}
                </g>

                {/* Thin inner technical crosshairs */}
                <g stroke={hairline} strokeWidth="0.75">
                  <line x1="130" y1="8" x2="130" y2="24" />
                  <line x1="130" y1="236" x2="130" y2="252" />
                  <line x1="8" y1="130" x2="24" y2="130" />
                  <line x1="236" y1="130" x2="252" y2="130" />
                </g>

                {/* Base track ring */}
                <circle
                  cx="130"
                  cy="130"
                  r={RING_RADIUS}
                  fill="none"
                  stroke={hairline}
                  strokeWidth="1"
                />

                {/* Smoothly sweeping machined-brass progress arc */}
                <circle
                  cx="130"
                  cy="130"
                  r={RING_RADIUS}
                  fill="none"
                  stroke={`url(#ring-${uid})`}
                  strokeWidth={locked ? '2.2' : '1.65'}
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={strokeOffset}
                  transform="rotate(-90 130 130)"
                />

                {/* Subtle dashed inner optical ring rotating counter-clockwise */}
                <circle
                  cx="130"
                  cy="130"
                  r="75"
                  fill="none"
                  stroke={hairline}
                  strokeWidth="0.75"
                  strokeDasharray="2 7"
                  style={{
                    transformOrigin: '130px 130px',
                    transform: `rotate(${(-displayPct * 0.32).toFixed(2)}deg)`,
                  }}
                />
              </svg>

              {/* Center Engraved Monogram & Tabular Percentage Readout */}
              <div
                className="relative z-10 flex flex-col items-center justify-center text-center px-4 py-3 rounded-full"
                style={{ backgroundColor: `${bladeBg}CC` }}
              >
                <span
                  className="font-mono-tech text-[9px] tracking-[0.28em] uppercase mb-1.5"
                  style={{ color: accent }}
                >
                  {locked ? 'LOCKED' : 'OPTICAL INIT'}
                </span>

                <span
                  className="font-editorial text-2xl sm:text-[1.85rem] tracking-[0.26em] uppercase leading-none pl-[0.26em]"
                  style={{ color: inkPrimary }}
                >
                  M·A·M
                </span>

                <div className="mt-2.5 flex items-baseline gap-1 font-mono-tech">
                  <span
                    className="text-lg sm:text-xl font-medium tracking-[0.06em] tabular-nums"
                    style={{ color: inkPrimary }}
                  >
                    {String(displayPct).padStart(2, '0')}
                  </span>
                  <span
                    className="text-[10px] tracking-[0.14em]"
                    style={{ color: inkMuted }}
                  >
                    %
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
