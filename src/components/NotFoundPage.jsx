import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function NotFoundPage() {
  const { t } = useLanguage();

  useEffect(() => {
    document.title = `404 | ${t.meta.title}`;
  }, [t.meta.title]);

  return (
    <main className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)] flex items-center justify-center px-6 theme-surface-transition">
      <div className="max-w-md text-center">
        <div className="font-mono-tech text-xs tracking-[0.26em] text-[var(--accent)]">
          {t.notFound.code}
        </div>
        <h1 className="mt-3 font-editorial text-5xl font-normal text-[var(--ink-primary)]">
          {t.notFound.title}
        </h1>
        <p className="mt-3 text-sm text-[var(--ink-muted)]">{t.notFound.desc}</p>
        <Link
          to="/"
          className="mt-7 min-h-11 px-6 rounded-full bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover-bg)] text-[var(--btn-primary-ink)] hover:text-[var(--btn-primary-hover-ink)] text-xs font-semibold inline-flex items-center gap-2 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.notFound.back}</span>
        </Link>
      </div>
    </main>
  );
}
