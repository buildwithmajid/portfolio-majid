import React, { Suspense, lazy, useMemo, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';
import { ArrowDownRight, Download, Layers } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { LINKS } from '../data/content';
import { detectDeviceTier } from '../lib/deviceTier';
import { playMechanicalClick, playSoftDetent } from '../lib/sfx';

const ObsidianMonolithCanvas = lazy(() => import('./three/ObsidianMonolithCanvas'));

export default function HeroSection() {
  const { t } = useLanguage();
  const sectionRef = useRef(null);
  const inView = useInView(sectionRef, { margin: '120px 0px' });
  const [exploded, setExploded] = useState(false);
  const tier = useMemo(() => detectDeviceTier(), []);

  const handleToggleExplode = () => {
    playMechanicalClick();
    setExploded((prev) => !prev);
  };

  return (
    <section
      id="top"
      ref={sectionRef}
      className="relative bg-[#0B0D0E] paper-grain-dark text-[#F3F1EC] lg:min-h-[min(100dvh,800px)] pt-22 pb-12 lg:pt-20 lg:pb-10 flex items-center overflow-x-clip border-b border-white/8"
    >
      {/* Subtle architectural dark vignette & warm top-right gallery key light */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 76% 36%, rgba(197, 162, 103, 0.11), transparent 52%), radial-gradient(circle at 15% 85%, rgba(255, 255, 255, 0.03), transparent 46%)',
        }}
      />

      <div className="relative z-10 mx-auto w-full max-w-6xl px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
        {/* Left editorial column */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 flex flex-col items-start"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-[#C5A267]/30 bg-[#121619]/90 px-3.5 py-1.5 mb-5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C5A267]" />
            <span className="font-mono-tech text-[11px] tracking-wide text-[#D8D3C8]">
              {t.hero.availability}
            </span>
          </div>

          <h1 className="font-editorial text-[2.9rem] sm:text-[4rem] lg:text-[4.65rem] leading-[0.95] font-medium tracking-[-0.015em] text-[#F3F1EC]">
            <span className="block">{t.hero.nameLine1}</span>
            <span className="block italic text-[#DEC088]">{t.hero.nameLine2}</span>
          </h1>

          <p className="mt-5 max-w-lg text-[15px] sm:text-base leading-relaxed text-[#B6BCC1]">
            {t.hero.role}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href="#works"
              onClick={() => playSoftDetent()}
              className="min-h-11 px-6 rounded-full bg-[#C5A267] hover:bg-[#DEC088] text-[#0B0D0E] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <span>{t.hero.ctaPrimary}</span>
              <ArrowDownRight className="h-4 w-4" />
            </a>
            <a
              href={LINKS.cvPdf}
              download="CV_Muhammad_Abdul_Majid_Fullstack_AI_2026.pdf"
              onClick={() => playSoftDetent()}
              className="min-h-11 px-5 rounded-full border border-white/18 hover:border-[#C5A267]/60 bg-white/[0.03] text-[#F3F1EC] text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <Download className="h-4 w-4 text-[#C5A267]" />
              <span>{t.hero.ctaSecondary}</span>
            </a>
          </div>

          <div className="mt-8 pt-6 border-t border-white/10 w-full max-w-lg grid grid-cols-3 gap-4">
            {t.hero.proofItems.map((item) => (
              <div key={item.value}>
                <div className="font-mono-tech text-sm sm:text-base font-medium text-[#F3F1EC]">
                  {item.value}
                </div>
                <div className="mt-0.5 text-[11px] sm:text-xs text-[#8E959B]">{item.label}</div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Right 3D Horological Obsidian Monolith Stage */}
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 relative flex flex-col items-center"
        >
          <div className="relative w-full h-[350px] sm:h-[430px] lg:h-[490px] rounded-2xl border border-[#C5A267]/16 bg-[#0E1113]/65 overflow-hidden">
            {/* Subtle architectural corner reticles */}
            <div aria-hidden="true" className="pointer-events-none absolute top-3.5 left-3.5 h-3.5 w-3.5 border-t border-l border-[#C5A267]/45" />
            <div aria-hidden="true" className="pointer-events-none absolute top-3.5 right-3.5 h-3.5 w-3.5 border-t border-r border-[#C5A267]/45" />
            <div aria-hidden="true" className="pointer-events-none absolute bottom-3.5 left-3.5 h-3.5 w-3.5 border-b border-l border-[#C5A267]/45" />
            <div aria-hidden="true" className="pointer-events-none absolute bottom-3.5 right-3.5 h-3.5 w-3.5 border-b border-r border-[#C5A267]/45" />

            <Suspense
              fallback={
                <div className="w-full h-full flex items-center justify-center">
                  <div className="h-14 w-14 rounded-full border border-[#C5A267]/40 animate-pulse" />
                </div>
              }
            >
              <ObsidianMonolithCanvas
                active={inView}
                exploded={exploded}
                onToggleExplode={handleToggleExplode}
                tier={tier}
                fallbackLabel={t.hero.fallbackLabel}
              />
            </Suspense>

            {/* Layer labels revealed cleanly when monolith is in exploded mode */}
            {exploded && (
              <motion.div
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3 }}
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 hidden sm:flex flex-col gap-3 text-right"
              >
                {t.hero.strataLabels.map((lbl) => (
                  <span
                    key={lbl}
                    className="font-mono-tech text-[10px] tracking-[0.12em] uppercase text-[#DEC088] bg-[#0B0D0E]/80 border border-[#C5A267]/30 px-2.5 py-1 rounded"
                  >
                    {lbl}
                  </span>
                ))}
              </motion.div>
            )}

            {/* Centered HUD caption */}
            <button
              type="button"
              onClick={handleToggleExplode}
              className="absolute bottom-3.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-2 rounded-full border border-[#C5A267]/28 bg-[#0B0D0E]/82 px-3.5 py-1.5 font-mono-tech text-[10px] sm:text-[11px] tracking-wide text-[#D4CFC4] hover:border-[#DEC088]/70 hover:text-[#DEC088] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Layers className="h-3 w-3 text-[#C5A267]" />
              <span>{exploded ? t.hero.monolithExpandedHint : t.hero.monolithHint}</span>
            </button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
