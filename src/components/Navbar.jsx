import React, { useEffect, useState } from 'react';
import { Download, Volume2, VolumeX } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { LINKS } from '../data/content';
import { isSoundEnabled, playShutterClick, setSoundEnabled } from '../lib/cinemaAudio';
import { scrollStore } from '../lib/scrollStore';

export default function Navbar() {
  const { lang, setLang, t } = useLanguage();
  const [soundOn, setSoundOn] = useState(isSoundEnabled());
  const [chapter, setChapter] = useState(1);
  const [overLight, setOverLight] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      const nextChapter = scrollStore.activeChapter || 1;
      setChapter((prev) => (prev === nextChapter ? prev : nextChapter));
      const isLight = nextChapter === 3 || nextChapter === 4;
      setOverLight((prev) => (prev === isLight ? prev : isLight));
    }, 180);
    return () => window.clearInterval(id);
  }, []);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundEnabled(next);
    setSoundOn(next);
  };

  const toggleLang = () => {
    playShutterClick();
    setLang(lang === 'en' ? 'id' : 'en');
  };

  const navItems = [
    { href: '#works', label: t.nav.works },
    { href: '#craft', label: t.nav.craft },
    { href: '#journey', label: t.nav.journey },
    { href: '#contact', label: t.nav.contact },
  ];

  const surfaceClass = overLight
    ? 'optical-glass-light text-[#111316]'
    : 'optical-glass text-[#F2F0EB]';

  const mutedText = overLight ? 'text-[#4C535C] hover:text-[#111316]' : 'text-[#939AA4] hover:text-[#F2F0EB]';
  const dividerBg = overLight ? 'bg-[#111316]/15' : 'bg-white/15';
  const controlBorder = overLight
    ? 'border-[#111316]/15 text-[#111316] hover:bg-[#111316]/6'
    : 'border-white/14 text-[#F2F0EB] hover:bg-white/8';

  return (
    <header className="fixed top-3 sm:top-5 inset-x-0 z-40 flex justify-center px-3 sm:px-6 pointer-events-none">
      <nav
        aria-label="Primary navigation"
        className={`pointer-events-auto flex items-center justify-between gap-2 sm:gap-5 px-3.5 sm:px-5 h-12 sm:h-13 rounded-full transition-colors duration-500 shadow-[0_14px_40px_rgba(0,0,0,0.28)] max-w-4xl w-full ${surfaceClass}`}
      >
        <div className="flex items-center gap-3">
          <a
            href="#top"
            onClick={() => playShutterClick()}
            className="font-editorial text-lg sm:text-xl tracking-[0.06em] leading-none font-medium"
          >
            Majid
          </a>
          <span className={`hidden sm:inline-block h-3.5 w-px ${dividerBg}`} aria-hidden="true" />
          <span
            className={`hidden sm:inline-block font-mono-tech text-[11px] tracking-[0.14em] ${
              overLight ? 'text-[#4C535C]' : 'text-[#939AA4]'
            }`}
          >
            0{chapter} / 05
          </span>
        </div>

        <ul className="hidden md:flex items-center gap-6">
          {navItems.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                onClick={() => playShutterClick()}
                className={`text-xs tracking-[0.08em] uppercase transition-colors ${mutedText}`}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={toggleLang}
            aria-label={t.nav.langSwitch}
            className={`h-8 px-2.5 rounded-full border text-[11px] font-mono-tech tracking-[0.12em] uppercase transition-colors cursor-pointer ${controlBorder}`}
          >
            {lang === 'en' ? 'EN' : 'ID'}
          </button>

          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundOn ? t.nav.soundOn : t.nav.soundOff}
            title={soundOn ? t.nav.soundOn : t.nav.soundOff}
            className={`h-8 w-8 rounded-full border inline-flex items-center justify-center transition-colors cursor-pointer ${controlBorder}`}
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5 text-[#D9A464]" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>

          <a
            href={LINKS.cvPdf}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => playShutterClick()}
            className={`h-8 px-3 sm:px-3.5 rounded-full text-[11px] font-semibold tracking-[0.06em] inline-flex items-center gap-1.5 transition-colors ${
              overLight
                ? 'bg-[#111316] text-[#EAE7E1] hover:bg-[#1E2329]'
                : 'bg-[#F2F0EB] text-[#060708] hover:bg-[#D9A464]'
            }`}
          >
            <Download className="w-3 h-3" />
            <span className="hidden sm:inline">{t.nav.resume}</span>
            <span className="sm:hidden">{t.nav.resumeShort}</span>
          </a>
        </div>
      </nav>
    </header>
  );
}
