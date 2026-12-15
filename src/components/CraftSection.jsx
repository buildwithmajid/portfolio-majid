import React, { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { detectDeviceTier } from '../lib/deviceTier';
import { playShutterClick } from '../lib/cinemaAudio';
import { scrollStore } from '../lib/scrollStore';
import AnimatedMetric from './AnimatedMetric';
import OpticalTiltCard from './OpticalTiltCard';

gsap.registerPlugin(ScrollTrigger);

const PILLAR_ROLES = ['UI', 'API', 'AI'];

export default function CraftSection({ onOpenProject }) {
  const { t } = useLanguage();
  const tier = useMemo(() => detectDeviceTier(), []);
  const outerRef = useRef(null);
  const surfaceRef = useRef(null);
  const photoRef = useRef(null);

  useEffect(() => {
    if (!outerRef.current) return undefined;

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: outerRef.current,
        start: 'top bottom',
        end: 'top top',
        scrub: 0.45,
        refreshPriority: 3,
        onUpdate: (self) => {
          scrollStore.craftProgress = self.progress;
          scrollStore.webglActive = false;
          if (self.progress > 0.45) {
            scrollStore.activeChapter = 3;
          }
          if (surfaceRef.current) {
            if (self.progress >= 0.995) {
              surfaceRef.current.style.clipPath = 'none';
            } else {
              const insetX = (1 - self.progress) * (tier.isMobile ? 2.5 : 4.5);
              const radius = (1 - self.progress) * 28;
              surfaceRef.current.style.clipPath = `inset(0% ${insetX.toFixed(2)}% 0% ${insetX.toFixed(2)}% round ${radius.toFixed(1)}px)`;
            }
          }
        },
      });

      ScrollTrigger.create({
        trigger: outerRef.current,
        start: 'top 30%',
        end: 'bottom 30%',
        refreshPriority: 3,
        onEnter: () => {
          scrollStore.activeChapter = 3;
          scrollStore.webglActive = false;
        },
        onEnterBack: () => {
          scrollStore.activeChapter = 3;
          scrollStore.webglActive = false;
        },
        onLeaveBack: () => {
          scrollStore.craftProgress = 0;
        },
      });

      if (photoRef.current && !tier.isMobile) {
        gsap.fromTo(
          photoRef.current,
          { yPercent: -4, scale: 1.12 },
          {
            yPercent: 4,
            scale: 1.1,
            ease: 'none',
            scrollTrigger: {
              trigger: outerRef.current,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
              refreshPriority: 3,
            },
          }
        );
      }

      gsap.utils.toArray('.craft-rule', outerRef.current).forEach((rule) => {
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

      gsap.utils.toArray('.craft-reveal', outerRef.current).forEach((el) => {
        gsap.fromTo(
          el,
          { y: 24, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.78,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 88%',
              once: true,
            },
          }
        );
      });
    }, outerRef);

    return () => ctx.revert();
  }, [tier.isMobile]);

  const portraitSrc = tier.isMobile
    ? '/images/studio-craft-mobile.webp'
    : '/images/studio-craft-2k.webp';

  return (
    <section
      id="craft"
      ref={outerRef}
      className="relative z-30 bg-[var(--surface-canvas)] theme-surface-transition"
    >
      <div
        ref={surfaceRef}
        className="atelier-stage-surface text-[var(--ink-primary)] pt-28 sm:pt-32 pb-20 sm:pb-28 border-t border-[var(--border-hairline)] theme-surface-transition"
      >
        <div className="max-w-[1320px] mx-auto px-5 sm:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            {/* Left Pinned Editorial Column: Studio Portrait + Metric Ledger */}
            <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-8">
              <figure data-agent-layer="3D" className="space-y-3">
                <OpticalTiltCard
                  maxTilt={4.2}
                  className="overflow-hidden rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] aspect-[3/4] shadow-[var(--shadow-editorial)]"
                >
                  <img
                    ref={photoRef}
                    src={portraitSrc}
                    alt="Muhammad Abdul Majid at studio architect desk"
                    loading="lazy"
                    className="w-full h-full object-cover object-center will-change-transform"
                  />
                </OpticalTiltCard>
                <figcaption className="flex items-center justify-between font-mono-tech text-[11px] tracking-[0.1em] uppercase text-[var(--ink-muted)]">
                  <span>{t.craft.portraitCaption}</span>
                  <span>3.80 GPA · UNDIP</span>
                </figcaption>
              </figure>

              <div className="craft-rule h-px w-full bg-[var(--border-hairline)]" />
              <dl data-agent-layer="DB" className="grid grid-cols-2 gap-x-6 gap-y-5 pt-2">
                {t.filmstrip.map((item) => (
                  <div key={item.label} className="space-y-0.5">
                    <dd className="font-editorial text-2xl sm:text-[1.7rem] leading-none text-[var(--ink-primary)]">
                      <AnimatedMetric value={item.metric} />
                    </dd>
                    <dt className="text-[11px] leading-snug text-[var(--ink-muted)] pt-1">
                      {item.label}
                    </dt>
                  </div>
                ))}
              </dl>
            </div>

            {/* Right Editorial Monograph Column */}
            <div className="lg:col-span-7 space-y-12">
              <div data-agent-layer="UI" className="space-y-5">
                <h2 className="font-editorial text-4xl sm:text-5xl xl:text-[3.75rem] leading-[1.02] tracking-[-0.02em] text-[var(--ink-primary)] font-normal">
                  {t.craft.heading}
                </h2>
                <p className="font-editorial text-xl sm:text-2xl leading-snug text-[var(--ink-primary)] opacity-90 max-w-2xl">
                  {t.craft.lead}
                </p>
                <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--ink-muted)] max-w-2xl">
                  {t.craft.bio}
                </p>
              </div>

              {/* Three Hairline-Separated Engineering Pillars */}
              <div>
                {t.craft.pillars.map((pillar, idx) => (
                  <article
                    key={pillar.number}
                    data-agent-layer={PILLAR_ROLES[idx % PILLAR_ROLES.length]}
                    className="craft-reveal"
                  >
                    <div className="craft-rule h-px w-full bg-[var(--border-hairline)]" />
                    <div className="py-8 sm:py-10 space-y-4">
                      <div className="flex items-baseline gap-4">
                        <span className="font-mono-tech text-xs tracking-[0.14em] text-[var(--accent)]">
                          {pillar.number}
                        </span>
                        <h3 className="font-editorial text-2xl sm:text-3xl text-[var(--ink-primary)] font-normal">
                          {pillar.title}
                        </h3>
                      </div>

                      <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--ink-secondary)] max-w-2xl pl-0 sm:pl-9">
                        {pillar.description}
                      </p>

                      <div className="flex flex-wrap gap-1.5 pl-0 sm:pl-9 pt-1">
                        {pillar.tools.map((tool) => (
                          <span
                            key={tool}
                            className="px-2.5 py-1 rounded-full border border-[var(--border-hairline)] bg-[var(--pill-bg)] text-[11px] font-mono-tech text-[var(--ink-secondary)]"
                          >
                            {tool}
                          </span>
                        ))}
                      </div>

                      <div className="pl-0 sm:pl-9 pt-2">
                        <button
                          type="button"
                          data-cursor="view"
                          onClick={() => {
                            playShutterClick();
                            onOpenProject(pillar.proofId);
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.04em] text-[var(--ink-primary)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                        >
                          <span className="text-[var(--ink-muted)] font-normal">{t.craft.ctaPrefix}</span>
                          <span className="underline decoration-[var(--border-strong)] hover:decoration-[var(--accent)]">
                            {pillar.proofLabel}
                          </span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
                <div className="craft-rule h-px w-full bg-[var(--border-hairline)]" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
