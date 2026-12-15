import React, { useEffect, useRef, useState } from 'react';
import { Download, Sparkles, VolumeX } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { LINKS } from '../data/content';
import { getAudioBands, isSoundEnabled, playShutterClick, setSoundEnabled } from '../lib/cinemaAudio';
import { scrollStore } from '../lib/scrollStore';

function AudioEqualizerBars() {
  const barRefs = useRef([]);

  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const bands = getAudioBands();
      for (let i = 0; i < 3; i++) {
        const el = barRefs.current[i];
        if (el) {
          el.style.transform = `scaleY(${bands[i].toFixed(3)})`;
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <span className="inline-flex items-end justify-center gap-[2px] h-3.5 w-3.5" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          ref={(el) => {
            barRefs.current[i] = el;
          }}
          className="w-[2px] h-full rounded-full bg-[var(--accent)] origin-bottom will-change-transform"
          style={{ transform: 'scaleY(0.35)' }}
        />
      ))}
    </span>
  );
}

export default function Navbar({ onStartAgentTour, tourActive = false }) {
  const { lang, setLang, t } = useLanguage();
  const { isLight } = useTheme();
  const [soundOn, setSoundOn] = useState(isSoundEnabled());
  const [chapter, setChapter] = useState(1);

  useEffect(() => {
    const id = window.setInterval(() => {
      const nextChapter = scrollStore.activeChapter || 1;
      setChapter((prev) => (prev === nextChapter ? prev : nextChapter));
      const currentSound = isSoundEnabled();
      setSoundOn((prev) => (prev === currentSound ? prev : currentSound));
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

  return (
    <header className="fixed top-3 sm:top-5 inset-x-0 z-40 flex justify-center pl-3 pr-14 sm:px-16 lg:px-24 pointer-events-none">
      <nav
        aria-label="Primary navigation"
        className="pointer-events-auto flex items-center justify-between gap-2 sm:gap-5 px-3.5 sm:px-5 h-12 sm:h-13 rounded-full optical-glass text-[var(--ink-primary)] transition-colors duration-400 shadow-[var(--shadow-nav)] max-w-4xl w-full"
      >
        <div className="flex items-center gap-3">
          <a
            href="#top"
            onClick={() => playShutterClick()}
            className="font-editorial text-lg sm:text-xl tracking-[0.06em] leading-none font-medium text-[var(--ink-primary)]"
          >
            Majid
          </a>
          <span className="hidden sm:inline-block h-3.5 w-px bg-[var(--border-medium)]" aria-hidden="true" />
          <span className="hidden sm:inline-block font-mono-tech text-[11px] tracking-[0.14em] text-[var(--ink-muted)]">
            0{chapter} / 05
          </span>
        </div>

        <ul className="hidden md:flex items-center gap-6">
          {navItems.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                onClick={() => playShutterClick()}
                className="text-xs tracking-[0.08em] uppercase transition-colors text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {onStartAgentTour && (
            <button
              type="button"
              onClick={onStartAgentTour}
              aria-label={t.nav.agentTourTitle}
              title={t.nav.agentTourTitle}
              aria-pressed={tourActive}
              data-cursor="interactive"
              className={`group h-8 px-2.5 sm:px-3 rounded-full border text-[10.5px] font-mono-tech tracking-[0.08em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                tourActive
                  ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                  : 'border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--accent)]'
              }`}
            >
              <span className="hidden lg:flex items-center -space-x-1" aria-hidden="true">
                <span
                  className="h-2 w-2 rounded-full ring-1 ring-[var(--surface-canvas)]"
                  style={{ backgroundColor: isLight ? '#8E6733' : '#D9A464' }}
                />
                <span
                  className="h-2 w-2 rounded-full ring-1 ring-[var(--surface-canvas)]"
                  style={{ backgroundColor: isLight ? '#2B6CA3' : '#64A8D9' }}
                />
              </span>
              <Sparkles className="w-3 h-3 text-[var(--accent)] lg:hidden" />
              <span className="hidden sm:inline">{t.nav.agentTourStart}</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleLang}
            aria-label={t.nav.langSwitch}
            className="h-8 px-2.5 rounded-full border border-[var(--border-hairline)] text-[var(--ink-primary)] hover:bg-[var(--pill-hover)] text-[11px] font-mono-tech tracking-[0.12em] uppercase transition-colors cursor-pointer"
          >
            {lang === 'en' ? 'EN' : 'ID'}
          </button>

          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundOn ? t.nav.soundOn : t.nav.soundOff}
            title={soundOn ? t.nav.soundOn : t.nav.soundOff}
            className={`h-8 w-8 rounded-full border inline-flex items-center justify-center transition-colors cursor-pointer ${
              soundOn
                ? 'border-[var(--accent)]/70 bg-[var(--accent)]/12 text-[var(--accent)]'
                : 'border-[var(--border-hairline)] text-[var(--ink-primary)] hover:bg-[var(--pill-hover)]'
            }`}
          >
            {soundOn ? <AudioEqualizerBars /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>

          <a
            href={LINKS.cvPdf}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => playShutterClick()}
            className="h-8 px-3 sm:px-3.5 rounded-full text-[11px] font-semibold tracking-[0.06em] inline-flex items-center gap-1.5 transition-colors bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)] hover:bg-[var(--btn-primary-hover-bg)] hover:text-[var(--btn-primary-hover-ink)]"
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
