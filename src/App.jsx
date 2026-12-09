import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import Lenis from 'lenis';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import ErrorBoundary from './components/ErrorBoundary';
import Navbar from './components/Navbar';
import OpeningCurtain from './components/OpeningCurtain';
import HeroSection from './components/HeroSection';
import ProjectsShowcase from './components/ProjectsShowcase';
import ProjectDrawer from './components/ProjectDrawer';
import KineticFilmstrip from './components/KineticFilmstrip';
import CraftSection from './components/CraftSection';
import BehindTheBuildDeck from './components/BehindTheBuildDeck';
import JourneySection from './components/JourneySection';
import ClosingSection from './components/ClosingSection';
import { detectDeviceTier } from './lib/deviceTier';

const NotFoundPage = lazy(() => import('./components/NotFoundPage'));

function HomePage() {
  const { t } = useLanguage();
  const location = useLocation();
  const [activeProjectId, setActiveProjectId] = useState(null);

  const activeProject = useMemo(
    () => t.projects.find((p) => p.id === activeProjectId) || null,
    [activeProjectId, t.projects]
  );

  // Smooth scroll with Lenis on desktop non-reduced-motion devices
  useEffect(() => {
    const tier = detectDeviceTier();
    if (tier.reducedMotion || tier.isTouch) return undefined;

    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      wheelMultiplier: 0.95,
    });

    let rafId = 0;
    const raf = (time) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    return () => {
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    if (!location.hash) return;
    const targetId = location.hash.slice(1);
    window.requestAnimationFrame(() => {
      const el = document.getElementById(targetId);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    });
  }, [location.hash]);

  return (
    <div className="min-h-screen bg-[#0B0D0E] text-[#F3F1EC] overflow-x-clip">
      <OpeningCurtain />
      <Navbar />
      <main>
        <HeroSection />
        <ProjectsShowcase onOpenProject={setActiveProjectId} />
        <KineticFilmstrip />
        <CraftSection onOpenProject={setActiveProjectId} />
        <BehindTheBuildDeck onOpenProject={setActiveProjectId} />
        <JourneySection />
      </main>
      <ClosingSection />
      <ProjectDrawer project={activeProject} onClose={() => setActiveProjectId(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <LanguageProvider>
          <BrowserRouter>
            <Suspense fallback={<div className="min-h-screen bg-[#0B0D0E]" />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </LanguageProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
