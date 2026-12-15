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
import OpticalTiltCard from './OpticalTiltCard';

gsap.registerPlugin(ScrollTrigger);

const PROJECT_AGENT_ROLES = ['API', 'AI', '3D', 'UI', 'AI', 'SYS'];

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
        className="bg-[var(--surface-canvas)] text-[var(--ink-primary)] pt-24 sm:pt-32 pb-24 sm:pb-32 border-t border-[var(--border-hairline)] theme-surface-transition"
      >
        <div className="max-w-[1320px] mx-auto px-5 sm:px-10 space-y-12 sm:space-y-14">
          {/* Editorial Header + Category Filter Pills */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div data-agent-layer="UI" className="space-y-3 max-w-2xl">
              <h2 className="font-editorial text-4xl sm:text-5xl xl:text-[3.5rem] leading-[1.04] tracking-[-0.02em] text-[var(--ink-primary)] font-normal">
                {t.works.heading}
              </h2>
              <p className="text-sm sm:text-[15px] text-[var(--ink-muted)] leading-relaxed">
                {t.works.subtitle}
              </p>
            </div>

            <div
              role="tablist"
              aria-label={t.works.heading}
              data-agent-layer="SYS"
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
                        ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Clean 2-Column Editorial Showcase Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-14">
            {filteredProjects.map((project, idx) => {
              const imgSrc = safeMediaUrl(project.image);
              const liveHref = project.liveUrl ? safeExternalUrl(project.liveUrl) : '#';
              const repoHref = project.repoUrl ? safeExternalUrl(project.repoUrl) : '#';

              return (
                <motion.article
                  key={`${activeFilter}-${project.id}`}
                  data-agent-layer={PROJECT_AGENT_ROLES[idx % PROJECT_AGENT_ROLES.length]}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.48,
                    delay: Math.min(idx * 0.055, 0.24),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="group border-t border-[var(--border-hairline)] pt-6 flex flex-col gap-5"
                >
                  <OpticalTiltCard
                    as="button"
                    type="button"
                    maxTilt={5.8}
                    data-cursor="view"
                    onClick={() => {
                      playShutterClick();
                      onOpenProject(project.id);
                    }}
                    className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-left cursor-pointer shadow-[var(--shadow-editorial)]"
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
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-60 group-hover:opacity-35 transition-opacity duration-500"
                    />
                  </OpticalTiltCard>

                  <div className="space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between font-mono-tech text-[11px] tracking-[0.12em] uppercase text-[var(--ink-muted)]">
                        <span>
                          <strong className="text-[var(--accent)] font-normal">{project.index}</strong> · {project.year}
                        </span>
                        <span className="text-[var(--accent-soft)]">{project.badge}</span>
                      </div>

                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-editorial text-2xl sm:text-[2rem] leading-tight text-[var(--ink-primary)] font-normal">
                          {project.title}
                        </h3>
                        <span className="text-xs text-[var(--ink-muted)]">{project.role}</span>
                      </div>

                      <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                        {project.summary}
                      </p>

                      <div className="flex flex-wrap gap-2 pt-1">
                        {project.metrics.map((metric) => (
                          <span
                            key={metric}
                            className="px-2.5 py-0.5 rounded-full border border-[var(--border-hairline)] bg-[var(--pill-bg)] font-mono-tech text-[11px] text-[var(--ink-secondary)]"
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
                          className="h-9 sm:h-10 px-4 sm:px-5 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)] hover:bg-[var(--btn-primary-hover-bg)] hover:text-[var(--btn-primary-hover-ink)] transition-colors text-xs font-semibold tracking-[0.03em] inline-flex items-center gap-1.5 cursor-pointer"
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
                          className="h-9 sm:h-10 px-4 rounded-full border border-[var(--border-medium)] text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors inline-flex items-center gap-1.5"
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
                          className="h-9 sm:h-10 w-9 sm:w-10 rounded-full border border-[var(--border-medium)] text-[var(--ink-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors inline-flex items-center justify-center"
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
