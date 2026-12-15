import React, { useEffect, useMemo, useRef } from 'react';
import { detectDeviceTier } from '../lib/deviceTier';
import { scrollStore } from '../lib/scrollStore';

export default function CinemaCursor() {
  const tier = useMemo(() => detectDeviceTier(), []);
  const ringRef = useRef(null);
  const dotRef = useRef(null);
  const labelRef = useRef(null);

  const enabled = !tier.isTouch && !tier.isMobile;

  useEffect(() => {
    if (!enabled) return undefined;

    let mouseX = -100;
    let mouseY = -100;
    let ringX = -100;
    let ringY = -100;
    let visible = false;
    let hoverMode = 'default';
    let lastAppliedMode = '';
    let lastAppliedTheme = '';
    let rafId = 0;
    let sleeping = true;

    const applyStyleState = (mode, isLight) => {
      if (!ringRef.current || !labelRef.current || !dotRef.current) return;
      dotRef.current.style.backgroundColor = isLight ? '#8E6733' : '#D9A464';

      const size =
        mode === 'view' ? 68 : mode === 'open' ? 60 : mode === 'interactive' ? 44 : 32;
      ringRef.current.style.width = `${size}px`;
      ringRef.current.style.height = `${size}px`;

      if (mode === 'view' || mode === 'open') {
        ringRef.current.style.borderColor = isLight
          ? 'rgba(142, 103, 51, 0.85)'
          : 'rgba(217, 164, 100, 0.85)';
        ringRef.current.style.backgroundColor = isLight
          ? 'rgba(17, 19, 22, 0.88)'
          : 'rgba(6, 7, 8, 0.82)';
        labelRef.current.textContent = mode === 'view' ? 'VIEW' : 'OPEN';
        labelRef.current.style.opacity = '1';
      } else if (mode === 'interactive') {
        ringRef.current.style.borderColor = isLight
          ? 'rgba(142, 103, 51, 0.78)'
          : 'rgba(217, 164, 100, 0.72)';
        ringRef.current.style.backgroundColor = isLight
          ? 'rgba(142, 103, 51, 0.1)'
          : 'rgba(217, 164, 100, 0.08)';
        labelRef.current.textContent = '';
        labelRef.current.style.opacity = '0';
      } else {
        ringRef.current.style.borderColor = isLight
          ? 'rgba(17, 19, 22, 0.34)'
          : 'rgba(242, 240, 235, 0.32)';
        ringRef.current.style.backgroundColor = 'transparent';
        labelRef.current.textContent = '';
        labelRef.current.style.opacity = '0';
      }
    };

    const tick = () => {
      ringX += (mouseX - ringX) * 0.18;
      ringY += (mouseY - ringY) * 0.18;

      const isLight = scrollStore.theme === 'light';
      const themeKey = isLight ? 'l' : 'd';

      if (hoverMode !== lastAppliedMode || themeKey !== lastAppliedTheme) {
        lastAppliedMode = hoverMode;
        lastAppliedTheme = themeKey;
        applyStyleState(hoverMode, isLight);
      }

      if (dotRef.current) {
        dotRef.current.style.opacity = visible ? '1' : '0';
        dotRef.current.style.transform = `translate3d(${mouseX - 2.5}px, ${mouseY - 2.5}px, 0)`;
      }

      if (ringRef.current) {
        const size =
          hoverMode === 'view' ? 68 : hoverMode === 'open' ? 60 : hoverMode === 'interactive' ? 44 : 32;
        ringRef.current.style.opacity = visible ? '1' : '0';
        ringRef.current.style.transform = `translate3d(${(ringX - size / 2).toFixed(1)}px, ${(ringY - size / 2).toFixed(1)}px, 0)`;
      }

      // Auto-sleep RAF when ring settles on pointer (0% idle CPU!)
      if (!visible || (Math.abs(mouseX - ringX) < 0.25 && Math.abs(mouseY - ringY) < 0.25)) {
        sleeping = true;
        rafId = 0;
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const wake = () => {
      if (!sleeping) return;
      sleeping = false;
      rafId = window.requestAnimationFrame(tick);
    };

    const onMove = (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!visible) {
        ringX = mouseX;
        ringY = mouseY;
        visible = true;
      }

      const target = e.target instanceof Element ? e.target : null;
      const tagged = target?.closest?.('[data-cursor]');
      if (tagged) {
        hoverMode = tagged.getAttribute('data-cursor') || 'interactive';
      } else if (target?.closest?.('a, button, [role="tab"]')) {
        hoverMode = 'interactive';
      } else {
        hoverMode = 'default';
      }
      wake();
    };

    const onLeave = () => {
      visible = false;
      wake();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60]">
      <div
        ref={ringRef}
        className="fixed top-0 left-0 rounded-full border flex items-center justify-center transition-[width,height,border-color,background-color,opacity] duration-200 ease-out will-change-transform"
        style={{ opacity: 0, width: 32, height: 32 }}
      >
        <span
          ref={labelRef}
          className="font-mono-tech text-[9px] tracking-[0.18em] text-[#E8C08B] transition-opacity duration-150"
          style={{ opacity: 0 }}
        />
      </div>
      <div
        ref={dotRef}
        className="fixed top-0 left-0 w-[5px] h-[5px] rounded-full transition-opacity duration-150 will-change-transform"
        style={{ opacity: 0 }}
      />
    </div>
  );
}
