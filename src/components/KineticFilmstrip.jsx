import React, { useRef } from 'react';
import { useInView } from 'framer-motion';
import { useLanguage } from '../context/LanguageContext';

export default function KineticFilmstrip() {
  const { t } = useLanguage();
  const stripRef = useRef(null);
  const inView = useInView(stripRef, { margin: '100px 0px' });

  const renderTrack = (duplicate) => (
    <div
      aria-hidden={duplicate ? 'true' : undefined}
      className="flex items-center gap-4 pr-4 shrink-0"
    >
      {t.filmstrip.map((item, idx) => (
        <div
          key={`${duplicate ? 'dup' : 'main'}-${idx}`}
          className="flex items-center gap-3.5 rounded-xl border border-[#C5A267]/22 bg-[#14171A] px-5 py-3 shrink-0"
        >
          <span className="font-editorial text-2xl sm:text-3xl font-medium text-[#DEC088] whitespace-nowrap">
            {item.metric}
          </span>
          <span className="h-6 w-px bg-white/12" />
          <span className="font-mono-tech text-[11px] tracking-wide text-[#B6BCC1] whitespace-nowrap">
            {item.label}
          </span>
        </div>
      ))}
    </div>
  );

  return (
    <div
      ref={stripRef}
      className="relative bg-[#0B0D0E] py-8 border-b border-white/8 overflow-hidden filmstrip-wrap"
    >
      <div className="transform -rotate-[0.7deg] scale-[1.01]">
        <div
          className="flex w-max filmstrip-track"
          style={{ animationPlayState: inView ? 'running' : 'paused' }}
        >
          {renderTrack(false)}
          {renderTrack(true)}
        </div>
      </div>
    </div>
  );
}
