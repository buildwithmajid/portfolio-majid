import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Award, ExternalLink } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { safeExternalUrl } from '../lib/safeUrl';
import { playShutterClick } from '../lib/cinemaAudio';
import { scrollStore } from '../lib/scrollStore';

gsap.registerPlugin(ScrollTrigger);

function LedgerGroup({ title, items, roleTag = 'SYS' }) {
  return (
    <div className="pt-10 pb-12">
      <div className="journey-rule h-px w-full bg-[var(--border-hairline)] mb-10" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12">
        <div className="lg:col-span-4">
          <h3 className="font-mono-tech text-xs tracking-[0.16em] uppercase text-[var(--ink-muted)] lg:sticky lg:top-24">
            {title}
          </h3>
        </div>

        <div className="lg:col-span-8 divide-y divide-[var(--border-hairline)]">
          {items.map((item) => (
            <article
              key={`${item.period}-${item.title}`}
              data-agent-layer={roleTag}
              className="journey-row py-6 first:pt-0 last:pb-0 space-y-2"
            >
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                <h4 className="font-editorial text-2xl sm:text-[1.7rem] leading-snug text-[var(--ink-primary)] font-normal">
                  {item.title}
                </h4>
                <span className="font-mono-tech text-[11px] tracking-[0.12em] uppercase text-[var(--accent)] shrink-0">
                  {item.period}
                </span>
              </div>
              <p className="text-sm font-medium text-[var(--ink-secondary)]">{item.subtitle}</p>
              <p className="text-sm leading-relaxed text-[var(--ink-muted)] max-w-2xl">{item.detail}</p>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function JourneySection() {
  const { t } = useLanguage();
  const sectionRef = useRef(null);

  useEffect(() => {
    if (!sectionRef.current) return undefined;
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: sectionRef.current,
        start: 'top 35%',
        end: 'bottom 35%',
        refreshPriority: 2,
        onEnter: () => {
          scrollStore.activeChapter = 4;
          scrollStore.webglActive = false;
        },
        onEnterBack: () => {
          scrollStore.activeChapter = 4;
          scrollStore.webglActive = false;
        },
      });

      gsap.utils.toArray('.journey-rule', sectionRef.current).forEach((rule) => {
        gsap.fromTo(
          rule,
          { scaleX: 0, transformOrigin: 'left center' },
          {
            scaleX: 1,
            duration: 0.9,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: rule,
              start: 'top 90%',
              once: true,
            },
          }
        );
      });

      gsap.utils.toArray('.journey-row', sectionRef.current).forEach((row) => {
        gsap.fromTo(
          row,
          { y: 20, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.72,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: row,
              start: 'top 90%',
              once: true,
            },
          }
        );
      });
    }, sectionRef);
    return () => ctx.revert();
  }, []);

  return (
    <section
      id="journey"
      ref={sectionRef}
      className="relative z-30 atelier-stage-surface text-[var(--ink-primary)] pt-28 sm:pt-32 pb-20 sm:pb-28 border-t border-[var(--border-hairline)] theme-surface-transition"
    >
      <div className="max-w-[1320px] mx-auto px-5 sm:px-10">
        <div data-agent-layer="UI" className="max-w-2xl space-y-4 pb-12">
          <h2 className="font-editorial text-4xl sm:text-5xl xl:text-[3.5rem] leading-[1.04] text-[var(--ink-primary)] font-normal">
            {t.journey.heading}
          </h2>
          <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--ink-muted)]">
            {t.journey.subtitle}
          </p>
        </div>

        <LedgerGroup title={t.journey.groups.education} items={t.journey.education} roleTag="SYS" />
        <LedgerGroup title={t.journey.groups.experience} items={t.journey.experience} roleTag="API" />
        <LedgerGroup title={t.journey.groups.organizations} items={t.journey.organizations} roleTag="UI" />

        {/* Verified Cisco Certifications Ledger */}
        <div className="pt-10">
          <div className="journey-rule h-px w-full bg-[var(--border-hairline)] mb-10" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12">
            <div className="lg:col-span-4">
              <h3 className="font-mono-tech text-xs tracking-[0.16em] uppercase text-[var(--ink-muted)]">
                {t.journey.groups.certifications}
              </h3>
            </div>

            <div data-agent-layer="DB" className="lg:col-span-8 divide-y divide-[var(--border-hairline)]">
              {t.journey.certifications.map((cert) => {
                const verifyHref = safeExternalUrl(cert.url);
                return (
                  <div
                    key={cert.title}
                    className="journey-row py-5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3.5">
                      <span className="mt-0.5 h-8 w-8 rounded-full border border-[var(--border-medium)] inline-flex items-center justify-center shrink-0 text-[var(--accent)]">
                        <Award className="w-4 h-4" />
                      </span>
                      <div>
                        <h4 className="font-editorial text-xl sm:text-2xl text-[var(--ink-primary)] font-normal">
                          {cert.title}
                        </h4>
                        <p className="font-mono-tech text-[11px] tracking-[0.08em] uppercase text-[var(--ink-muted)] mt-0.5">
                          {cert.issuer} · {cert.date}
                        </p>
                      </div>
                    </div>

                    <a
                      href={verifyHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-cursor="open"
                      onClick={() => playShutterClick()}
                      className="h-9 px-4 rounded-full border border-[var(--border-medium)] text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--btn-primary-bg)] hover:text-[var(--btn-primary-ink)] transition-colors inline-flex items-center gap-1.5 self-start sm:self-center shrink-0"
                    >
                      <span>{t.journey.verifyCredly}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
