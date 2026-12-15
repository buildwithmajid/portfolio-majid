import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { useTheme } from '../context/ThemeContext';
import { detectDeviceTier } from '../lib/deviceTier';
import { scrollStore } from '../lib/scrollStore';

/**
 * Lightweight 3D Optical Glass Tilt + Real-Time Specular Studio Sheen + Scroll-Velocity Micro-Inertia.
 * Auto-sleeps its RAF loop when settled (0% idle CPU) and degrades cleanly on touch devices.
 */
export default function OpticalTiltCard({
  children,
  className = '',
  maxTilt = 6.5,
  enableScrollInertia = true,
  as: Component = 'div',
  ...rest
}) {
  const { isLight } = useTheme();
  const tier = useMemo(() => detectDeviceTier(), []);
  const interactive = !tier.isTouch && !tier.isMobile;

  const containerRef = useRef(null);
  const sheenRef = useRef(null);
  const rimRef = useRef(null);
  const isLightRef = useRef(isLight);
  isLightRef.current = isLight;

  const stRef = useRef({
    rx: 0,
    ry: 0,
    trx: 0,
    try: 0,
    gx: 50,
    gy: 50,
    tgx: 50,
    tgy: 50,
    sheen: 0,
    targetSheen: 0,
    hovered: false,
    rafId: 0,
    sleeping: true,
  });

  const tick = useCallback(() => {
    const st = stRef.current;
    const el = containerRef.current;
    if (!el) {
      st.sleeping = true;
      st.rafId = 0;
      return;
    }

    // Add gentle scroll-velocity optical pitch inertia when not hovering
    const scrollPitch =
      enableScrollInertia && !st.hovered
        ? Math.max(-1.6, Math.min(1.6, -(scrollStore.velocity || 0) * 1.15))
        : 0;

    const goalRx = st.trx + scrollPitch;
    const goalRy = st.try;

    st.rx += (goalRx - st.rx) * 0.14;
    st.ry += (goalRy - st.ry) * 0.14;
    st.gx += (st.tgx - st.gx) * 0.16;
    st.gy += (st.tgy - st.gy) * 0.16;
    st.sheen += (st.targetSheen - st.sheen) * 0.14;

    el.style.transform = `perspective(1100px) rotateX(${st.rx.toFixed(3)}deg) rotateY(${st.ry.toFixed(3)}deg)`;

    if (sheenRef.current) {
      const light = isLightRef.current;
      const primary = light ? 'rgba(255, 255, 255, 0.52)' : 'rgba(232, 192, 139, 0.22)';
      const secondary = light ? 'rgba(217, 164, 100, 0.16)' : 'rgba(100, 168, 217, 0.08)';
      sheenRef.current.style.opacity = st.sheen.toFixed(3);
      sheenRef.current.style.background = `radial-gradient(420px circle at ${st.gx.toFixed(1)}% ${st.gy.toFixed(1)}%, ${primary}, ${secondary} 42%, transparent 72%)`;
    }

    if (rimRef.current) {
      const angle = Math.atan2(st.gy - 50, st.gx - 50) * (180 / Math.PI) + 90;
      const rimColor = isLightRef.current
        ? 'rgba(142, 103, 51, 0.42)'
        : 'rgba(232, 192, 139, 0.48)';
      rimRef.current.style.opacity = (st.sheen * 0.85).toFixed(3);
      rimRef.current.style.background = `linear-gradient(${angle.toFixed(1)}deg, ${rimColor}, transparent 42%)`;
    }

    const settled =
      !st.hovered &&
      Math.abs(st.rx) < 0.02 &&
      Math.abs(st.ry) < 0.02 &&
      Math.abs(scrollPitch) < 0.02 &&
      st.sheen < 0.01;

    if (settled) {
      el.style.transform = '';
      if (sheenRef.current) sheenRef.current.style.opacity = '0';
      if (rimRef.current) rimRef.current.style.opacity = '0';
      st.rx = 0;
      st.ry = 0;
      st.sheen = 0;
      st.sleeping = true;
      st.rafId = 0;
      return;
    }

    st.rafId = window.requestAnimationFrame(tick);
  }, [enableScrollInertia]);

  const wake = useCallback(() => {
    const st = stRef.current;
    if (!st.sleeping) return;
    st.sleeping = false;
    st.rafId = window.requestAnimationFrame(tick);
  }, [tick]);

  // Wake smoothly when fast scrolling occurs for tactile micro-inertia
  useEffect(() => {
    if (!interactive || !enableScrollInertia) return undefined;
    const id = window.setInterval(() => {
      if (Math.abs(scrollStore.velocity || 0) > 0.14) {
        wake();
      }
    }, 110);
    return () => {
      window.clearInterval(id);
      if (stRef.current.rafId) window.cancelAnimationFrame(stRef.current.rafId);
    };
  }, [interactive, enableScrollInertia, wake]);

  const handlePointerMove = (e) => {
    if (!interactive || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    const st = stRef.current;
    st.hovered = true;
    st.trx = (0.5 - ny) * (maxTilt * 2);
    st.try = (nx - 0.5) * (maxTilt * 2);
    st.tgx = nx * 100;
    st.tgy = ny * 100;
    st.targetSheen = 1;
    wake();
  };

  const handlePointerLeave = () => {
    const st = stRef.current;
    st.hovered = false;
    st.trx = 0;
    st.try = 0;
    st.targetSheen = 0;
    wake();
  };

  return (
    <Component
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`relative will-change-transform ${className}`}
      style={{ transformStyle: 'preserve-3d' }}
      {...rest}
    >
      {children}
      {/* Specular optical glass studio sheen */}
      <div
        ref={sheenRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] transition-opacity duration-200"
        style={{ opacity: 0 }}
      />
      {/* Directional chamfer rim highlight */}
      <div
        ref={rimRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] p-[1px]"
        style={{
          opacity: 0,
          WebkitMask:
            'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />
    </Component>
  );
}
