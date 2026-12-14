import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUp, Check, Copy, Download, ExternalLink } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { LINKS } from '../data/content';
import { detectDeviceTier } from '../lib/deviceTier';
import { safeExternalUrl } from '../lib/safeUrl';
import { playCopyChime, playShutterClick } from '../lib/cinemaAudio';
import { scrollStore } from '../lib/scrollStore';
import Magnetic from './Magnetic';

gsap.registerPlugin(ScrollTrigger);

export default function ClosingSection({ webglFallback = false }) {
  const { t } = useLanguage();
  const tier = useMemo(() => detectDeviceTier(), []);
  const use3dSanctuary = tier.canPinCinema && !webglFallback;
  const outerRef = useRef(null);
  const shutterRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const [videoVisible, setVideoVisible] = useState(false);

  // Lazy-load fallback inline ambient video on mobile/non-WebGL devices
  useEffect(() => {
    if (use3dSanctuary || !tier.canPlayAmbientVideo || !outerRef.current) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVideoVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '320px 0px' }
    );
    io.observe(outerRef.current);
    return () => io.disconnect();
  }, [tier.canPlayAmbientVideo, use3dSanctuary]);

  useEffect(() => {
    if (!outerRef.current) return undefined;
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: outerRef.current,
        start: 'top bottom',
        end: 'top 15%',
        scrub: 0.45,
        refreshPriority: 1,
        onEnter: () => {
          if (use3dSanctuary) scrollStore.webglActive = true;
        },
        onUpdate: (self) => {
          scrollStore.closingProgress = self.progress;
          if (self.progress > 0.25) {
            scrollStore.activeChapter = 5;
            scrollStore.webglActive = use3dSanctuary;
          }
          if (shutterRef.current && !tier.reducedMotion) {
            const insetX = (1 - self.progress) * (tier.isMobile ? 2.5 : 4.5);
            const radius = (1 - self.progress) * 28;
            shutterRef.current.style.clipPath = `inset(0% ${insetX.toFixed(2)}% 0% ${insetX.toFixed(2)}% round ${radius.toFixed(1)}px)`;
          }
        },
        onLeaveBack: () => {
          scrollStore.closingProgress = 0;
          scrollStore.activeChapter = 4;
          scrollStore.webglActive = false;
        },
      });
      if (!tier.reducedMotion) {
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
      }
    }, outerRef);
    return () => ctx.revert();
  }, [tier.isMobile, tier.reducedMotion, t.closing.heading]);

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
      className={`relative z-30 ${use3dSanctuary ? 'bg-transparent' : 'bg-[#EAE7E1]'}`}
    >
      <div
        ref={shutterRef}
        className={`relative overflow-hidden text-[#F2F0EB] pt-28 sm:pt-36 pb-14 will-change-[clip-path] ${
          use3dSanctuary ? 'bg-transparent min-h-svh flex flex-col justify-end' : 'bg-[#060708]'
        }`}
      >
        {/* Mobile/Fallback Inline Ambient Video (Desktop uses live 3D WebGL Sanctuary Portal + Mirror Floor!) */}
        {!use3dSanctuary && videoVisible && tier.canPlayAmbientVideo && (
          <video
            aria-hidden="true"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-38"
          >
            <source src="/media/ambient-finale.mp4" type="video/mp4" />
          </video>
        )}

        {/* Readability Scrim (translucent on Desktop so 3D mirror floor, columns & live VideoTexture shine through!) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 ${
            use3dSanctuary
              ? 'bg-gradient-to-t from-[#06070a]/92 via-[#06070a]/22 to-[#06070a]/42'
              : 'bg-[radial-gradient(circle_at_24%_32%,rgba(217,164,100,0.16),transparent_48%),linear-gradient(to_top,#060708_8%,rgba(6,7,8,0.68)_55%,rgba(6,7,8,0.86)_100%)]'
          }`}
        />

        <div className="relative z-10 max-w-[1320px] mx-auto px-5 sm:px-10 space-y-16">
          <div className="max-w-3xl space-y-6">
            <h2 className="font-editorial text-4xl sm:text-6xl xl:text-[4.8rem] leading-[1.02] tracking-[-0.025em] text-[#F2F0EB] font-normal">
              {t.closing.heading.split(' ').map((word, idx) => (
                <span key={`${word}-${idx}`} className="inline-block overflow-hidden align-bottom mr-[0.26em] pb-1">
                  <span className="closing-word inline-block">{word}</span>
                </span>
              ))}
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-[#B6BCC4] max-w-xl">
              {t.closing.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Magnetic>
                <button
                  type="button"
                  data-cursor="interactive"
                  onClick={handleCopyEmail}
                  className="h-12 px-6 rounded-full bg-[#F2F0EB] text-[#060708] hover:bg-[#D9A464] transition-colors text-xs sm:text-sm font-semibold tracking-[0.03em] inline-flex items-center gap-2 cursor-pointer"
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
                  className="h-12 px-6 rounded-full border border-white/22 bg-[#060708]/55 backdrop-blur-md text-xs sm:text-sm font-medium text-[#F2F0EB] hover:border-[#D9A464] hover:text-[#E8C08B] transition-colors inline-flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>{t.closing.downloadCv}</span>
                </a>
              </Magnetic>
            </div>

            <p className="font-mono-tech text-xs text-[#939AA4] pt-1">{LINKS.email}</p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pt-8 border-t border-white/12">
            <div className="flex flex-wrap items-center gap-6">
              {socialLinks.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-cursor="open"
                  onClick={() => playShutterClick()}
                  className="text-xs sm:text-sm text-[#C6CBD2] hover:text-[#D9A464] transition-colors inline-flex items-center gap-1.5"
                >
                  <span>{item.label}</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                </a>
              ))}
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-6">
              <span className="font-mono-tech text-[11px] tracking-[0.08em] text-[#939AA4]">
                {t.closing.footerNote}
              </span>
              <button
                type="button"
                onClick={handleBackToTop}
                aria-label={t.closing.backToTop}
                className="h-9 px-3.5 rounded-full border border-white/16 text-xs text-[#F2F0EB] hover:border-[#D9A464] hover:text-[#E8C08B] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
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
