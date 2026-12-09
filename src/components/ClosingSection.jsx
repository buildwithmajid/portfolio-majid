import React, { useState } from 'react';
import { ArrowUp, ArrowUpRight, Check, Copy, Download, Github, Linkedin, MessageCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { LINKS } from '../data/content';
import { safeExternalUrl } from '../lib/safeUrl';
import { playMechanicalClick, playSoftDetent } from '../lib/sfx';

export default function ClosingSection() {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    playMechanicalClick();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(LINKS.email);
      } else {
        const input = document.createElement('textarea');
        input.value = LINKS.email;
        input.setAttribute('readonly', '');
        input.style.position = 'absolute';
        input.style.left = '-9999px';
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = LINKS.mailto;
    }
  };

  return (
    <footer
      id="contact"
      className="relative scroll-mt-12 bg-[#0B0D0E] paper-grain-dark text-[#F3F1EC] pt-18 pb-16 sm:pt-24 sm:pb-16 border-t border-white/10 overflow-hidden below-fold-section"
    >
      {/* Subtle horological brass reticle behind CTA */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[540px] h-[540px] rounded-full border border-[#C5A267]/12"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] h-[380px] rounded-full border border-dashed border-[#C5A267]/12"
      />

      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-8">
        <div className="max-w-3xl">
          <h2 className="font-editorial text-4xl sm:text-6xl font-medium tracking-tight leading-[1.02] text-[#F3F1EC]">
            {t.closing.heading}
          </h2>
          <p className="mt-4 max-w-xl text-sm sm:text-base leading-relaxed text-[#A7AEB4]">
            {t.closing.subtitle}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCopyEmail}
              className="min-h-11 px-6 rounded-full bg-[#C5A267] hover:bg-[#DEC088] text-[#0B0D0E] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? t.closing.copied : t.closing.copyEmail}</span>
              <span className="hidden sm:inline font-mono-tech text-xs opacity-75">
                · {LINKS.email}
              </span>
            </button>

            <a
              href={LINKS.cvPdf}
              download="CV_Muhammad_Abdul_Majid_Fullstack_AI_2026.pdf"
              onClick={() => playSoftDetent()}
              className="min-h-11 px-5 rounded-full border border-white/18 hover:border-[#C5A267]/65 text-sm font-medium text-[#F3F1EC] inline-flex items-center gap-2 transition-colors"
            >
              <Download className="h-4 w-4 text-[#C5A267]" />
              <span>{t.closing.downloadCv}</span>
            </a>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href={safeExternalUrl(LINKS.linkedin)}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-10 px-4 rounded-full border border-white/14 hover:border-[#C5A267]/60 bg-white/[0.03] text-xs font-mono-tech text-[#D4D8DB] hover:text-[#DEC088] inline-flex items-center gap-2 transition-colors"
            >
              <Linkedin className="h-3.5 w-3.5 text-[#C5A267]" />
              <span>{t.closing.linkedin}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>

            <a
              href={safeExternalUrl(LINKS.github)}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-10 px-4 rounded-full border border-white/14 hover:border-[#C5A267]/60 bg-white/[0.03] text-xs font-mono-tech text-[#D4D8DB] hover:text-[#DEC088] inline-flex items-center gap-2 transition-colors"
            >
              <Github className="h-3.5 w-3.5 text-[#C5A267]" />
              <span>{t.closing.github}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>

            <a
              href={safeExternalUrl(LINKS.whatsapp)}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-10 px-4 rounded-full border border-white/14 hover:border-[#C5A267]/60 bg-white/[0.03] text-xs font-mono-tech text-[#D4D8DB] hover:text-[#DEC088] inline-flex items-center gap-2 transition-colors"
            >
              <MessageCircle className="h-3.5 w-3.5 text-[#C5A267]" />
              <span>{t.closing.whatsapp}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="mt-14 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs font-mono-tech text-[#8E959B]">
          <span>{t.closing.footerNote}</span>
          <a
            href="#top"
            onClick={() => playSoftDetent()}
            className="inline-flex items-center gap-1.5 text-[#C8CCD0] hover:text-[#DEC088] transition-colors"
          >
            <span>{t.closing.backToTop}</span>
            <ArrowUp className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </footer>
  );
}
