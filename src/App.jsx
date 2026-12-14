import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import ErrorBoundary from './components/ErrorBoundary';
import Navbar from './components/Navbar';
import OpeningCurtain from './components/OpeningCurtain';
import CinemaCursor from './components/CinemaCursor';
import CinemaStageCanvas from './components/three/CinemaStageCanvas';
import HeroSection from './components/HeroSection';
import ProjectsShowcase from './components/ProjectsShowcase';
import ProjectDrawer from './components/ProjectDrawer';
import CraftSection from './components/CraftSection';
import BehindTheBuildDeck from './components/BehindTheBuildDeck';
import JourneySection from './components/JourneySection';
import ClosingSection from './components/ClosingSection';
import { detectDeviceTier } from './lib/deviceTier';
import { scrollStore } from './lib/scrollStore';

gsap.registerPlugin(ScrollTrigger);

const NotFoundPage = lazy(() => import('./components/NotFoundPage'));

function HomePage() {
  const { lang, t } = useLanguage();
  const location = useLocation();
  const [activeFilter, setActiveFilter] = useState('all');
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [webglFallback, setWebglFallback] = useState(() => detectDeviceTier().reducedMotion);

  const lenisRef = useRef(null);
  const jumpHandlerRef = useRef(null);

  const filteredProjects = useMemo(() => {
    if (activeFilter === 'all') return t.projects;
    return t.projects.filter((p) => p.categories.includes(activeFilter));
  }, [activeFilter, t.projects]);

  const activeProject = useMemo(
    () => t.projects.find((p) => p.id === activeProjectId) || null,
    [activeProjectId, t.projects]
  );

  const registerJumpHandler = useCallback((fn) => {
    jumpHandlerRef.current = fn;
  }, []);

  const handleJumpToIndex = useCallback((idx) => {
    if (typeof jumpHandlerRef.current === 'function') {
      jumpHandlerRef.current(idx);
    }
  }, []);

  // Master Lenis + GSAP ScrollTrigger Ticker Sync (desktop non-touch non-reduced-motion)
  useEffect(() => {
    const tier = detectDeviceTier();
    if (tier.reducedMotion || tier.isTouch) return undefined;

    const lenis = new Lenis({
      duration: 1.12,
      easing: (x) => Math.min(1, 1.001 - Math.pow(2, -10 * x)),
      smoothWheel: true,
      wheelMultiplier: 0.92,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', (e) => {
      ScrollTrigger.update();
      scrollStore.velocity = Math.max(-2.2, Math.min(2.2, (e.velocity || 0) * 0.045));
      scrollStore.progress = e.progress || 0;
    });

    const onTick = (time) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(onTick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Pause Lenis while Case Study Drawer is open
  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (activeProject) {
      lenis.stop();
    } else {
      lenis.start();
    }
  }, [activeProject]);

  // Sort & refresh ScrollTrigger cleanly after mount, language change, or filter change
  useEffect(() => {
    const timer = window.setTimeout(() => {
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [lang, activeFilter]);

  useEffect(() => {
    let timer = 0;
    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => ScrollTrigger.refresh(), 180);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', onResize);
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
    <div className="min-h-screen bg-[#060708] text-[#F2F0EB] overflow-x-clip">
      <OpeningCurtain />
      <CinemaCursor />
      <CinemaStageCanvas
        projects={filteredProjects}
        onSelectProject={setActiveProjectId}
        onJumpToIndex={handleJumpToIndex}
        onWebglFallback={setWebglFallback}
      />
      <Navbar />
      <main className="relative z-10">
        <HeroSection webglFallback={webglFallback} />
        <ProjectsShowcase
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          filteredProjects={filteredProjects}
          onOpenProject={setActiveProjectId}
          registerJumpHandler={registerJumpHandler}
          webglFallback={webglFallback}
        />
        <CraftSection onOpenProject={setActiveProjectId} />
        <BehindTheBuildDeck onOpenProject={setActiveProjectId} />
        <JourneySection />
      </main>
      <ClosingSection webglFallback={webglFallback} />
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
            <Suspense fallback={<div className="min-h-screen bg-[#060708]" />}>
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
