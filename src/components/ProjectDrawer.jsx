import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, CheckCircle2, Github, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { safeExternalUrl, safeMediaUrl } from '../lib/safeUrl';
import { playSoftDetent } from '../lib/sfx';

export default function ProjectDrawer({ project, onClose }) {
  const { t } = useLanguage();

  useEffect(() => {
    if (!project) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [project, onClose]);

  const safeImg = project ? safeMediaUrl(project.image) : '';
  const safeLive = project?.liveUrl ? safeExternalUrl(project.liveUrl) : '';
  const safeRepo = project?.repoUrl ? safeExternalUrl(project.repoUrl) : '';

  return (
    <AnimatePresence>
      {project && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-project-title"
          className="fixed inset-0 z-50 flex justify-end"
        >
          <motion.button
            type="button"
            aria-label={t.works.drawer.close}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/72 cursor-pointer"
          />

          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-2xl h-full bg-[#0E1113] border-l border-[#C5A267]/25 text-[#F3F1EC] overflow-y-auto shadow-[0_0_60px_rgba(0,0,0,0.65)]"
          >
            <div className="sticky top-0 z-20 flex items-center justify-between gap-4 px-5 sm:px-7 py-4 bg-[#0E1113]/95 backdrop-blur-md border-b border-white/10">
              <span className="font-mono-tech text-[11px] tracking-[0.16em] uppercase text-[#DEC088]">
                {project.index} · {project.badge} · {project.year}
              </span>
              <button
                type="button"
                onClick={() => {
                  playSoftDetent();
                  onClose();
                }}
                aria-label={t.works.drawer.close}
                className="h-9 w-9 rounded-full border border-white/15 hover:border-[#C5A267]/60 flex items-center justify-center text-[#D4D8DB] hover:text-[#DEC088] transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 sm:p-8 space-y-6">
              <div>
                <h2
                  id="drawer-project-title"
                  className="font-editorial text-3xl sm:text-4xl font-medium text-[#F3F1EC]"
                >
                  {project.title}
                </h2>
                <p className="mt-1 font-mono-tech text-xs text-[#C5A267]">{project.role}</p>
              </div>

              {safeImg && (
                <div className="rounded-xl overflow-hidden border border-white/12 bg-[#0B0D0E]">
                  <img
                    src={safeImg}
                    alt={`${project.title} preview`}
                    className="w-full h-auto object-cover"
                  />
                </div>
              )}

              <div className="flex flex-wrap gap-2.5">
                {safeLive && safeLive !== '#' && (
                  <a
                    href={safeLive}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-11 px-5 rounded-full bg-[#C5A267] hover:bg-[#DEC088] text-[#0B0D0E] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>{t.works.drawer.liveBtn}</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                )}
                {safeRepo && safeRepo !== '#' && (
                  <a
                    href={safeRepo}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-11 px-5 rounded-full border border-white/18 hover:border-[#C5A267]/60 text-[#F3F1EC] text-xs font-medium inline-flex items-center gap-2 transition-colors"
                  >
                    <Github className="h-4 w-4 text-[#C5A267]" />
                    <span>{t.works.drawer.repoBtn}</span>
                  </a>
                )}
              </div>

              <div className="space-y-5 pt-2">
                <div className="border-t border-white/10 pt-4">
                  <h3 className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#C5A267]">
                    {t.works.drawer.problem}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#C4C9CE]">{project.problem}</p>
                </div>

                <div className="border-t border-white/10 pt-4">
                  <h3 className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#C5A267]">
                    {t.works.drawer.architecture}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#C4C9CE]">
                    {project.architecture}
                  </p>
                </div>

                <div className="rounded-xl border border-[#C5A267]/30 bg-[#14181B] p-4 sm:p-5">
                  <h3 className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#DEC088]">
                    {t.works.drawer.hardestFix}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#E7E3DA]">
                    {project.hardestFix}
                  </p>
                </div>

                <div className="border-t border-white/10 pt-4">
                  <h3 className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#C5A267]">
                    {t.works.drawer.outcome}
                  </h3>
                  <ul className="mt-2.5 space-y-2">
                    {project.outcomes.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-[#D6DADF]">
                        <CheckCircle2 className="h-4 w-4 text-[#C5A267] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-white/10 pt-4">
                  <h3 className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#C5A267]">
                    {t.works.drawer.stack}
                  </h3>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {project.stack.map((tech) => (
                      <span
                        key={tech}
                        className="font-mono-tech text-[11px] text-[#E2DDD2] bg-white/[0.04] border border-white/12 px-2.5 py-1 rounded"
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
