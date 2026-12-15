import React, { useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDownRight, Download } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { LINKS } from '../data/content';
import { detectDeviceTier } from '../lib/deviceTier';
import { playShutterClick } from '../lib/cinemaAudio';
import { scrollStore } from '../lib/scrollStore';
import Magnetic from './Magnetic';
import LiveStudioClock from './LiveStudioClock';

gsap.registerPlugin(ScrollTrigger);

export default function HeroSection({ webglFallback = false }) {
  const { t } = useLanguage();
  const { isLight } = useTheme();
  const tier = useMemo(() => detectDeviceTier(), []);
  const sectionRef = useRef(null);
  const hudRef = useRef(null);
  const scrollCueRef = useRef(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return undefined;

    const ctx = gsap.context(() => {
      const trigger = ScrollTrigger.create({
        trigger: section,
        start: 'top top',
        end: 'bottom top',
        scrub: true,
        refreshPriority: 5,
        onEnter: () => {
          scrollStore.activeChapter = 1;
          scrollStore.webglActive = true;
          scrollStore.craftProgress = 0;
        },
        onEnterBack: () => {
          scrollStore.activeChapter = 1;
          scrollStore.webglActive = true;
          scrollStore.craftProgress = 0;
        },
        onLeave: () => {
          scrollStore.heroProgress = 1;
          scrollStore.webglActive = false;
        },
        onUpdate: (self) => {
          scrollStore.heroProgress = self.progress;
          scrollStore.webglActive = self.progress < 0.96;
          if (self.progress < 0.72) {
            scrollStore.activeChapter = 1;
          }
          if (hudRef.current) {
            const hudFade = 1 - gsap.utils.clamp(0, 1, self.progress / 0.52);
            hudRef.current.style.opacity = String(hudFade);
            hudRef.current.style.transform = `translate3d(0, ${self.progress * 38}px, 0)`;
          }
          if (scrollCueRef.current) {
            scrollCueRef.current.style.opacity = String(
              1 - gsap.utils.clamp(0, 1, self.progress / 0.25)
            );
          }
        },
      });

      return () => trigger.kill();
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const showStaticPortrait = webglFallback;

  return (
    <section
      id="top"
      ref={sectionRef}
      className="relative h-svh min-h-[620px] w-full overflow-hidden flex flex-col justify-end"
    >
      {/* Clean static 2-layer editorial fallback if WebGL is unavailable */}
      {showStaticPortrait && (
        <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
          <img
            src={
              isLight
                ? tier.isMobile
                  ? '/images/hero-bg-light-mobile.webp'
                  : '/images/hero-bg-light-2k.webp'
                : tier.isMobile
                  ? '/images/hero-bg-mobile.webp'
                  : '/images/hero-bg-2k.webp'
            }
            alt=""
            className={`absolute inset-0 w-full h-full object-cover ${isLight ? 'opacity-100' : 'opacity-85'}`}
          />
          <div className="hidden lg:flex absolute inset-0 items-center justify-center pointer-events-none">
            <span
              className={`font-editorial text-[11vw] leading-none tracking-[0.08em] whitespace-nowrap select-none -translate-y-8 ${
                isLight ? 'text-[#111316]/12' : 'text-[#F2F0EB]/20'
              }`}
            >
              PORTFOLIO
            </span>
          </div>
          <img
            src={tier.isMobile ? '/images/hero-subject-mobile.webp' : '/images/hero-subject-2k.webp'}
            alt="Muhammad Abdul Majid editorial studio portrait"
            className="absolute bottom-0 left-1/2 -translate-x-1/2 h-[94%] w-auto max-w-none object-contain object-bottom brightness-110"
          />
        </div>
      )}

      {/* Subtle Cinema / Daylight Bottom Readability Scrim (stronger lower veil on mobile where text crosses torso) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-10 transition-opacity duration-500 ${
          isLight
            ? 'bg-gradient-to-t from-[#EFECE6] via-[#EFECE6]/86 lg:via-[#EFECE6]/22 to-transparent'
            : 'bg-gradient-to-t from-[#060708] via-[#060708]/58 lg:via-[#060708]/36 to-[#060708]/20'
        }`}
      />

      {/* Perimeter Editorial HUD */}
      <div
        ref={hudRef}
        className="relative z-20 w-full max-w-[1380px] mx-auto px-5 sm:px-10 pb-8 sm:pb-12 will-change-transform"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end">
          {/* Left: Semantic Name & Role */}
          <div className="lg:col-span-7 space-y-4">
            <h1
              data-agent-layer="UI"
              data-agent-section="hero"
              className="font-editorial text-4xl sm:text-6xl xl:text-[4.65rem] leading-[0.98] tracking-[-0.025em] text-[var(--ink-primary)] font-normal inline-block"
            >
              <span className="block overflow-hidden pb-1">
                <motion.span
                  className="inline-block"
                  initial={{ y: '100%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{ duration: 0.72, delay: 1.12, ease: [0.22, 1, 0.36, 1] }}
                >
                  {t.hero.nameLine1}
                </motion.span>
              </span>
              <span className="block overflow-hidden pb-1">
                <motion.span
                  className="inline-block italic opacity-92"
                  initial={{ y: '100%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{ duration: 0.72, delay: 1.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  {t.hero.nameLine2}
                </motion.span>
              </span>
            </h1>

            <motion.p
              data-agent-layer="AI"
              data-agent-section="hero"
              initial={{ y: 18, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.68, delay: 1.32, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-xl text-sm sm:text-[15px] leading-relaxed text-[var(--ink-secondary)]"
            >
              {t.hero.role}
            </motion.p>
          </div>

          {/* Right: Availability Signal, Proof Ledger & Magnetic Primary Actions */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.7, delay: 1.34, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-5 flex flex-col lg:items-end gap-4"
          >
            <div
              data-agent-layer="SYS"
              data-agent-section="hero"
              className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full optical-glass text-[10.5px] sm:text-[11px] font-mono-tech tracking-[0.11em] uppercase text-[var(--accent)]"
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--accent)] opacity-45" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--accent)]" />
              </span>
              <span>{t.hero.availability}</span>
              <span className="opacity-35" aria-hidden="true">·</span>
              <LiveStudioClock className="text-[var(--ink-secondary)]" />
            </div>

            <dl
              data-agent-layer="3D"
              data-agent-section="hero"
              className="grid grid-cols-3 gap-4 sm:gap-6 w-full lg:w-auto border-t border-[var(--border-hairline)] pt-4"
            >
              {t.hero.proofItems.map((item) => (
                <div key={item.label} className="space-y-0.5">
                  <dt className="font-mono-tech text-[10px] tracking-[0.12em] uppercase text-[var(--ink-muted)]">
                    {item.label}
                  </dt>
                  <dd className="font-editorial text-lg sm:text-xl text-[var(--ink-primary)]">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div
              data-agent-layer="API"
              data-agent-section="hero"
              className="flex flex-wrap items-center gap-3"
            >
              <Magnetic>
                <a
                  href="#works"
                  data-cursor="interactive"
                  onClick={() => playShutterClick()}
                  className="h-11 px-6 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)] hover:bg-[var(--btn-primary-hover-bg)] hover:text-[var(--btn-primary-hover-ink)] transition-colors text-xs sm:text-sm font-semibold tracking-[0.03em] inline-flex items-center gap-2"
                >
                  <span>{t.hero.ctaPrimary}</span>
                  <ArrowDownRight className="w-4 h-4" />
                </a>
              </Magnetic>
              <Magnetic strength={0.2}>
                <a
                  href={LINKS.cvPdf}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-cursor="open"
                  onClick={() => playShutterClick()}
                  className="h-11 px-5 rounded-full border border-[var(--border-medium)] bg-[var(--surface-glass)] text-[var(--ink-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors text-xs sm:text-sm font-medium inline-flex items-center gap-2"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.hero.ctaSecondary}</span>
                </a>
              </Magnetic>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Subtle Animated Scroll Cue */}
      <div
        ref={scrollCueRef}
        aria-hidden="true"
        className="hidden lg:flex pointer-events-none absolute right-8 top-1/2 -translate-y-1/2 z-20 flex-col items-center gap-3"
      >
        <span className="font-mono-tech text-[10px] tracking-[0.22em] uppercase text-[var(--ink-muted)] [writing-mode:vertical-rl]">
          SCROLL
        </span>
        <span className="relative w-px h-16 bg-[var(--border-medium)] overflow-hidden">
          <motion.span
            animate={{ y: ['-100%', '200%'] }}
            transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute inset-x-0 top-0 h-7 bg-gradient-to-b from-transparent via-[var(--accent)] to-transparent"
          />
        </span>
      </div>
    </section>
  );
}
