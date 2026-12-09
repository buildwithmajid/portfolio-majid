import React from 'react';
import { ArrowUpRight, Award } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { safeExternalUrl } from '../lib/safeUrl';

function LedgerGroup({ label, items }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 py-8 border-t border-[#14171A]/12">
      <div className="lg:col-span-3">
        <h3 className="font-mono-tech text-xs uppercase tracking-[0.16em] text-[#8E6F3A]">
          {label}
        </h3>
      </div>

      <div className="lg:col-span-9 space-y-6">
        {items.map((item) => (
          <div
            key={`${item.title}-${item.period}`}
            className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-4"
          >
            <div className="sm:col-span-3 font-mono-tech text-xs text-[#5B6268] pt-0.5">
              {item.period}
            </div>
            <div className="sm:col-span-9">
              <div className="font-editorial text-xl sm:text-2xl font-medium text-[#14171A] leading-snug">
                {item.title}
              </div>
              <div className="mt-0.5 text-xs font-mono-tech text-[#5B6268]">{item.subtitle}</div>
              <p className="mt-2 text-sm leading-relaxed text-[#3E454B]">{item.detail}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function JourneySection() {
  const { t } = useLanguage();

  return (
    <section
      id="journey"
      className="relative scroll-mt-12 bg-[#F5F3EE] paper-grain-light text-[#14171A] py-16 sm:py-22 below-fold-section"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl mb-8">
          <h2 className="font-editorial text-4xl sm:text-5xl font-medium tracking-tight text-[#14171A]">
            {t.journey.heading}
          </h2>
          <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#4E555B]">
            {t.journey.subtitle}
          </p>
        </div>

        <LedgerGroup label={t.journey.groups.education} items={t.journey.education} />
        <LedgerGroup label={t.journey.groups.experience} items={t.journey.experience} />
        <LedgerGroup label={t.journey.groups.organizations} items={t.journey.organizations} />

        {/* Verified Cisco Certifications */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 py-8 border-t border-b border-[#14171A]/12">
          <div className="lg:col-span-3">
            <h3 className="font-mono-tech text-xs uppercase tracking-[0.16em] text-[#8E6F3A]">
              {t.journey.groups.certifications}
            </h3>
          </div>

          <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {t.journey.certifications.map((cert) => (
              <a
                key={cert.title}
                href={safeExternalUrl(cert.url)}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-xl border border-[#14171A]/12 hover:border-[#8E6F3A] bg-[#FAF8F4] p-4 flex flex-col justify-between transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[#8E6F3A]">
                    <Award className="h-4 w-4" />
                    <span className="font-mono-tech text-[11px] text-[#5B6268]">{cert.date}</span>
                  </div>
                  <div className="mt-3 font-editorial text-lg font-medium leading-snug text-[#14171A] group-hover:text-[#8E6F3A] transition-colors">
                    {cert.title}
                  </div>
                  <div className="mt-1 font-mono-tech text-[11px] text-[#5B6268]">
                    {cert.issuer}
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-[#14171A]/10 inline-flex items-center gap-1 font-mono-tech text-[11px] text-[#14171A] group-hover:text-[#8E6F3A]">
                  <span>{t.journey.verifyCredly}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </div>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
