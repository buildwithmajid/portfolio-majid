import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { safeMediaUrl } from '../lib/safeUrl';
import { playSoftDetent } from '../lib/sfx';

export default function CraftSection({ onOpenProject }) {
  const { t } = useLanguage();
  const portraitSrc = safeMediaUrl('/images/portrait.webp');

  return (
    <section
      id="craft"
      className="relative scroll-mt-12 bg-[#F5F3EE] paper-grain-light text-[#14171A] py-16 sm:py-22 border-b border-[#14171A]/10"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Left 5-col editorial portrait & statement */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <h2 className="font-editorial text-4xl sm:text-5xl font-medium tracking-tight text-[#14171A]">
            {t.craft.heading}
          </h2>
          <p className="mt-4 font-editorial italic text-2xl sm:text-[1.65rem] leading-snug text-[#272D32]">
            {t.craft.lead}
          </p>
          <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-[#4E555B]">
            {t.craft.bio}
          </p>

          <figure className="mt-7 max-w-[260px]">
            <div className="rounded-xl overflow-hidden border border-[#14171A]/14 bg-[#E6E2D8] shadow-[0_14px_30px_rgba(20,23,26,0.08)]">
              {portraitSrc && (
                <img
                  src={portraitSrc}
                  alt={t.craft.portraitCaption}
                  loading="lazy"
                  decoding="async"
                  className="w-full aspect-[4/5] object-cover object-top"
                />
              )}
            </div>
            <figcaption className="mt-2.5 font-mono-tech text-[11px] tracking-wide text-[#5B6268]">
              {t.craft.portraitCaption}
            </figcaption>
          </figure>
        </div>

        {/* Right 7-col 3 concrete engineering pillars */}
        <div className="lg:col-span-7 divide-y divide-[#14171A]/12 border-t border-b border-[#14171A]/12">
          {t.craft.pillars.map((pillar) => (
            <div key={pillar.number} className="py-7 sm:py-8">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="font-editorial text-2xl sm:text-3xl font-medium text-[#14171A]">
                  {pillar.title}
                </h3>
                <span className="font-mono-tech text-xs tracking-[0.18em] text-[#8E6F3A]">
                  {pillar.number}
                </span>
              </div>

              <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#3E454B]">
                {pillar.description}
              </p>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {pillar.tools.map((tool) => (
                  <span
                    key={tool}
                    className="font-mono-tech text-[11px] text-[#2A3036] bg-[#EAE6DC] border border-[#14171A]/10 px-2.5 py-1 rounded"
                  >
                    {tool}
                  </span>
                ))}
              </div>

              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => {
                    playSoftDetent();
                    onOpenProject(pillar.proofId);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-mono-tech tracking-wide text-[#14171A] hover:text-[#8E6F3A] transition-colors cursor-pointer"
                >
                  <span className="text-[#5B6268]">{t.craft.ctaPrefix}</span>
                  <span className="underline underline-offset-4 decoration-[#C5A267]">
                    {pillar.proofLabel}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#8E6F3A]" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
