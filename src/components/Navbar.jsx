import React, { useEffect, useState } from 'react';
import { Download, Volume2, VolumeX } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { LINKS } from '../data/content';
import { isSoundEnabled, playSoftDetent, setSoundEnabled } from '../lib/sfx';

export default function Navbar() {
  const { lang, toggleLang, t } = useLanguage();
  const [scrolled, setScrolled] = useState(false);
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundEnabled(next);
    setSoundOn(next);
    if (next) playSoftDetent();
  };

  const handleToggleLang = () => {
    playSoftDetent();
    toggleLang();
  };

  const navItems = [
    { href: '#works', label: t.nav.works },
    { href: '#craft', label: t.nav.craft },
    { href: '#journey', label: t.nav.journey },
    { href: '#contact', label: t.nav.contact },
  ];

  return (
    <header className="fixed top-0 inset-x-0 z-40 pointer-events-none px-3 sm:px-6 pt-3 sm:pt-4">
      <nav
        aria-label="Primary"
        className={`pointer-events-auto mx-auto max-w-6xl flex items-center justify-between gap-2 rounded-full transition-all duration-300 ${
          scrolled
            ? 'bg-[#0E1113]/88 backdrop-blur-md border border-[#C5A267]/25 px-3.5 sm:px-5 py-2 shadow-[0_14px_34px_rgba(0,0,0,0.45)]'
            : 'bg-transparent border border-transparent px-1 sm:px-2 py-2'
        }`}
      >
        <a
          href="#top"
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 text-[#F3F1EC] group"
        >
          <span className="h-7 w-7 rounded-full border border-[#C5A267]/50 bg-[#14181B] flex items-center justify-center font-editorial text-sm font-semibold tracking-wider text-[#DEC088] group-hover:border-[#DEC088] transition-colors">
            M
          </span>
          <span className="font-editorial text-lg sm:text-xl tracking-wide font-medium">
            Abdul Majid
          </span>
        </a>

        <div className="hidden md:flex items-center gap-6">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-xs tracking-[0.14em] uppercase text-[#C8CCD0] hover:text-[#DEC088] transition-colors whitespace-nowrap"
            >
              {item.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleLang}
            aria-label={t.nav.langSwitch}
            className="h-9 px-2.5 rounded-full border border-white/15 bg-white/5 hover:border-[#C5A267]/55 text-[11px] font-mono-tech tracking-wider text-[#F3F1EC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className={lang === 'en' ? 'text-[#DEC088] font-medium' : 'text-[#8E949A]'}>
              EN
            </span>
            <span className="mx-1 text-white/25">/</span>
            <span className={lang === 'id' ? 'text-[#DEC088] font-medium' : 'text-[#8E949A]'}>
              ID
            </span>
          </button>

          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={soundOn ? t.nav.soundOn : t.nav.soundOff}
            title={soundOn ? t.nav.soundOn : t.nav.soundOff}
            className="h-9 w-9 rounded-full border border-white/15 bg-white/5 hover:border-[#C5A267]/55 flex items-center justify-center text-[#C8CCD0] hover:text-[#DEC088] transition-colors cursor-pointer shrink-0"
          >
            {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>

          <a
            href={LINKS.cvPdf}
            download="CV_Muhammad_Abdul_Majid_Fullstack_AI_2026.pdf"
            onClick={() => playSoftDetent()}
            className="h-9 px-3 sm:px-4 rounded-full bg-[#C5A267] hover:bg-[#DEC088] text-[#0B0D0E] text-xs font-semibold tracking-wide inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.nav.resume}</span>
            <span className="sm:hidden">{t.nav.resumeShort}</span>
          </a>
        </div>
      </nav>
    </header>
  );
}
