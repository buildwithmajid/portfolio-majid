import React, { useMemo, useRef } from 'react';
import { detectDeviceTier } from '../lib/deviceTier';

export default function Magnetic({ children, strength = 0.24, maxOffset = 8, className = '' }) {
  const tier = useMemo(() => detectDeviceTier(), []);
  const wrapRef = useRef(null);
  const active = !tier.isTouch && !tier.reducedMotion;

  const handleMove = (e) => {
    if (!active || !wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const tx = Math.max(-maxOffset, Math.min(maxOffset, dx * strength));
    const ty = Math.max(-maxOffset, Math.min(maxOffset, dy * strength));
    wrapRef.current.style.transition = 'transform 0.14s cubic-bezier(0.22, 1, 0.36, 1)';
    wrapRef.current.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
  };

  const handleLeave = () => {
    if (!active || !wrapRef.current) return;
    wrapRef.current.style.transition = 'transform 0.52s cubic-bezier(0.22, 1, 0.36, 1)';
    wrapRef.current.style.transform = 'translate3d(0px, 0px, 0)';
  };

  return (
    <span
      ref={wrapRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`inline-block will-change-transform ${className}`}
    >
      {children}
    </span>
  );
}
