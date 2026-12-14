import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ExternalLink, Github, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { safeExternalUrl, safeMediaUrl } from '../lib/safeUrl';
import { playShutterClick } from '../lib/cinemaAudio';
import { scrollStore } from '../lib/scrollStore';

export default function ProjectDrawer({ project, onClose }) {
  const { t } = useLanguage();

  useEffect(() => {
    if (!project) {
      scrollStore.isDrawerOpen = false;
      return undefined;
    }

    scrollStore.isDrawerOpen = true;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        playShutterClick();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      scrollStore.isDrawerOpen = false;
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [project, onClose]);

  const imgSrc = project ? safeMediaUrl(project.image) : '';
  const liveHref = project?.liveUrl ? safeExternalUrl(project.liveUrl) : '#';
  const repoHref = project?.repoUrl ? safeExternalUrl(project.repoUrl) : '#';

  return (
    <AnimatePresence>
      {project && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-project-title"
          className="fixed inset-0 z-50 flex justify-end"
        >
          {/* Cinema Darkroom Scrim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            onClick={() => {
              playShutterClick();
              onClose();
            }}
            className="absolute inset-0 bg-[#060708]/80 backdrop-blur-md"
          />

          {/* Sliding Case Study Monograph */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
            data-lenis-prevent
            className="relative z-10 w-full max-w-2xl h-full bg-[#0C0E11] text-[#F2F0EB] border-l border-white/12 overflow-y-auto shadow-[-24px_0_72px_rgba(0,0,0,0.65)]"
          >
            {/* Sticky Header */}
            <div className="sticky top-0 z-20 flex items-center justify-between px-6 sm:px-8 h-16 bg-[#0C0E11]/90 backdrop-blur-md border-b border-white/10">
              <div className="flex items-center gap-3 font-mono-tech text-[11px] tracking-[0.14em] uppercase text-[#939AA4]">
                <span className="text-[#D9A464]">{project.index}</span>
                <span>{project.year}</span>
                <span className="hidden sm:inline text-[#E8C08B]">· {project.badge}</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  playShutterClick();
                  onClose();
                }}
                aria-label={t.works.drawer.close}
                className="h-9 px-3.5 rounded-full border border-white/16 text-xs text-[#F2F0EB] hover:border-[#D9A464] hover:text-[#E8C08B] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>{t.works.drawer.close}</span>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="px-6 sm:px-8 py-8 space-y-8">
              {/* Hero Visual Plate */}
              {imgSrc && (
                <div className="overflow-hidden rounded-lg border border-white/12 bg-[#060708] aspect-[16/10]">
                  <img
                    src={imgSrc}
                    alt={`${project.title} preview`}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Title & Primary Links */}
              <div className="space-y-4">
                <div>
                  <h2
                    id="drawer-project-title"
                    className="font-editorial text-4xl sm:text-5xl text-[#F2F0EB] font-normal leading-tight"
                  >
                    {project.title}
                  </h2>
                  <p className="text-sm sm:text-base text-[#939AA4] mt-1">{project.role}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {project.metrics.map((metric) => (
                    <span
                      key={metric}
                      className="px-3 py-1 rounded-full border border-white/14 bg-white/[0.03] font-mono-tech text-[11px] text-[#E8C08B]"
                    >
                      {metric}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {project.liveUrl && liveHref !== '#' && (
                    <a
                      href={liveHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => playShutterClick()}
                      className="h-10 px-5 rounded-full bg-[#F2F0EB] text-[#060708] hover:bg-[#D9A464] transition-colors text-xs font-semibold inline-flex items-center gap-2"
                    >
                      <span>{t.works.drawer.liveBtn}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {project.repoUrl && repoHref !== '#' && (
                    <a
                      href={repoHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => playShutterClick()}
                      className="h-10 px-5 rounded-full border border-white/20 text-xs font-medium text-[#F2F0EB] hover:border-[#D9A464] hover:text-[#E8C08B] transition-colors inline-flex items-center gap-2"
                    >
                      <Github className="w-3.5 h-3.5" />
                      <span>{t.works.drawer.repoBtn}</span>
                    </a>
                  )}
                </div>
              </div>

              {/* Architectural Monograph Sections (clean hairlines, zero nested cards) */}
              <div className="divide-y divide-white/10 border-t border-white/10">
                <div className="py-6 space-y-2">
                  <h3 className="font-mono-tech text-[11px] tracking-[0.14em] uppercase text-[#D9A464]">
                    {t.works.drawer.problem}
                  </h3>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-[#D0D4DA]">
                    {project.problem}
                  </p>
                </div>

                <div className="py-6 space-y-2">
                  <h3 className="font-mono-tech text-[11px] tracking-[0.14em] uppercase text-[#D9A464]">
                    {t.works.drawer.architecture}
                  </h3>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-[#D0D4DA]">
                    {project.architecture}
                  </p>
                </div>

                <div className="py-6 space-y-2">
                  <h3 className="font-mono-tech text-[11px] tracking-[0.14em] uppercase text-[#D9A464]">
                    {t.works.drawer.hardestFix}
                  </h3>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-[#F2F0EB]">
                    {project.hardestFix}
                  </p>
                </div>

                <div className="py-6 space-y-3">
                  <h3 className="font-mono-tech text-[11px] tracking-[0.14em] uppercase text-[#D9A464]">
                    {t.works.drawer.outcome}
                  </h3>
                  <ul className="space-y-2.5">
                    {project.outcomes.map((item) => (
                      <li
                        key={item}
                        className="text-sm sm:text-[15px] leading-relaxed text-[#D0D4DA] flex items-start gap-3"
                      >
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D9A464]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="py-6 space-y-3">
                  <h3 className="font-mono-tech text-[11px] tracking-[0.14em] uppercase text-[#D9A464]">
                    {t.works.drawer.stack}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {project.stack.map((tech) => (
                      <span
                        key={tech}
                        className="px-3 py-1 rounded-full border border-white/14 font-mono-tech text-[11px] text-[#E4E1DA]"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
