import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, ExternalLink, RotateCw } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { LINKS } from '../data/content';
import { safeExternalUrl } from '../lib/safeUrl';
import { detectDeviceTier } from '../lib/deviceTier';
import { playCopyChime, playShutterClick } from '../lib/cinemaAudio';
import LiveStudioClock from './LiveStudioClock';

function BrassChipSvg({ isLight }) {
  const stroke = isLight ? '#8E6733' : '#D9A464';
  const fill = isLight ? 'rgba(142, 103, 51, 0.14)' : 'rgba(217, 164, 100, 0.14)';
  return (
    <svg width="36" height="26" viewBox="0 0 36 26" fill="none" aria-hidden="true">
      <rect x="0.75" y="0.75" width="34.5" height="24.5" rx="4.5" fill={fill} stroke={stroke} strokeWidth="1" />
      <line x1="12" y1="1" x2="12" y2="25" stroke={stroke} strokeWidth="0.75" strokeOpacity="0.7" />
      <line x1="24" y1="1" x2="24" y2="25" stroke={stroke} strokeWidth="0.75" strokeOpacity="0.7" />
      <line x1="1" y1="9" x2="12" y2="9" stroke={stroke} strokeWidth="0.75" strokeOpacity="0.7" />
      <line x1="24" y1="9" x2="35" y2="9" stroke={stroke} strokeWidth="0.75" strokeOpacity="0.7" />
      <line x1="1" y1="17" x2="12" y2="17" stroke={stroke} strokeWidth="0.75" strokeOpacity="0.7" />
      <line x1="24" y1="17" x2="35" y2="17" stroke={stroke} strokeWidth="0.75" strokeOpacity="0.7" />
      <rect x="14.5" y="7.5" width="7" height="11" rx="1.5" stroke={stroke} strokeWidth="0.75" strokeOpacity="0.85" />
    </svg>
  );
}

export default function StudioPressCard() {
  const { isLight } = useTheme();
  const { t } = useLanguage();
  const tier = useMemo(() => detectDeviceTier(), []);
  const interactive = !tier.isTouch && !tier.isMobile;

  const [flipped, setFlipped] = useState(false);
  const [copied, setCopied] = useState(false);

  const stageRef = useRef(null);
  const tiltRef = useRef(null);
  const foilFrontRef = useRef(null);
  const foilBackRef = useRef(null);
  const isLightRef = useRef(isLight);
  isLightRef.current = isLight;

  const stRef = useRef({
    rx: 0,
    ry: 0,
    trx: 0,
    try: 0,
    gx: 18,
    gy: -20,
    tgx: 18,
    tgy: -20,
    sheen: 0.32,
    targetSheen: 0.32,
    hovered: false,
    rafId: 0,
    sleeping: true,
    rect: null,
  });

  const paintSheen = useCallback((gx, gy, intensity) => {
    const tr = `translate3d(${gx.toFixed(1)}%, ${gy.toFixed(1)}%, 0)`;
    const op = intensity.toFixed(3);
    if (foilFrontRef.current) {
      foilFrontRef.current.style.opacity = op;
      foilFrontRef.current.style.transform = tr;
    }
    if (foilBackRef.current) {
      foilBackRef.current.style.opacity = op;
      foilBackRef.current.style.transform = tr;
    }
  }, []);

  const tick = useCallback(() => {
    const st = stRef.current;
    st.rx += (st.trx - st.rx) * 0.13;
    st.ry += (st.try - st.ry) * 0.13;
    st.gx += (st.tgx - st.gx) * 0.14;
    st.gy += (st.tgy - st.gy) * 0.14;
    st.sheen += (st.targetSheen - st.sheen) * 0.12;

    if (tiltRef.current) {
      tiltRef.current.style.transform = `perspective(1200px) rotateX(${st.rx.toFixed(3)}deg) rotateY(${st.ry.toFixed(3)}deg)`;
    }
    paintSheen(st.gx, st.gy, st.sheen);

    if (
      !st.hovered &&
      Math.abs(st.rx) < 0.03 &&
      Math.abs(st.ry) < 0.03 &&
      Math.abs(st.sheen - 0.32) < 0.01
    ) {
      if (tiltRef.current) tiltRef.current.style.transform = '';
      st.rx = 0;
      st.ry = 0;
      st.sheen = 0.32;
      st.sleeping = true;
      st.rafId = 0;
      return;
    }

    st.rafId = window.requestAnimationFrame(tick);
  }, [paintSheen]);

  const wake = useCallback(() => {
    const st = stRef.current;
    if (!st.sleeping) return;
    st.sleeping = false;
    st.rafId = window.requestAnimationFrame(tick);
  }, [tick]);

  useEffect(() => {
    paintSheen(stRef.current.gx, stRef.current.gy, stRef.current.sheen);
  }, [isLight, paintSheen]);

  useEffect(() => {
    return () => {
      if (stRef.current.rafId) window.cancelAnimationFrame(stRef.current.rafId);
    };
  }, []);

  const handlePointerEnter = () => {
    if (!interactive || !stageRef.current) return;
    stRef.current.rect = stageRef.current.getBoundingClientRect();
  };

  const handlePointerMove = (e) => {
    if (!interactive || !stageRef.current) return;
    const st = stRef.current;
    const rect = st.rect || stageRef.current.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    st.hovered = true;
    st.trx = (0.5 - ny) * 16;
    st.try = (nx - 0.5) * 18;
    st.tgx = (nx - 0.5) * 65;
    st.tgy = (ny - 0.5) * 65;
    st.targetSheen = 1;
    wake();
  };

  const handlePointerLeave = () => {
    const st = stRef.current;
    st.hovered = false;
    st.rect = null;
    st.trx = 0;
    st.try = 0;
    st.tgx = 18;
    st.tgy = -20;
    st.targetSheen = 0.32;
    wake();
  };

  const toggleFlip = () => {
    playShutterClick();
    setFlipped((prev) => !prev);
  };

  const handleCopyEmail = async (e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(LINKS.email);
      setCopied(true);
      playCopyChime();
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = LINKS.mailto;
    }
  };

  const brushedMetalBg = isLight
    ? 'repeating-linear-gradient(96deg, rgba(17,19,22,0.018) 0px, rgba(17,19,22,0.018) 1px, transparent 1px, transparent 3px), linear-gradient(135deg, #F8F5EE 0%, #EAE3D5 50%, #EFEAE0 100%)'
    : 'repeating-linear-gradient(96deg, rgba(255,255,255,0.022) 0px, rgba(255,255,255,0.022) 1px, transparent 1px, transparent 3px), linear-gradient(135deg, #161A22 0%, #0B0D12 52%, #13171F 100%)';

  const cardBorder = isLight
    ? '1px solid rgba(142, 103, 51, 0.34)'
    : '1px solid rgba(217, 164, 100, 0.28)';

  const cardShadow = isLight
    ? '0 28px 65px rgba(17, 19, 22, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.85)'
    : '0 32px 72px rgba(0, 0, 0, 0.68), inset 0 1px 0 rgba(255, 244, 224, 0.14)';

  const foilGradient = isLight
    ? 'radial-gradient(circle at center, rgba(255,255,255,0.68) 0%, rgba(142,103,51,0.18) 38%, transparent 66%)'
    : 'radial-gradient(circle at center, rgba(232,192,139,0.28) 0%, rgba(100,168,217,0.09) 40%, transparent 66%)';

  return (
    <div
      ref={stageRef}
      data-agent-layer="3D"
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="w-full max-w-[440px] lg:ml-auto select-none"
      style={{ perspective: '1400px' }}
    >
      <div
        ref={tiltRef}
        className="relative w-full aspect-[1.62/1] min-h-[250px] will-change-transform"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div
          role="button"
          tabIndex={0}
          aria-pressed={flipped}
          aria-label={flipped ? t.nav.cardFrontHint : t.nav.cardFlipHint}
          data-cursor="interactive"
          onClick={toggleFlip}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleFlip();
            }
          }}
          className="relative w-full h-full cursor-pointer transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] focus:outline-none"
          style={{
            transformStyle: 'preserve-3d',
            transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
          }}
        >
          {/* ================= FRONT FACE: BRUSHED METALLIC STUDIO PASS ================= */}
          <div
            className="absolute inset-0 rounded-2xl overflow-hidden p-5 sm:p-6 flex flex-col justify-between"
            style={{
              background: brushedMetalBg,
              border: cardBorder,
              boxShadow: cardShadow,
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
            }}
          >
            {/* Dynamic Holographic Brass Foil Layer (pure GPU translate3d) */}
            <div
              ref={foilFrontRef}
              aria-hidden="true"
              className="pointer-events-none absolute -inset-[35%] will-change-transform"
              style={{ opacity: 0.32, background: foilGradient }}
            />

            {/* Top Row: Brass Chip + Edition Serial */}
            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <BrassChipSvg isLight={isLight} />
                <span className="font-mono-tech text-[10px] tracking-[0.2em] uppercase text-[var(--accent)]">
                  {t.nav.cardEdition}
                </span>
              </div>
              <span className="font-editorial text-sm tracking-[0.22em] text-[var(--ink-muted)]">
                M·A·M
              </span>
            </div>

            {/* Center Engraved Identity */}
            <div className="relative z-10 space-y-1.5 py-2">
              <p className="font-editorial text-2xl sm:text-[1.75rem] leading-tight tracking-[-0.015em] text-[var(--ink-primary)]">
                Muhammad Abdul Majid
              </p>
              <p className="text-xs sm:text-[13px] font-medium text-[var(--accent-soft)]">
                {t.nav.cardRole}
              </p>
              <p className="font-mono-tech text-[10.5px] tracking-[0.08em] uppercase text-[var(--ink-muted)]">
                {t.nav.cardOrg}
              </p>
            </div>

            {/* Bottom Row: Domain + Live Clock + Flip Hint */}
            <div className="relative z-10 flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-hairline)]">
              <div className="flex items-center gap-2 font-mono-tech text-[10px] tracking-[0.1em] uppercase text-[var(--ink-muted)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                <span>adlmajid.my.id</span>
                <span className="opacity-35 hidden sm:inline">·</span>
                <LiveStudioClock showSeconds={false} className="hidden sm:inline" />
              </div>

              <span className="inline-flex items-center gap-1 font-mono-tech text-[10px] tracking-[0.1em] uppercase text-[var(--accent)]">
                <RotateCw className="w-3 h-3" />
                <span>{t.nav.cardFlipHint}</span>
              </span>
            </div>
          </div>

          {/* ================= BACK FACE: QUICK CONTACT ACTIONS ================= */}
          <div
            className="absolute inset-0 rounded-2xl overflow-hidden flex flex-col justify-between"
            style={{
              background: brushedMetalBg,
              border: cardBorder,
              boxShadow: cardShadow,
              transform: 'rotateY(180deg)',
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
            }}
          >
            {/* Dynamic Foil Sheen on Back Face (pure GPU translate3d) */}
            <div
              ref={foilBackRef}
              aria-hidden="true"
              className="pointer-events-none absolute -inset-[35%] will-change-transform"
              style={{ opacity: 0.32, background: foilGradient }}
            />

            {/* Satin Magnetic Strip */}
            <div
              className={`relative z-10 mt-4 h-9 px-5 sm:px-6 flex items-center justify-between font-mono-tech text-[10px] tracking-[0.2em] uppercase ${
                isLight
                  ? 'bg-[#171A20] text-[#E8C08B]'
                  : 'bg-[#050608]/90 text-[#D9A464] border-y border-white/10'
              }`}
            >
              <span>DIRECT ACCESS</span>
              <span>{t.nav.cardLocation}</span>
            </div>

            {/* Quick Action Links (stopPropagation so links work cleanly without flipping) */}
            <div className="relative z-10 px-5 sm:px-6 py-3 space-y-2">
              <button
                type="button"
                onClick={handleCopyEmail}
                className="w-full h-8 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--pill-bg)] hover:border-[var(--accent)] text-left flex items-center justify-between gap-2 text-xs text-[var(--ink-primary)] transition-colors cursor-pointer"
              >
                <span className="font-mono-tech text-[11px] truncate">{LINKS.email}</span>
                <span className="inline-flex items-center gap-1 text-[10px] font-mono-tech uppercase text-[var(--accent)] shrink-0">
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </span>
              </button>

              <div className="grid grid-cols-3 gap-2">
                <a
                  href={safeExternalUrl(LINKS.linkedin)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    e.stopPropagation();
                    playShutterClick();
                  }}
                  className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--pill-bg)] hover:border-[var(--accent)] hover:text-[var(--accent)] text-[11px] font-medium text-[var(--ink-primary)] inline-flex items-center justify-center gap-1 transition-colors"
                >
                  <span>LinkedIn</span>
                  <ExternalLink className="w-3 h-3 opacity-70" />
                </a>
                <a
                  href={safeExternalUrl(LINKS.github)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    e.stopPropagation();
                    playShutterClick();
                  }}
                  className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--pill-bg)] hover:border-[var(--accent)] hover:text-[var(--accent)] text-[11px] font-medium text-[var(--ink-primary)] inline-flex items-center justify-center gap-1 transition-colors"
                >
                  <span>GitHub</span>
                  <ExternalLink className="w-3 h-3 opacity-70" />
                </a>
                <a
                  href={LINKS.cvPdf}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    e.stopPropagation();
                    playShutterClick();
                  }}
                  className="h-8 px-2.5 rounded-lg bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)] hover:bg-[var(--btn-primary-hover-bg)] hover:text-[var(--btn-primary-hover-ink)] text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors"
                >
                  <Download className="w-3 h-3" />
                  <span>CV</span>
                </a>
              </div>
            </div>

            {/* Bottom Flip-Back Bar */}
            <div className="relative z-10 px-5 sm:px-6 pb-4 flex items-center justify-between font-mono-tech text-[10px] tracking-[0.1em] uppercase text-[var(--ink-muted)]">
              <LiveStudioClock />
              <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                <RotateCw className="w-3 h-3" />
                <span>{t.nav.cardFrontHint}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
