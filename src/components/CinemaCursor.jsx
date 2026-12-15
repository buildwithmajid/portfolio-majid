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
    let rafId = 0;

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
    };

    const onLeave = () => {
      visible = false;
    };

    const tick = () => {
      ringX += (mouseX - ringX) * 0.16;
      ringY += (mouseY - ringY) * 0.16;

      const overWebglCard =
        scrollStore.worksPinnedActive &&
        !scrollStore.isDrawerOpen &&
        scrollStore.hoveredProjectIndex >= 0;

      const effectiveMode = overWebglCard ? 'view' : hoverMode;
      const isLight = scrollStore.theme === 'light';

      if (dotRef.current) {
        dotRef.current.style.opacity = visible ? '1' : '0';
        dotRef.current.style.transform = `translate3d(${mouseX - 2.5}px, ${mouseY - 2.5}px, 0)`;
        dotRef.current.style.backgroundColor = isLight ? '#8E6733' : '#D9A464';
      }

      if (ringRef.current && labelRef.current) {
        const size =
          effectiveMode === 'view'
            ? 68
            : effectiveMode === 'open'
              ? 60
              : effectiveMode === 'interactive'
                ? 44
                : 32;

        ringRef.current.style.opacity = visible ? '1' : '0';
        ringRef.current.style.width = `${size}px`;
        ringRef.current.style.height = `${size}px`;
        ringRef.current.style.transform = `translate3d(${ringX - size / 2}px, ${ringY - size / 2}px, 0)`;

        if (effectiveMode === 'view' || effectiveMode === 'open') {
          ringRef.current.style.borderColor = isLight
            ? 'rgba(142, 103, 51, 0.85)'
            : 'rgba(217, 164, 100, 0.85)';
          ringRef.current.style.backgroundColor = isLight
            ? 'rgba(17, 19, 22, 0.86)'
            : 'rgba(6, 7, 8, 0.72)';
          labelRef.current.textContent = effectiveMode === 'view' ? 'VIEW' : 'OPEN';
          labelRef.current.style.opacity = '1';
        } else if (effectiveMode === 'interactive') {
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
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      window.cancelAnimationFrame(rafId);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60]">
      <div
        ref={ringRef}
        className="fixed top-0 left-0 rounded-full border flex items-center justify-center backdrop-blur-[4px] transition-[width,height,border-color,background-color,opacity] duration-200 ease-out will-change-transform"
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
