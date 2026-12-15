import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUp, Check, Copy, Download, ExternalLink } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { LINKS } from '../data/content';
import { detectDeviceTier } from '../lib/deviceTier';
import { safeExternalUrl } from '../lib/safeUrl';
import { playCopyChime, playShutterClick } from '../lib/cinemaAudio';
import { scrollStore } from '../lib/scrollStore';
import Magnetic from './Magnetic';
import StudioPressCard from './StudioPressCard';

gsap.registerPlugin(ScrollTrigger);

export default function ClosingSection() {
  const { t } = useLanguage();
  const { isLight } = useTheme();
  const tier = useMemo(() => detectDeviceTier(), []);
  const outerRef = useRef(null);
  const shutterRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const [videoVisible, setVideoVisible] = useState(false);

  useEffect(() => {
    if (!tier.canPlayAmbientVideo || !outerRef.current) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVideoVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '360px 0px' }
    );
    io.observe(outerRef.current);
    return () => io.disconnect();
  }, [tier.canPlayAmbientVideo]);

  useEffect(() => {
    if (!outerRef.current) return undefined;
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: outerRef.current,
        start: 'top bottom',
        end: 'top 15%',
        scrub: 0.45,
        refreshPriority: 1,
        onUpdate: (self) => {
          scrollStore.closingProgress = self.progress;
          if (self.progress > 0.25) {
            scrollStore.activeChapter = 5;
          }
          if (shutterRef.current) {
            if (self.progress >= 0.995) {
              shutterRef.current.style.clipPath = 'none';
            } else {
              const insetX = (1 - self.progress) * (tier.isMobile ? 2.5 : 4.5);
              const radius = (1 - self.progress) * 28;
              shutterRef.current.style.clipPath = `inset(0% ${insetX.toFixed(2)}% 0% ${insetX.toFixed(2)}% round ${radius.toFixed(1)}px)`;
            }
          }
        },
        onLeaveBack: () => {
          scrollStore.closingProgress = 0;
          scrollStore.activeChapter = 4;
        },
      });

      const words = gsap.utils.toArray('.closing-word', outerRef.current);
      if (words.length > 0) {
        gsap.fromTo(
          words,
          { yPercent: 108, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.85,
            stagger: 0.065,
            ease: 'power4.out',
            scrollTrigger: {
              trigger: outerRef.current,
              start: 'top 78%',
              once: true,
            },
          }
        );
      }
    }, outerRef);
    return () => ctx.revert();
  }, [tier.isMobile, t.closing.heading]);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(LINKS.email);
      setCopied(true);
      playCopyChime();
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      window.location.href = LINKS.mailto;
    }
  };

  const handleBackToTop = () => {
    playShutterClick();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const socialLinks = [
    { label: t.closing.linkedin, href: safeExternalUrl(LINKS.linkedin) },
    { label: t.closing.github, href: safeExternalUrl(LINKS.github) },
    { label: t.closing.whatsapp, href: safeExternalUrl(LINKS.whatsapp) },
  ];

  return (
    <footer
      id="contact"
      ref={outerRef}
      className="relative z-30 bg-[var(--surface-stage)] theme-surface-transition"
    >
      <div
        ref={shutterRef}
        className="relative overflow-hidden bg-[var(--surface-canvas)] text-[var(--ink-primary)] pt-28 sm:pt-36 pb-16 sm:min-h-[88vh] flex flex-col justify-end border-t border-[var(--border-hairline)] theme-surface-transition"
      >
        {/* Subtle Slow Ambient Video Layer */}
        {videoVisible && tier.canPlayAmbientVideo && (
          <video
            aria-hidden="true"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            className={`pointer-events-none absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
              isLight ? 'opacity-10 saturate-50' : 'opacity-34'
            }`}
          >
            <source src="/media/ambient-finale.mp4" type="video/mp4" />
          </video>
        )}

        {/* Adaptive Editorial Readability Scrim */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
            isLight
              ? 'bg-[radial-gradient(circle_at_24%_32%,rgba(142,103,51,0.12),transparent_48%),linear-gradient(to_top,#EFECE6_8%,rgba(239,236,230,0.78)_55%,rgba(239,236,230,0.94)_100%)]'
              : 'bg-[radial-gradient(circle_at_24%_32%,rgba(217,164,100,0.16),transparent_48%),linear-gradient(to_top,#060708_8%,rgba(6,7,8,0.68)_55%,rgba(6,7,8,0.88)_100%)]'
          }`}
        />

        <div className="relative z-10 max-w-[1320px] mx-auto px-5 sm:px-10 space-y-16 w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
            <div data-agent-layer="UI" className="lg:col-span-7 space-y-6">
              <h2 className="font-editorial text-4xl sm:text-6xl xl:text-[4.6rem] leading-[1.02] tracking-[-0.025em] text-[var(--ink-primary)] font-normal">
                {t.closing.heading.split(' ').map((word, idx) => (
                  <span key={`${word}-${idx}`} className="inline-block overflow-hidden align-bottom mr-[0.26em] pb-1">
                    <span className="closing-word inline-block">{word}</span>
                  </span>
                ))}
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-[var(--ink-secondary)] max-w-xl">
                {t.closing.subtitle}
              </p>

              <div data-agent-layer="API" className="flex flex-wrap items-center gap-3 pt-2">
                <Magnetic>
                  <button
                    type="button"
                    data-cursor="interactive"
                    onClick={handleCopyEmail}
                    className="h-12 px-6 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)] hover:bg-[var(--btn-primary-hover-bg)] hover:text-[var(--btn-primary-hover-ink)] transition-colors text-xs sm:text-sm font-semibold tracking-[0.03em] inline-flex items-center gap-2 cursor-pointer"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? t.closing.copied : t.closing.copyEmail}</span>
                  </button>
                </Magnetic>

                <Magnetic strength={0.2}>
                  <a
                    href={LINKS.cvPdf}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-cursor="open"
                    onClick={() => playShutterClick()}
                    className="h-12 px-6 rounded-full border border-[var(--border-medium)] bg-[var(--surface-glass)] backdrop-blur-md text-xs sm:text-sm font-medium text-[var(--ink-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors inline-flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>{t.closing.downloadCv}</span>
                  </a>
                </Magnetic>
              </div>

              <p className="font-mono-tech text-xs text-[var(--ink-muted)] pt-1">{LINKS.email}</p>
            </div>

            <div className="lg:col-span-5 flex lg:justify-end">
              <StudioPressCard />
            </div>
          </div>

          <div
            data-agent-layer="SYS"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pt-8 border-t border-[var(--border-hairline)]"
          >
            <div className="flex flex-wrap items-center gap-6">
              {socialLinks.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-cursor="open"
                  onClick={() => playShutterClick()}
                  className="text-xs sm:text-sm text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors inline-flex items-center gap-1.5"
                >
                  <span>{item.label}</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                </a>
              ))}
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-6">
              <span className="font-mono-tech text-[11px] tracking-[0.08em] text-[var(--ink-muted)]">
                {t.closing.footerNote}
              </span>
              <button
                type="button"
                onClick={handleBackToTop}
                aria-label={t.closing.backToTop}
                className="h-9 px-3.5 rounded-full border border-[var(--border-medium)] text-xs text-[var(--ink-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>{t.closing.backToTop}</span>
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
