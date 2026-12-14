import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight, ExternalLink, Github } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { detectDeviceTier } from '../lib/deviceTier';
import { safeExternalUrl, safeMediaUrl } from '../lib/safeUrl';
import { playShutterClick } from '../lib/cinemaAudio';
import { clampReelIndex, scrollStore, setFilteredProjectCount } from '../lib/scrollStore';
import Magnetic from './Magnetic';

gsap.registerPlugin(ScrollTrigger);

export default function ProjectsShowcase({
  activeFilter,
  onFilterChange,
  filteredProjects,
  onOpenProject,
  registerJumpHandler,
  webglFallback = false,
}) {
  const { t } = useLanguage();
  const tier = useMemo(() => detectDeviceTier(), []);
  const useCinemaReel = tier.canPinCinema && !webglFallback;

  const sectionRef = useRef(null);
  const triggerRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);

  // Sync filtered count into scrollStore & clamp index immediately on filter change
  useEffect(() => {
    setFilteredProjectCount(filteredProjects.length);
    setActiveIndex((prev) => clampReelIndex(prev, filteredProjects.length));
  }, [filteredProjects.length]);

  // Desktop Pinned 3D WebGL Cinema Reel Choreography
  useEffect(() => {
    if (!useCinemaReel || !sectionRef.current) {
      scrollStore.worksPinnedActive = false;
      return undefined;
    }

    const total = Math.max(1, filteredProjects.length);
    const scrollSpan = total > 1 ? (total - 1) * 72 : 45;

    const ctx = gsap.context(() => {
      const st = ScrollTrigger.create({
        trigger: sectionRef.current,
        start: 'top top',
        end: () => `+=${scrollSpan}%`,
        pin: true,
        pinSpacing: true,
        scrub: 0.35,
        refreshPriority: 4,
        invalidateOnRefresh: true,
        onToggle: (self) => {
          scrollStore.worksPinnedActive = self.isActive;
          if (self.isActive) {
            scrollStore.activeChapter = 2;
            scrollStore.webglActive = true;
            scrollStore.heroProgress = 1;
            scrollStore.craftProgress = 0;
          }
        },
        onUpdate: (self) => {
          scrollStore.worksProgress = self.progress;
          scrollStore.worksPinnedActive = self.isActive;
          if (self.isActive) {
            scrollStore.activeChapter = 2;
            scrollStore.webglActive = true;
            scrollStore.heroProgress = 1;
            scrollStore.craftProgress = 0;
          }
          const idx = clampReelIndex(self.progress * Math.max(0, total - 1), total);
          scrollStore.activeProjectIndex = idx;
          setActiveIndex((prev) => (prev === idx ? prev : idx));
        },
      });

      triggerRef.current = st;

      if (typeof registerJumpHandler === 'function') {
        registerJumpHandler((targetIdx) => {
          const clamped = clampReelIndex(targetIdx, total);
          const ratio = total > 1 ? clamped / (total - 1) : 0;
          const targetY = st.start + (st.end - st.start) * ratio;
          window.scrollTo({ top: targetY, behavior: 'smooth' });
        });
      }

      return () => {
        st.kill();
        triggerRef.current = null;
      };
    }, sectionRef);

    ScrollTrigger.refresh();
    return () => {
      scrollStore.worksPinnedActive = false;
      ctx.revert();
    };
  }, [useCinemaReel, filteredProjects.length, registerJumpHandler]);

  const safeIdx = clampReelIndex(activeIndex, filteredProjects.length);
  const currentProject = filteredProjects[safeIdx] || filteredProjects[0];

  const handleFilterClick = (filterId) => {
    playShutterClick();
    onFilterChange(filterId);
    if (useCinemaReel && triggerRef.current) {
      window.scrollTo({ top: triggerRef.current.start + 4, behavior: 'smooth' });
    }
  };

  const handleJumpDot = (idx) => {
    playShutterClick();
    if (!triggerRef.current) return;
    const total = Math.max(1, filteredProjects.length);
    const ratio = total > 1 ? idx / (total - 1) : 0;
    const targetY = triggerRef.current.start + (triggerRef.current.end - triggerRef.current.start) * ratio;
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  };

  // === DESKTOP: PINNED 3D WEBGL CINEMA REEL HUD ===
  if (useCinemaReel && currentProject) {
    const liveHref = currentProject.liveUrl ? safeExternalUrl(currentProject.liveUrl) : '#';
    const repoHref = currentProject.repoUrl ? safeExternalUrl(currentProject.repoUrl) : '#';

    return (
      <section
        id="works"
        ref={sectionRef}
        className="relative h-svh w-full overflow-hidden flex flex-col justify-between pointer-events-none z-20"
      >
        {/* Top Theater Bar: Heading + Category Filters */}
        <div className="w-full max-w-[1380px] mx-auto px-10 pt-22 flex items-end justify-between gap-6 pointer-events-auto">
          <div>
            <h2 className="font-editorial text-3xl xl:text-4xl tracking-[-0.02em] text-[#F2F0EB] font-normal">
              {t.works.heading}
            </h2>
          </div>

          <div
            role="tablist"
            aria-label={t.works.heading}
            className="flex items-center gap-1.5 p-1 rounded-full optical-glass"
          >
            {t.works.filters.map((filter) => {
              const active = activeFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleFilterClick(filter.id)}
                  className={`h-8 px-3.5 rounded-full text-[11px] font-medium tracking-[0.04em] transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F2F0EB] text-[#060708]'
                      : 'text-[#939AA4] hover:text-[#F2F0EB]'
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Center viewport stays completely unobstructed for the 3D WebGL CurvedWorksReel */}
        <div className="flex-1" aria-hidden="true" />

        {/* Bottom Cinema Plate HUD with Smooth Kinetic Title Swap */}
        <div className="w-full bg-gradient-to-t from-[#060708]/95 via-[#060708]/72 to-transparent pt-10 pb-8 pointer-events-auto">
          <div className="max-w-[1380px] mx-auto px-10 space-y-5">
            <div className="grid grid-cols-12 gap-8 items-end">
              <div className="col-span-7 min-h-[124px] flex flex-col justify-end">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentProject.id}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-2"
                  >
                    <div className="flex items-center gap-3 font-mono-tech text-[11px] tracking-[0.14em] uppercase text-[#939AA4]">
                      <span className="text-[#D9A464]">{currentProject.index}</span>
                      <span>/</span>
                      <span>0{filteredProjects.length}</span>
                      <span className="h-3 w-px bg-white/15" />
                      <span>{currentProject.year}</span>
                      <span className="h-3 w-px bg-white/15" />
                      <span className="text-[#E8C08B]">{currentProject.badge}</span>
                    </div>

                    <div className="flex items-baseline gap-4">
                      <h3 className="font-editorial text-3xl xl:text-[2.65rem] leading-none text-[#F2F0EB] font-normal">
                        {currentProject.title}
                      </h3>
                      <span className="text-sm text-[#939AA4]">{currentProject.role}</span>
                    </div>

                    <p className="text-sm text-[#C6CBD2] max-w-2xl leading-relaxed line-clamp-2">
                      {currentProject.summary}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="col-span-5 flex flex-col items-end gap-3.5">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`metrics-${currentProject.id}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="flex flex-wrap justify-end gap-2"
                  >
                    {currentProject.metrics.map((metric) => (
                      <span
                        key={metric}
                        className="px-2.5 py-1 rounded-full border border-white/12 bg-white/[0.04] font-mono-tech text-[11px] text-[#E4E1DA]"
                      >
                        {metric}
                      </span>
                    ))}
                  </motion.div>
                </AnimatePresence>

                <div className="flex items-center gap-2.5">
                  <Magnetic>
                    <button
                      type="button"
                      data-cursor="view"
                      onClick={() => {
                        playShutterClick();
                        onOpenProject(currentProject.id);
                      }}
                      className="h-10 px-5 rounded-full bg-[#F2F0EB] text-[#060708] hover:bg-[#D9A464] transition-colors text-xs font-semibold tracking-[0.04em] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{t.works.inspectCase}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </Magnetic>

                  {currentProject.liveUrl && liveHref !== '#' && (
                    <a
                      href={liveHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-cursor="open"
                      onClick={() => playShutterClick()}
                      className="h-10 px-4 rounded-full border border-white/20 text-xs font-medium text-[#F2F0EB] hover:border-[#D9A464]/75 hover:text-[#E8C08B] transition-colors inline-flex items-center gap-1.5"
                    >
                      <span>{t.works.visitLive}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}

                  {currentProject.repoUrl && repoHref !== '#' && (
                    <a
                      href={repoHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-cursor="open"
                      onClick={() => playShutterClick()}
                      aria-label={`${currentProject.title} GitHub`}
                      className="h-10 w-10 rounded-full border border-white/18 text-[#F2F0EB] hover:border-[#D9A464]/75 hover:text-[#E8C08B] transition-colors inline-flex items-center justify-center"
                    >
                      <Github className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Interactive Filmstrip Scrubber Bar */}
            <div className="flex items-center gap-2 pt-2 border-t border-white/10">
              {filteredProjects.map((proj, idx) => {
                const isFocused = idx === safeIdx;
                return (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => handleJumpDot(idx)}
                    className={`group flex items-center gap-2 py-1.5 pr-3 transition-colors cursor-pointer ${
                      isFocused ? 'text-[#F2F0EB]' : 'text-[#939AA4] hover:text-[#F2F0EB]'
                    }`}
                  >
                    <span
                      className={`h-0.5 transition-all duration-300 ${
                        isFocused ? 'w-8 bg-[#D9A464]' : 'w-3 bg-white/25 group-hover:w-5'
                      }`}
                    />
                    <span className="font-mono-tech text-[11px] tracking-[0.1em]">
                      {proj.index}
                    </span>
                    <span className="hidden xl:inline text-xs tracking-[0.02em]">
                      {proj.title}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    );
  }

  // === MOBILE / TOUCH / REDUCED-MOTION: NATIVE EDITORIAL GALLERY ===
  return (
    <section
      id="works"
      ref={sectionRef}
      className="relative z-20 bg-[#060708] text-[#F2F0EB] py-20 px-5 sm:px-8 border-t border-white/10"
    >
      <div className="max-w-6xl mx-auto space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <h2 className="font-editorial text-4xl sm:text-5xl text-[#F2F0EB] font-normal">
              {t.works.heading}
            </h2>
            <p className="text-sm sm:text-base text-[#939AA4] leading-relaxed">
              {t.works.subtitle}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={t.works.heading}
            className="flex flex-wrap gap-1.5"
          >
            {t.works.filters.map((filter) => {
              const active = activeFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleFilterClick(filter.id)}
                  className={`h-9 px-4 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F2F0EB] text-[#060708]'
                      : 'border border-white/14 text-[#939AA4] hover:text-[#F2F0EB]'
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {filteredProjects.map((project) => {
            const imgSrc = safeMediaUrl(project.image);
            const liveHref = project.liveUrl ? safeExternalUrl(project.liveUrl) : '#';
            return (
              <article
                key={project.id}
                className="group border-t border-white/14 pt-6 flex flex-col gap-4"
              >
                <button
                  type="button"
                  onClick={() => {
                    playShutterClick();
                    onOpenProject(project.id);
                  }}
                  className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-[#0E1115] border border-white/10 text-left cursor-pointer"
                >
                  {imgSrc && (
                    <img
                      src={imgSrc}
                      alt={`${project.title} interface preview`}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                  )}
                </button>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between font-mono-tech text-[11px] tracking-[0.12em] uppercase text-[#939AA4]">
                    <span>
                      <strong className="text-[#D9A464] font-normal">{project.index}</strong> · {project.year}
                    </span>
                    <span className="text-[#E8C08B]">{project.badge}</span>
                  </div>

                  <h3 className="font-editorial text-2xl sm:text-3xl text-[#F2F0EB] font-normal">
                    {project.title}
                  </h3>

                  <p className="text-sm text-[#939AA4] leading-relaxed">{project.summary}</p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {project.metrics.map((metric) => (
                      <span
                        key={metric}
                        className="px-2.5 py-0.5 rounded-full border border-white/12 font-mono-tech text-[11px] text-[#E4E1DA]"
                      >
                        {metric}
                      </span>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        playShutterClick();
                        onOpenProject(project.id);
                      }}
                      className="h-9 px-4 rounded-full bg-[#F2F0EB] text-[#060708] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{t.works.inspectCase}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>

                    {project.liveUrl && liveHref !== '#' && (
                      <a
                        href={liveHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-9 px-4 rounded-full border border-white/20 text-xs text-[#F2F0EB] inline-flex items-center gap-1.5"
                      >
                        <span>{t.works.visitLive}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
