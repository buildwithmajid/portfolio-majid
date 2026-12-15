import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { safeMediaUrl } from '../lib/safeUrl';
import { playShutterClick } from '../lib/cinemaAudio';

export default function BehindTheBuildDeck({ onOpenProject }) {
  const { t } = useLanguage();
  const stories = t.behindBuild.stories;
  const [index, setIndex] = useState(0);

  const current = stories[index] || stories[0];
  const matchedProject = t.projects.find((p) => p.id === current.projectId);
  const previewImg = matchedProject ? safeMediaUrl(matchedProject.image) : '';

  const goPrev = () => {
    playShutterClick();
    setIndex((prev) => (prev - 1 + stories.length) % stories.length);
  };

  const goNext = () => {
    playShutterClick();
    setIndex((prev) => (prev + 1) % stories.length);
  };

  return (
    <section
      id="behind-build"
      className="relative z-30 bg-[var(--surface-subtle)] text-[var(--ink-primary)] py-20 sm:py-28 border-t border-[var(--border-hairline)] theme-surface-transition"
    >
      <div className="max-w-[1320px] mx-auto px-5 sm:px-10 space-y-12">
        {/* Top Editorial Row */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div data-agent-layer="AI" className="space-y-3 max-w-2xl">
            <h2 className="font-editorial text-4xl sm:text-5xl text-[var(--ink-primary)] font-normal leading-tight">
              {t.behindBuild.heading}
            </h2>
            <p className="text-sm sm:text-[15px] text-[var(--ink-muted)] leading-relaxed">
              {t.behindBuild.subtitle}
            </p>
          </div>

          <div data-agent-layer="SYS" className="flex items-center gap-2">
            <span className="font-mono-tech text-xs tracking-[0.14em] text-[var(--ink-muted)] mr-2">
              0{index + 1} / 0{stories.length}
            </span>
            <button
              type="button"
              onClick={goPrev}
              aria-label={t.behindBuild.prev}
              className="h-10 w-10 rounded-full border border-[var(--border-medium)] text-[var(--ink-primary)] hover:bg-[var(--btn-primary-bg)] hover:text-[var(--btn-primary-ink)] transition-colors inline-flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label={t.behindBuild.next}
              className="h-10 w-10 rounded-full border border-[var(--border-medium)] text-[var(--ink-primary)] hover:bg-[var(--btn-primary-bg)] hover:text-[var(--btn-primary-ink)] transition-colors inline-flex items-center justify-center cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Asymmetric Interactive Story Monograph */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Index Selector Rail */}
          <div
            data-agent-layer="DB"
            className="lg:col-span-4 divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]"
          >
            {stories.map((story, idx) => {
              const active = idx === index;
              return (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => {
                    playShutterClick();
                    setIndex(idx);
                  }}
                  className={`w-full text-left py-4 px-2 transition-colors flex items-start justify-between gap-4 cursor-pointer ${
                    active ? 'text-[var(--ink-primary)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5 font-mono-tech text-[11px] tracking-[0.1em] uppercase">
                      <span className={active ? 'text-[var(--accent)]' : 'text-[var(--ink-subtle)]'}>
                        0{idx + 1}
                      </span>
                      <span>{story.project}</span>
                    </div>
                    <p
                      className={`text-sm leading-snug ${
                        active ? 'font-semibold text-[var(--ink-primary)]' : 'font-normal'
                      }`}
                    >
                      {story.title}
                    </p>
                  </div>
                  <span
                    className={`mt-1.5 h-2 w-2 rounded-full shrink-0 transition-colors ${
                      active ? 'bg-[var(--accent)]' : 'bg-[var(--border-medium)]'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Right Cinema Story Plate */}
          <div data-agent-layer="API" className="lg:col-span-8">
            <AnimatePresence mode="wait">
              <motion.article
                key={current.id}
                initial={{ opacity: 0, filter: 'blur(4px)', y: 10 }}
                animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
                exit={{ opacity: 0, filter: 'blur(4px)', y: -10 }}
                transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                className="bg-[var(--surface-card)] rounded-xl border border-[var(--border-hairline)] overflow-hidden shadow-[var(--shadow-editorial)] theme-surface-transition"
              >
                {previewImg && (
                  <div className="relative aspect-[16/8.5] w-full overflow-hidden bg-[#0E1115]">
                    <img
                      src={previewImg}
                      alt={`${current.project} engineering preview`}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#060708]/75 via-transparent to-transparent" />
                    <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-4">
                      <span className="font-mono-tech text-[11px] tracking-[0.14em] uppercase text-[#E8C08B]">
                        {current.tag}
                      </span>
                      <span className="px-3 py-1 rounded-full bg-[#060708]/80 backdrop-blur-md border border-white/15 font-mono-tech text-xs text-[#F2F0EB]">
                        {current.metric}
                      </span>
                    </div>
                  </div>
                )}

                <div className="p-6 sm:p-8 space-y-5">
                  <h3 className="font-editorial text-2xl sm:text-3xl text-[var(--ink-primary)] font-normal leading-tight">
                    {current.title}
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-[var(--border-hairline)]">
                    <p className="text-sm leading-relaxed text-[var(--ink-muted)]">{current.context}</p>
                    <p className="text-sm leading-relaxed text-[var(--ink-primary)] font-medium">
                      {current.fix}
                    </p>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        playShutterClick();
                        onOpenProject(current.projectId);
                      }}
                      className="h-10 px-5 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)] hover:bg-[var(--btn-primary-hover-bg)] hover:text-[var(--btn-primary-hover-ink)] transition-colors text-xs font-semibold tracking-[0.04em] inline-flex items-center gap-2 cursor-pointer"
                    >
                      <span>{t.behindBuild.openProject}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </motion.article>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
