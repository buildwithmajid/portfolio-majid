import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, BookOpen, Github } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { detectDeviceTier } from '../lib/deviceTier';
import { safeExternalUrl, safeMediaUrl } from '../lib/safeUrl';
import { playSoftDetent } from '../lib/sfx';

function TiltVitrineCard({ project, featured, labels, onOpenProject, isTouch }) {
  const cardRef = useRef(null);
  const sheenRef = useRef(null);
  const rafRef = useRef(0);

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handlePointerMove = (e) => {
    if (isTouch || e.pointerType === 'touch' || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotY = (px - 0.5) * 7;
    const rotX = (0.5 - py) * 6;

    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    rafRef.current = window.requestAnimationFrame(() => {
      if (cardRef.current) {
        cardRef.current.style.transform = `perspective(1100px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateZ(6px)`;
      }
      if (sheenRef.current) {
        sheenRef.current.style.opacity = '1';
        sheenRef.current.style.background = `radial-gradient(circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(222, 192, 136, 0.16), transparent 54%)`;
      }
    });
  };

  const handlePointerLeave = () => {
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    rafRef.current = window.requestAnimationFrame(() => {
      if (cardRef.current) {
        cardRef.current.style.transform = 'perspective(1100px) rotateX(0deg) rotateY(0deg) translateZ(0px)';
      }
      if (sheenRef.current) {
        sheenRef.current.style.opacity = '0';
      }
    });
  };

  const safeImg = safeMediaUrl(project.image);
  const safeLive = project.liveUrl ? safeExternalUrl(project.liveUrl) : '';
  const safeRepo = project.repoUrl ? safeExternalUrl(project.repoUrl) : '';

  return (
    <article
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`group relative rounded-2xl border border-white/10 hover:border-[#C5A267]/50 bg-[#15191C]/92 overflow-hidden transition-[border-color,transform] duration-300 ease-out will-change-transform flex flex-col ${
        featured ? 'md:col-span-2 lg:grid lg:grid-cols-12' : ''
      }`}
    >
      {/* Dynamic specular brass highlight controlled via rAF ref */}
      <div
        ref={sheenRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 opacity-0 transition-opacity duration-300"
      />

      {/* Image stage */}
      <div
        className={`relative overflow-hidden bg-[#0B0D0E] ${
          featured ? 'lg:col-span-7 aspect-[16/10] lg:aspect-auto lg:min-h-[340px]' : 'aspect-[16/10]'
        }`}
      >
        {safeImg && (
          <img
            src={safeImg}
            alt={`${project.title} ${project.role}`}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#15191C] via-transparent to-black/25"
        />
        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
          <span className="font-mono-tech text-[10px] tracking-[0.16em] uppercase text-[#DEC088] bg-[#0B0D0E]/82 border border-[#C5A267]/35 px-2.5 py-1 rounded-full">
            {project.index} · {project.badge}
          </span>
          <span className="font-mono-tech text-[10px] text-[#C8CCD0] bg-[#0B0D0E]/75 px-2.5 py-1 rounded-full border border-white/10">
            {project.year}
          </span>
        </div>
      </div>

      {/* Editorial body */}
      <div
        className={`relative z-10 p-5 sm:p-6 flex flex-col justify-between ${
          featured ? 'lg:col-span-5 lg:p-7' : 'flex-1'
        }`}
      >
        <div>
          <h3 className="font-editorial text-2xl sm:text-[1.75rem] leading-tight text-[#F3F1EC] group-hover:text-[#DEC088] transition-colors">
            {project.title}
          </h3>
          <p className="mt-1 font-mono-tech text-[11px] text-[#C5A267] tracking-wide">
            {project.role}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#B6BCC1]">
            {project.summary}
          </p>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {project.metrics.map((metric) => (
              <span
                key={metric}
                className="font-mono-tech text-[10px] tracking-wide text-[#E2DDD2] bg-white/[0.04] border border-white/10 px-2.5 py-1 rounded-md"
              >
                {metric}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-white/10 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playSoftDetent();
              onOpenProject(project.id);
            }}
            className="min-h-10 px-4 rounded-full bg-[#C5A267] hover:bg-[#DEC088] text-[#0B0D0E] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>{labels.inspectCase}</span>
          </button>

          {safeLive && safeLive !== '#' && (
            <a
              href={safeLive}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => playSoftDetent()}
              className="min-h-10 px-3.5 rounded-full border border-white/16 hover:border-[#C5A267]/60 text-xs font-medium text-[#F3F1EC] inline-flex items-center gap-1 transition-colors"
            >
              <span>{labels.visitLive}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#C5A267]" />
            </a>
          )}

          {safeRepo && safeRepo !== '#' && (
            <a
              href={safeRepo}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => playSoftDetent()}
              className="min-h-10 px-3.5 rounded-full border border-white/14 hover:border-white/40 text-xs font-medium text-[#C8CCD0] hover:text-[#F3F1EC] inline-flex items-center gap-1.5 transition-colors"
            >
              <Github className="h-3.5 w-3.5" />
              <span>{labels.viewCode}</span>
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export default function ProjectsShowcase({ onOpenProject }) {
  const { t } = useLanguage();
  const [filter, setFilter] = useState('all');
  const tier = useMemo(() => detectDeviceTier(), []);

  const visibleProjects = useMemo(() => {
    if (filter === 'all') return t.projects;
    return t.projects.filter((p) => p.categories.includes(filter));
  }, [filter, t.projects]);

  return (
    <section
      id="works"
      className="relative scroll-mt-12 bg-[#121517] paper-grain-dark text-[#F3F1EC] py-16 sm:py-22 border-b border-white/8"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="font-editorial text-4xl sm:text-5xl font-medium tracking-tight text-[#F3F1EC]">
              {t.works.heading}
            </h2>
            <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#A7AEB4]">
              {t.works.subtitle}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={t.works.heading}
            className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-2 pb-1 -mx-1 px-1"
          >
            {t.works.filters.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    playSoftDetent();
                    setFilter(tab.id);
                  }}
                  className={`min-h-10 px-4 rounded-full text-xs font-mono-tech tracking-wide whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#C5A267] text-[#0B0D0E] font-medium'
                      : 'border border-white/14 bg-white/[0.03] text-[#C8CCD0] hover:border-[#C5A267]/50 hover:text-[#F3F1EC]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <motion.div
          layout
          className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6 atelier-perspective"
        >
          {visibleProjects.map((project, idx) => (
            <TiltVitrineCard
              key={project.id}
              project={project}
              featured={filter === 'all' && idx === 0}
              labels={t.works}
              onOpenProject={onOpenProject}
              isTouch={tier.isTouch}
            />
          ))}
        </motion.div>
      </div>
    </section>
  );
}
