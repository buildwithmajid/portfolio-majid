import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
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

  // Only 2 lightweight phase transitions ever trigger a React render:
  // 'loading' -> 'opening' (shutter blades part on GPU) -> 'done' (unmounted cleanly)
  const [phase, setPhase] = useState('loading');

  const progressRef = useRef(0);
  const activeRef = useRef(true);
  progressRef.current = progress;
  activeRef.current = active;

  // Direct DOM refs so 0% -> 100% runs at silky 60fps with ZERO React re-renders
  const pctTextRef = useRef(null);
  const statusTextRef = useRef(null);
  const badgeTextRef = useRef(null);
  const arcCircleRef = useRef(null);
  const outerTicksRef = useRef(null);
  const innerRingRef = useRef(null);
  const seamRef = useRef(null);
  const reticleWrapRef = useRef(null);

  const labels = useMemo(
    () =>
      lang === 'id'
        ? {
            s1: 'KALIBRASI PANGGUNG 3D',
            s2: 'MENYELARASKAN OPTIK STUDIO',
            s3: 'STAGE TERKUNCI · SIAP',
          }
        : {
            s1: 'CALIBRATING 3D STAGE',
            s2: 'ALIGNING STUDIO OPTICS',
            s3: 'STAGE LOCKED · READY',
          },
    [lang]
  );

  // Precompute 36 crisp engraved lens degree ticks once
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

  useEffect(() => {
    if (phase !== 'loading') return undefined;

    let rafId = 0;
    let bootTimer = 0;
    let openTimer = 0;
    let unmountTimer = 0;
    let cancelled = false;

    let current = 0; // continuous float 0..100
    let lastTime = 0;
    let animStart = 0;
    let lastShownInt = -1;
    let lastStage = -1;

    const targetDuration = 1050; // smooth ~1.05s optical calibration sweep
    const hardCapMs = 1550;

    const paintFrame = (val) => {
      const clamped = Math.max(0, Math.min(100, val));
      const intVal = Math.round(clamped);

      if (intVal !== lastShownInt && pctTextRef.current) {
        lastShownInt = intVal;
        pctTextRef.current.textContent = String(intVal).padStart(2, '0');
      }

      if (arcCircleRef.current) {
        const offset = RING_CIRCUMFERENCE * (1 - clamped / 100);
        arcCircleRef.current.style.strokeDashoffset = offset.toFixed(2);
      }

      if (outerTicksRef.current) {
        outerTicksRef.current.style.transform = `rotate(${(clamped * 0.45).toFixed(2)}deg)`;
      }

      if (innerRingRef.current) {
        innerRingRef.current.style.transform = `rotate(${(-clamped * 0.34).toFixed(2)}deg)`;
      }

      const stage = clamped < 36 ? 1 : clamped < 82 ? 2 : 3;
      if (stage !== lastStage && statusTextRef.current) {
        lastStage = stage;
        statusTextRef.current.textContent =
          stage === 1 ? labels.s1 : stage === 2 ? labels.s2 : labels.s3;
      }
    };

    const tick = (now) => {
      if (cancelled) return;
      if (!lastTime) {
        lastTime = now;
        animStart = now;
      }

      // Clamp frame delta to <=22ms so initial WebGL shader compilation never causes jumps
      const dt = Math.min(22, Math.max(4, now - lastTime));
      lastTime = now;

      const elapsed = now - animStart;
      // Smooth sine ease-in-out curve for constant perceived fluidity (no rushing at start)
      const u = Math.min(1, elapsed / targetDuration);
      const smoothCurve = 0.5 - 0.5 * Math.cos(u * Math.PI);
      const curveTarget = smoothCurve * 100;

      const assetsReady = !activeRef.current || progressRef.current >= 100 || elapsed >= hardCapMs;
      const desired = assetsReady ? curveTarget : Math.min(curveTarget, 92);

      // Smooth velocity-limited chase so every frame glides continuously
      const alpha = 1 - Math.exp(-0.011 * dt);
      const maxStep = dt * 0.145; // caps jump to max ~2.3% per 16ms frame
      const step = Math.min(maxStep, Math.max(0, (desired - current) * alpha));
      current = Math.min(100, current + step);

      // Finish smoothly once visually at 100
      if (assetsReady && elapsed >= targetDuration && current >= 99.4) {
        current = 100;
        paintFrame(100);

        if (badgeTextRef.current) badgeTextRef.current.textContent = 'LOCKED';
        if (seamRef.current) seamRef.current.style.opacity = '0.95';
        if (reticleWrapRef.current) {
          reticleWrapRef.current.style.transform = 'scale(1.035)';
        }

        openTimer = window.setTimeout(() => {
          if (cancelled) return;
          setPhase('opening');
          unmountTimer = window.setTimeout(() => {
            if (!cancelled) setPhase('done');
          }, 680);
        }, 160);
        return;
      }

      paintFrame(current);
      rafId = window.requestAnimationFrame(tick);
    };

    // Short 90ms grace window so initial hydration + WebGL boot finishes before counter starts gliding
    paintFrame(0);
    bootTimer = window.setTimeout(() => {
      if (!cancelled) {
        rafId = window.requestAnimationFrame(tick);
      }
    }, 90);

    return () => {
      cancelled = true;
      window.clearTimeout(bootTimer);
      window.clearTimeout(openTimer);
      window.clearTimeout(unmountTimer);
      window.cancelAnimationFrame(rafId);
    };
  }, [phase, labels]);

  if (phase === 'done') return null;

  const isOpening = phase === 'opening';
  const bladeBg = isLight ? '#EFECE6' : '#060708';
  const inkPrimary = isLight ? '#111316' : '#F2F0EB';
  const inkMuted = isLight ? '#525963' : '#8A919C';
  const accent = isLight ? '#8E6733' : '#D9A464';
  const accentSoft = isLight ? '#A97B3E' : '#F3D2A2';
  const hairline = isLight ? 'rgba(17, 19, 22, 0.14)' : 'rgba(242, 240, 235, 0.14)';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-50 pointer-events-none select-none overflow-hidden"
    >
      {/* ================= TOP STUDIO SHUTTER BLADE ================= */}
      <div
        className="absolute inset-x-0 top-0 h-1/2 will-change-transform transition-transform duration-[640ms] ease-[cubic-bezier(0.76,0,0.24,1)]"
        style={{
          transform: isOpening ? 'translate3d(0, -102%, 0)' : 'translate3d(0, 0%, 0)',
          background: isLight
            ? 'radial-gradient(ellipse 68% 95% at 50% 100%, #F7F4EE 0%, #EFECE6 62%, #E5E0D6 100%)'
            : 'radial-gradient(ellipse 68% 95% at 50% 100%, #151820 0%, #090B0E 58%, #050607 100%)',
        }}
      >
        <div className="absolute inset-x-6 sm:inset-x-10 top-6 sm:top-9 flex items-start justify-between">
          <div className="flex items-start gap-2.5">
            <span className="block w-4 h-4 border-l border-t" style={{ borderColor: accent }} />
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
            <span className="block w-4 h-4 border-r border-t" style={{ borderColor: accent }} />
          </div>
        </div>

        {/* Razor-thin glowing brass shutter seam */}
        <div
          ref={seamRef}
          className="absolute inset-x-0 bottom-0 h-px transition-opacity duration-200"
          style={{
            background: `linear-gradient(90deg, transparent 5%, ${accent} 50%, transparent 95%)`,
            opacity: 0.28,
          }}
        />
      </div>

      {/* ================= BOTTOM STUDIO SHUTTER BLADE ================= */}
      <div
        className="absolute inset-x-0 bottom-0 h-1/2 will-change-transform transition-transform duration-[640ms] ease-[cubic-bezier(0.76,0,0.24,1)]"
        style={{
          transform: isOpening ? 'translate3d(0, 102%, 0)' : 'translate3d(0, 0%, 0)',
          background: isLight
            ? 'radial-gradient(ellipse 68% 95% at 50% 0%, #F7F4EE 0%, #EFECE6 62%, #E5E0D6 100%)'
            : 'radial-gradient(ellipse 68% 95% at 50% 0%, #151820 0%, #090B0E 58%, #050607 100%)',
        }}
      >
        <div className="absolute inset-x-6 sm:inset-x-10 bottom-6 sm:bottom-9 flex items-end justify-between">
          <div className="flex items-end gap-2.5">
            <span className="block w-4 h-4 border-l border-b" style={{ borderColor: accent }} />
            <span
              ref={statusTextRef}
              className="font-mono-tech text-[9.5px] sm:text-[10px] tracking-[0.18em] uppercase"
              style={{ color: inkMuted }}
            >
              {labels.s1}
            </span>
          </div>

          <div className="flex items-end gap-2.5">
            <span
              className="font-mono-tech text-[9.5px] sm:text-[10px] tracking-[0.18em] uppercase"
              style={{ color: inkMuted }}
            >
              F/1.4 · 60FPS
            </span>
            <span className="block w-4 h-4 border-r border-b" style={{ borderColor: accent }} />
          </div>
        </div>
      </div>

      {/* ================= CENTER OPTICAL LENS CALIBRATION RETICLE ================= */}
      <div
        ref={reticleWrapRef}
        className="absolute inset-0 flex flex-col items-center justify-center will-change-transform transition-[transform,opacity] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          opacity: isOpening ? 0 : 1,
          transform: isOpening ? 'scale(1.14)' : 'scale(1)',
        }}
      >
        <div className="relative w-[228px] h-[228px] sm:w-[260px] sm:h-[260px] flex items-center justify-center">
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

            <circle cx="130" cy="130" r="108" fill={`url(#glow-${uid})`} />

            {/* Rotating engraved degree scale (direct GPU transform ref) */}
            <g
              ref={outerTicksRef}
              style={{ transformOrigin: '130px 130px', willChange: 'transform' }}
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

            {/* Technical crosshairs */}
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

            {/* Continuous float-interpolated brass progress arc */}
            <circle
              ref={arcCircleRef}
              cx="130"
              cy="130"
              r={RING_RADIUS}
              fill="none"
              stroke={`url(#ring-${uid})`}
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={RING_CIRCUMFERENCE}
              transform="rotate(-90 130 130)"
            />

            {/* Counter-rotating dashed inner optical ring */}
            <circle
              ref={innerRingRef}
              cx="130"
              cy="130"
              r="75"
              fill="none"
              stroke={hairline}
              strokeWidth="0.75"
              strokeDasharray="2 7"
              style={{ transformOrigin: '130px 130px', willChange: 'transform' }}
            />
          </svg>

          {/* Center Monogram & Silky Direct-Ref Tabular Readout */}
          <div
            className="relative z-10 flex flex-col items-center justify-center text-center px-4 py-3 rounded-full"
            style={{ backgroundColor: `${bladeBg}CC` }}
          >
            <span
              ref={badgeTextRef}
              className="font-mono-tech text-[9px] tracking-[0.28em] uppercase mb-1.5"
              style={{ color: accent }}
            >
              OPTICAL INIT
            </span>

            <span
              className="font-editorial text-2xl sm:text-[1.85rem] tracking-[0.26em] uppercase leading-none pl-[0.26em]"
              style={{ color: inkPrimary }}
            >
              M·A·M
            </span>

            <div className="mt-2.5 flex items-baseline gap-1 font-mono-tech">
              <span
                ref={pctTextRef}
                className="text-lg sm:text-xl font-medium tracking-[0.06em] tabular-nums"
                style={{ color: inkPrimary }}
              >
                00
              </span>
              <span className="text-[10px] tracking-[0.14em]" style={{ color: inkMuted }}>
                %
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
