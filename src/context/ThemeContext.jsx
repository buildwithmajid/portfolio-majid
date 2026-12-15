import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { scrollStore } from '../lib/scrollStore';
import { syncAudioThemeAcoustics } from '../lib/cinemaAudio';

const STORAGE_KEY = 'adlmajid-theme';
const ThemeContext = createContext(null);

function readInitialTheme() {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {}
  return 'dark';
}

function syncDocumentTheme(theme) {
  if (typeof document === 'undefined') return;
  const isLight = theme === 'light';
  document.documentElement.dataset.theme = theme;
  const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
  if (colorSchemeMeta) colorSchemeMeta.setAttribute('content', theme);
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) themeColorMeta.setAttribute('content', isLight ? '#EFECE6' : '#060708');
  scrollStore.theme = theme;
  scrollStore.themeTarget = isLight ? 1 : 0;
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(readInitialTheme);
  const [lightWave, setLightWave] = useState(null);

  useEffect(() => {
    syncDocumentTheme(theme);
    // Snap initial mix on first mount so WebGL starts in the exact right theme
    scrollStore.themeMix = theme === 'light' ? 1 : 0;
  }, []);

  useEffect(() => {
    syncDocumentTheme(theme);
    syncAudioThemeAcoustics(theme === 'light');
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {}
  }, [theme]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== STORAGE_KEY) return;
      const next = e.newValue === 'light' ? 'light' : 'dark';
      setThemeState(next);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setTheme = useCallback((nextTheme, origin) => {
    const resolved = nextTheme === 'light' ? 'light' : 'dark';
    setThemeState((prev) => {
      if (prev === resolved) return prev;
      if (origin && typeof window !== 'undefined') {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!reduced) {
          const x = origin.x ?? window.innerWidth - 44;
          const y = origin.y ?? 120;
          const radius = Math.hypot(
            Math.max(x, window.innerWidth - x),
            Math.max(y, window.innerHeight - y)
          );
          setLightWave({ id: Date.now(), x, y, radius, toLight: resolved === 'light' });
        }
      }
      return resolved;
    });
  }, []);

  const toggleTheme = useCallback(
    (origin) => {
      setTheme(theme === 'dark' ? 'light' : 'dark', origin);
    },
    [theme, setTheme]
  );

  useEffect(() => {
    if (!lightWave) return undefined;
    const timer = window.setTimeout(() => setLightWave(null), 680);
    return () => window.clearTimeout(timer);
  }, [lightWave]);

  const value = useMemo(
    () => ({
      theme,
      isLight: theme === 'light',
      isDark: theme === 'dark',
      setTheme,
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
      {lightWave && (
        <div
          key={lightWave.id}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[54] overflow-hidden"
        >
          <span
            className={lightWave.toLight ? 'lamp-wave-light' : 'lamp-wave-dark'}
            style={{
              left: `${lightWave.x}px`,
              top: `${lightWave.y}px`,
              width: `${lightWave.radius * 2}px`,
              height: `${lightWave.radius * 2}px`,
            }}
          />
        </div>
      )}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
