import React, { useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight, ExternalLink, Github } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { detectDeviceTier } from '../lib/deviceTier';
import { safeExternalUrl, safeMediaUrl } from '../lib/safeUrl';
import { playShutterClick } from '../lib/cinemaAudio';
import { scrollStore, setFilteredProjectCount } from '../lib/scrollStore';
import Magnetic from './Magnetic';

gsap.registerPlugin(ScrollTrigger);

export default function ProjectsShowcase({
  activeFilter,
  onFilterChange,
  filteredProjects,
  onOpenProject,
}) {
  const { t } = useLanguage();
  const tier = useMemo(() => detectDeviceTier(), []);
  const outerRef = useRef(null);
  const surfaceRef = useRef(null);

  useEffect(() => {
    setFilteredProjectCount(filteredProjects.length);
  }, [filteredProjects.length]);

  useEffect(() => {
    if (!outerRef.current) return undefined;

    const ctx = gsap.context(() => {
      // Smooth architectural shutter expand as Selected Works rises cleanly over Hero
      ScrollTrigger.create({
        trigger: outerRef.current,
        start: 'top bottom',
        end: 'top 25%',
        scrub: 0.4,
        refreshPriority: 4,
        onUpdate: (self) => {
          if (surfaceRef.current) {
            if (self.progress >= 0.995) {
              surfaceRef.current.style.clipPath = 'none';
            } else {
              const insetX = (1 - self.progress) * (tier.isMobile ? 2.0 : 3.8);
              const radius = (1 - self.progress) * 26;
              surfaceRef.current.style.clipPath = `inset(0% ${insetX.toFixed(2)}% 0% ${insetX.toFixed(2)}% round ${radius.toFixed(1)}px)`;
            }
          }
        },
      });

      // Track Act II active chapter cleanly for floating Navbar pill
      ScrollTrigger.create({
        trigger: outerRef.current,
        start: 'top 35%',
        end: 'bottom 35%',
        refreshPriority: 4,
        onEnter: () => {
          scrollStore.activeChapter = 2;
          scrollStore.webglActive = false;
        },
        onEnterBack: () => {
          scrollStore.activeChapter = 2;
          scrollStore.webglActive = false;
        },
      });
    }, outerRef);

    return () => ctx.revert();
  }, [tier.isMobile]);

  const handleFilterClick = (filterId) => {
    playShutterClick();
    onFilterChange(filterId);
  };

  return (
    <section
      id="works"
      ref={outerRef}
      className="relative z-20 bg-transparent"
    >
      <div
        ref={surfaceRef}
        className="bg-[#060708] text-[#F2F0EB] pt-24 sm:pt-32 pb-24 sm:pb-32 border-t border-white/10"
      >
        <div className="max-w-[1320px] mx-auto px-5 sm:px-10 space-y-12 sm:space-y-14">
          {/* Editorial Header + Category Filter Pills */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <h2 className="font-editorial text-4xl sm:text-5xl xl:text-[3.5rem] leading-[1.04] tracking-[-0.02em] text-[#F2F0EB] font-normal">
                {t.works.heading}
              </h2>
              <p className="text-sm sm:text-[15px] text-[#939AA4] leading-relaxed">
                {t.works.subtitle}
              </p>
            </div>

            <div
              role="tablist"
              aria-label={t.works.heading}
              className="flex flex-wrap items-center gap-1.5 p-1 rounded-full optical-glass self-start lg:self-auto"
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
                    className={`h-8 sm:h-9 px-3.5 sm:px-4 rounded-full text-xs font-medium tracking-[0.03em] transition-colors cursor-pointer ${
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

          {/* Clean 2-Column Editorial Showcase Grid with Smooth Reveal Transitions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-14">
            {filteredProjects.map((project, idx) => {
              const imgSrc = safeMediaUrl(project.image);
              const liveHref = project.liveUrl ? safeExternalUrl(project.liveUrl) : '#';
              const repoHref = project.repoUrl ? safeExternalUrl(project.repoUrl) : '#';

              return (
                <motion.article
                  key={`${activeFilter}-${project.id}`}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.48,
                    delay: Math.min(idx * 0.055, 0.24),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="group border-t border-white/14 pt-6 flex flex-col gap-5"
                >
                  <button
                    type="button"
                    data-cursor="view"
                    onClick={() => {
                      playShutterClick();
                      onOpenProject(project.id);
                    }}
                    className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#0E1115] border border-white/10 text-left cursor-pointer"
                  >
                    {imgSrc && (
                      <img
                        src={imgSrc}
                        alt={`${project.title} interface preview`}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035]"
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060708]/55 via-transparent to-transparent opacity-70 group-hover:opacity-45 transition-opacity duration-500"
                    />
                  </button>

                  <div className="space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between font-mono-tech text-[11px] tracking-[0.12em] uppercase text-[#939AA4]">
                        <span>
                          <strong className="text-[#D9A464] font-normal">{project.index}</strong> · {project.year}
                        </span>
                        <span className="text-[#E8C08B]">{project.badge}</span>
                      </div>

                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-editorial text-2xl sm:text-[2rem] leading-tight text-[#F2F0EB] font-normal">
                          {project.title}
                        </h3>
                        <span className="text-xs text-[#939AA4]">{project.role}</span>
                      </div>

                      <p className="text-sm text-[#A9B0B9] leading-relaxed">
                        {project.summary}
                      </p>

                      <div className="flex flex-wrap gap-2 pt-1">
                        {project.metrics.map((metric) => (
                          <span
                            key={metric}
                            className="px-2.5 py-0.5 rounded-full border border-white/12 bg-white/[0.03] font-mono-tech text-[11px] text-[#E4E1DA]"
                          >
                            {metric}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-3">
                      <Magnetic>
                        <button
                          type="button"
                          data-cursor="view"
                          onClick={() => {
                            playShutterClick();
                            onOpenProject(project.id);
                          }}
                          className="h-9 sm:h-10 px-4 sm:px-5 rounded-full bg-[#F2F0EB] text-[#060708] hover:bg-[#D9A464] transition-colors text-xs font-semibold tracking-[0.03em] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>{t.works.inspectCase}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </Magnetic>

                      {project.liveUrl && liveHref !== '#' && (
                        <a
                          href={liveHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-cursor="open"
                          onClick={() => playShutterClick()}
                          className="h-9 sm:h-10 px-4 rounded-full border border-white/18 text-xs font-medium text-[#F2F0EB] hover:border-[#D9A464]/70 hover:text-[#E8C08B] transition-colors inline-flex items-center gap-1.5"
                        >
                          <span>{t.works.visitLive}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}

                      {project.repoUrl && repoHref !== '#' && (
                        <a
                          href={repoHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-cursor="open"
                          onClick={() => playShutterClick()}
                          aria-label={`${project.title} GitHub`}
                          className="h-9 sm:h-10 w-9 sm:w-10 rounded-full border border-white/16 text-[#F2F0EB] hover:border-[#D9A464]/70 hover:text-[#E8C08B] transition-colors inline-flex items-center justify-center"
                        >
                          <Github className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
