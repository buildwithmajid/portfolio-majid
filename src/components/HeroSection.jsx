import React, { useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDownRight, Download } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { LINKS } from '../data/content';
import { detectDeviceTier } from '../lib/deviceTier';
import { playShutterClick } from '../lib/cinemaAudio';
import { scrollStore } from '../lib/scrollStore';
import Magnetic from './Magnetic';

gsap.registerPlugin(ScrollTrigger);

export default function HeroSection({ webglFallback = false }) {
  const { t } = useLanguage();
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
        end: tier.canPinCinema ? '+=90%' : 'bottom top',
        pin: tier.canPinCinema,
        pinSpacing: tier.canPinCinema,
        scrub: 0.35,
        refreshPriority: 5,
        onEnter: () => {
          scrollStore.activeChapter = 1;
          scrollStore.webglActive = true;
          scrollStore.craftProgress = 0;
        },
        onEnterBack: () => {
          scrollStore.activeChapter = 1;
          scrollStore.webglActive = true;
          scrollStore.worksPinnedActive = false;
          scrollStore.craftProgress = 0;
        },
        onLeave: () => {
          scrollStore.heroProgress = 1;
        },
        onUpdate: (self) => {
          scrollStore.heroProgress = self.progress;
          if (self.progress < 0.85) {
            scrollStore.activeChapter = 1;
            scrollStore.webglActive = true;
          }
          if (hudRef.current) {
            const hudFade = 1 - gsap.utils.clamp(0, 1, self.progress / 0.38);
            hudRef.current.style.opacity = String(hudFade);
            hudRef.current.style.transform = `translate3d(0, ${self.progress * 34}px, 0)`;
          }
          if (scrollCueRef.current) {
            scrollCueRef.current.style.opacity = String(
              1 - gsap.utils.clamp(0, 1, self.progress / 0.22)
            );
          }
        },
      });

      return () => trigger.kill();
    }, sectionRef);

    return () => ctx.revert();
  }, [tier.canPinCinema]);

  const showStaticPortrait = webglFallback || tier.reducedMotion;

  return (
    <section
      id="top"
      ref={sectionRef}
      className="relative h-svh min-h-[620px] w-full overflow-hidden flex flex-col justify-end"
    >
      {/* Clean static 2-layer editorial fallback if WebGL is unavailable or reduced-motion */}
      {showStaticPortrait && (
        <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
          <img
            src={tier.isMobile ? '/images/hero-bg-mobile.webp' : '/images/hero-bg-2k.webp'}
            alt=""
            className="absolute inset-0 w-full h-full object-cover opacity-85"
          />
          <div className="hidden lg:flex absolute inset-0 items-center justify-center pointer-events-none">
            <span className="font-editorial text-[9.5vw] leading-none tracking-[0.04em] text-[#F2F0EB]/20 whitespace-nowrap select-none -translate-y-8">
              ABDUL MAJID
            </span>
          </div>
          <img
            src={tier.isMobile ? '/images/hero-subject-mobile.webp' : '/images/hero-subject-2k.webp'}
            alt="Muhammad Abdul Majid editorial studio portrait"
            className="absolute inset-0 w-full h-full object-cover object-top"
          />
        </div>
      )}

      {/* Subtle Cinema Vignette & Bottom Readability Scrim (keeps face & shoulders completely open) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-[#060708] via-[#060708]/35 to-[#060708]/25"
      />

      {/* Perimeter Editorial HUD */}
      <div
        ref={hudRef}
        className="relative z-20 w-full max-w-[1380px] mx-auto px-5 sm:px-10 pb-8 sm:pb-12 will-change-transform"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end">
          {/* Left: Semantic Name & Role (masked cinema entrance, no eyebrow above heading) */}
          <div className="lg:col-span-7 space-y-4">
            <h1 className="font-editorial text-4xl sm:text-6xl xl:text-[4.65rem] leading-[0.98] tracking-[-0.025em] text-[#F2F0EB] font-normal">
              <span className="block overflow-hidden pb-1">
                <motion.span
                  className="inline-block"
                  initial={tier.reducedMotion ? false : { y: '100%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{ duration: 0.78, delay: 0.42, ease: [0.22, 1, 0.36, 1] }}
                >
                  {t.hero.nameLine1}
                </motion.span>
              </span>
              <span className="block overflow-hidden pb-1">
                <motion.span
                  className="inline-block italic text-[#F2F0EB]/92"
                  initial={tier.reducedMotion ? false : { y: '100%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{ duration: 0.78, delay: 0.54, ease: [0.22, 1, 0.36, 1] }}
                >
                  {t.hero.nameLine2}
                </motion.span>
              </span>
            </h1>

            <motion.p
              initial={tier.reducedMotion ? false : { y: 18, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.72, delay: 0.68, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-xl text-sm sm:text-[15px] leading-relaxed text-[#C6CBD2]"
            >
              {t.hero.role}
            </motion.p>
          </div>

          {/* Right: Availability Signal, Proof Ledger & Magnetic Primary Actions */}
          <motion.div
            initial={tier.reducedMotion ? false : { y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.75, delay: 0.72, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-5 flex flex-col lg:items-end gap-4"
          >
            <div className="inline-flex items-center gap-2 text-[11px] font-mono-tech tracking-[0.12em] uppercase text-[#E8C08B]">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#D9A464] opacity-45" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#D9A464]" />
              </span>
              <span>{t.hero.availability}</span>
            </div>

            <dl className="grid grid-cols-3 gap-4 sm:gap-6 w-full lg:w-auto border-t border-white/12 pt-4">
              {t.hero.proofItems.map((item) => (
                <div key={item.label} className="space-y-0.5">
                  <dt className="font-mono-tech text-[10px] tracking-[0.12em] uppercase text-[#939AA4]">
                    {item.label}
                  </dt>
                  <dd className="font-editorial text-lg sm:text-xl text-[#F2F0EB]">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="flex flex-wrap items-center gap-3">
              <Magnetic>
                <a
                  href="#works"
                  data-cursor="interactive"
                  onClick={() => playShutterClick()}
                  className="h-11 px-6 rounded-full bg-[#F2F0EB] text-[#060708] hover:bg-[#D9A464] transition-colors text-xs sm:text-sm font-semibold tracking-[0.03em] inline-flex items-center gap-2"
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
                  className="h-11 px-5 rounded-full border border-white/20 bg-[#060708]/55 backdrop-blur-md text-[#F2F0EB] hover:border-[#D9A464]/70 hover:text-[#E8C08B] transition-colors text-xs sm:text-sm font-medium inline-flex items-center gap-2"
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
        <span className="font-mono-tech text-[10px] tracking-[0.22em] uppercase text-[#939AA4] [writing-mode:vertical-rl]">
          SCROLL
        </span>
        <span className="relative w-px h-16 bg-white/15 overflow-hidden">
          <motion.span
            animate={tier.reducedMotion ? undefined : { y: ['-100%', '200%'] }}
            transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute inset-x-0 top-0 h-7 bg-gradient-to-b from-transparent via-[#D9A464] to-transparent"
          />
        </span>
      </div>
    </section>
  );
}
