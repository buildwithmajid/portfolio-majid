import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { playCardFlick, playSoftDetent } from '../lib/sfx';

export default function BehindTheBuildDeck({ onOpenProject }) {
  const { t } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const stories = t.behindBuild.stories;
  const total = stories.length;
  const current = stories[activeIndex];

  const handleNext = () => {
    playCardFlick();
    setActiveIndex((prev) => (prev + 1) % total);
  };

  const handlePrev = () => {
    playCardFlick();
    setActiveIndex((prev) => (prev - 1 + total) % total);
  };

  return (
    <section className="relative bg-[#ECE8DF] paper-grain-stone text-[#14171A] py-16 sm:py-22 border-b border-[#14171A]/10 overflow-x-clip">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <h2 className="font-editorial text-4xl sm:text-5xl font-medium tracking-tight text-[#14171A]">
            {t.behindBuild.heading}
          </h2>
          <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#4E555B]">
            {t.behindBuild.subtitle}
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left: Interactive 3D Stacked Proof Cards */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="relative w-full max-w-[360px] h-[270px] sm:h-[290px] atelier-perspective">
              {stories.map((story, idx) => {
                const offset = (idx - activeIndex + total) % total;
                const isFront = offset === 0;
                const translateY = offset * 12;
                const translateX = offset * 8;
                const scale = 1 - offset * 0.045;
                const rotate = offset === 0 ? 0 : offset % 2 === 1 ? 2.4 : -2.2;
                const opacity = offset > 3 ? 0 : 1 - offset * 0.16;

                return (
                  <motion.button
                    key={story.id}
                    type="button"
                    onClick={() => {
                      if (isFront) handleNext();
                      else {
                        playCardFlick();
                        setActiveIndex(idx);
                      }
                    }}
                    animate={{
                      x: translateX,
                      y: translateY,
                      scale,
                      rotate,
                      opacity,
                    }}
                    transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                    style={{ zIndex: total - offset }}
                    className={`absolute inset-0 w-full h-full rounded-2xl p-6 text-left flex flex-col justify-between cursor-pointer border transition-colors ${
                      isFront
                        ? 'bg-[#121517] text-[#F3F1EC] border-[#C5A267]/55 shadow-[0_20px_42px_rgba(11,13,14,0.28)]'
                        : 'bg-[#1A1E22] text-[#B6BCC1] border-white/10 shadow-[0_12px_24px_rgba(11,13,14,0.16)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tech text-[10px] tracking-[0.15em] uppercase text-[#DEC088]">
                        0{idx + 1} · {story.project}
                      </span>
                      <span className="font-mono-tech text-[10px] text-[#9FA4A8] border border-white/12 px-2 py-0.5 rounded">
                        {story.tag}
                      </span>
                    </div>

                    <div>
                      <div className="font-editorial text-3xl sm:text-4xl font-medium text-[#DEC088]">
                        {story.metric}
                      </div>
                      <h3 className="mt-2 font-editorial text-xl sm:text-2xl leading-snug text-[#F3F1EC]">
                        {story.title}
                      </h3>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-white/10 font-mono-tech text-[10px] tracking-wide text-[#9FA4A8]">
                      <span>{t.behindBuild.counterLabel}</span>
                      <span>
                        0{idx + 1} / 0{total}
                      </span>
                    </div>
                  </motion.button>
                );
              })}
            </div>

            <div className="mt-7 flex items-center gap-3">
              <button
                type="button"
                onClick={handlePrev}
                aria-label={t.behindBuild.prev}
                className="h-10 w-10 rounded-full border border-[#14171A]/20 hover:border-[#14171A] bg-[#F5F3EE] flex items-center justify-center text-[#14171A] transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <span className="font-mono-tech text-xs tracking-[0.16em] text-[#4E555B] min-w-[68px] text-center">
                0{activeIndex + 1} / 0{total}
              </span>
              <button
                type="button"
                onClick={handleNext}
                aria-label={t.behindBuild.next}
                className="h-10 w-10 rounded-full border border-[#14171A]/20 hover:border-[#14171A] bg-[#F5F3EE] flex items-center justify-center text-[#14171A] transition-colors cursor-pointer"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Right: Synchronized Editorial Note Breakdown */}
          <div className="lg:col-span-7 rounded-2xl border border-[#14171A]/12 bg-[#F5F3EE]/90 p-6 sm:p-8 shadow-[0_14px_32px_rgba(20,23,26,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#14171A]/10">
              <span className="font-mono-tech text-[11px] uppercase tracking-[0.15em] text-[#8E6F3A]">
                {current.project} · {current.tag}
              </span>
              <span className="font-mono-tech text-xs font-medium text-[#14171A] bg-[#E8E2D4] px-2.5 py-1 rounded">
                {current.metric}
              </span>
            </div>

            <h3 className="mt-5 font-editorial text-2xl sm:text-3xl font-medium text-[#14171A]">
              {current.title}
            </h3>

            <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-[#4E555B]">
              {current.context}
            </p>
            <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#14171A] font-medium">
              {current.fix}
            </p>

            <div className="mt-6 pt-5 border-t border-[#14171A]/10">
              <button
                type="button"
                onClick={() => {
                  playSoftDetent();
                  onOpenProject(current.projectId);
                }}
                className="min-h-10 px-5 rounded-full bg-[#14171A] hover:bg-[#293036] text-[#F3F1EC] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>{t.behindBuild.openProject}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#DEC088]" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
