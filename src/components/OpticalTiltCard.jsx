import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { useTheme } from '../context/ThemeContext';
import { detectDeviceTier } from '../lib/deviceTier';

/**
 * Pure GPU-composited 3D Optical Glass Tilt + Specular Studio Sheen.
 * Zero setInterval timers, zero scroll-time repaints, zero CSS gradient string thrashing,
 * and 0% idle CPU (RAF wakes strictly on direct hover and auto-sleeps on settle).
 */
export default function OpticalTiltCard({
  children,
  className = '',
  maxTilt = 5.5,
  as: Component = 'div',
  ...rest
}) {
  const { isLight } = useTheme();
  const tier = useMemo(() => detectDeviceTier(), []);
  const interactive = !tier.isTouch && !tier.isMobile;

  const containerRef = useRef(null);
  const sheenRef = useRef(null);

  const stRef = useRef({
    rx: 0,
    ry: 0,
    trx: 0,
    try: 0,
    gx: 0,
    gy: 0,
    tgx: 0,
    tgy: 0,
    sheen: 0,
    targetSheen: 0,
    hovered: false,
    rafId: 0,
    sleeping: true,
    rect: null,
  });

  const tick = useCallback(() => {
    const st = stRef.current;
    const el = containerRef.current;
    if (!el) {
      st.sleeping = true;
      st.rafId = 0;
      return;
    }

    st.rx += (st.trx - st.rx) * 0.14;
    st.ry += (st.try - st.ry) * 0.14;
    st.gx += (st.tgx - st.gx) * 0.16;
    st.gy += (st.tgy - st.gy) * 0.16;
    st.sheen += (st.targetSheen - st.sheen) * 0.14;

    el.style.transform = `perspective(1050px) rotateX(${st.rx.toFixed(2)}deg) rotateY(${st.ry.toFixed(2)}deg)`;

    if (sheenRef.current) {
      sheenRef.current.style.opacity = st.sheen.toFixed(3);
      sheenRef.current.style.transform = `translate3d(${st.gx.toFixed(1)}%, ${st.gy.toFixed(1)}%, 0)`;
    }

    if (!st.hovered && Math.abs(st.rx) < 0.03 && Math.abs(st.ry) < 0.03 && st.sheen < 0.01) {
      el.style.transform = '';
      if (sheenRef.current) sheenRef.current.style.opacity = '0';
      st.rx = 0;
      st.ry = 0;
      st.sheen = 0;
      st.sleeping = true;
      st.rafId = 0;
      return;
    }

    st.rafId = window.requestAnimationFrame(tick);
  }, []);

  const wake = useCallback(() => {
    const st = stRef.current;
    if (!st.sleeping) return;
    st.sleeping = false;
    st.rafId = window.requestAnimationFrame(tick);
  }, [tick]);

  useEffect(() => {
    return () => {
      if (stRef.current.rafId) window.cancelAnimationFrame(stRef.current.rafId);
    };
  }, []);

  const handlePointerEnter = () => {
    if (!interactive || !containerRef.current) return;
    stRef.current.rect = containerRef.current.getBoundingClientRect();
  };

  const handlePointerMove = (e) => {
    if (!interactive || !containerRef.current) return;
    const st = stRef.current;
    const rect = st.rect || containerRef.current.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;

    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    st.hovered = true;
    st.trx = (0.5 - ny) * (maxTilt * 2);
    st.try = (nx - 0.5) * (maxTilt * 2);
    st.tgx = (nx - 0.5) * 65;
    st.tgy = (ny - 0.5) * 65;
    st.targetSheen = 1;
    wake();
  };

  const handlePointerLeave = () => {
    const st = stRef.current;
    st.hovered = false;
    st.rect = null;
    st.trx = 0;
    st.try = 0;
    st.tgx = 0;
    st.tgy = 0;
    st.targetSheen = 0;
    wake();
  };

  const sheenGradient = isLight
    ? 'radial-gradient(circle at center, rgba(255,255,255,0.52) 0%, rgba(217,164,100,0.16) 36%, transparent 66%)'
    : 'radial-gradient(circle at center, rgba(232,192,139,0.24) 0%, rgba(100,168,217,0.08) 38%, transparent 66%)';

  return (
    <Component
      ref={containerRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`relative transition-[border-color] duration-300 hover:border-[var(--accent)]/50 ${className}`}
      {...rest}
    >
      {children}
      {/* Static radial sheen layer moved purely on GPU via translate3d (zero per-frame repaint!) */}
      {interactive && (
        <div
          ref={sheenRef}
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[35%] z-10 will-change-transform"
          style={{ opacity: 0, background: sheenGradient }}
        />
      )}
    </Component>
  );
}
