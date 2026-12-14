import React, { useEffect, useMemo, useRef, useState } from 'react';
import { detectDeviceTier } from '../lib/deviceTier';
import { formatMetricFrame, parseMetricValue } from '../lib/metricParser';

export default function AnimatedMetric({ value, className = '' }) {
  const tier = useMemo(() => detectDeviceTier(), []);
  const parsed = useMemo(() => parseMetricValue(value), [value]);
  const [display, setDisplay] = useState(value);
  const elRef = useRef(null);
  const playedRef = useRef(false);

  useEffect(() => {
    setDisplay(value);
    playedRef.current = false;
  }, [value]);

  useEffect(() => {
    if (!parsed || tier.reducedMotion || !elRef.current) return undefined;

    let rafId = 0;
    const node = elRef.current;

    const io = new IntersectionObserver(
      (entries) => {
        if (playedRef.current || !entries.some((e) => e.isIntersecting)) return;
        playedRef.current = true;
        io.disconnect();

        const duration = 920;
        const start = performance.now();
        const step = (now) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          setDisplay(formatMetricFrame(parsed, eased));
          if (t < 1) {
            rafId = window.requestAnimationFrame(step);
          } else {
            setDisplay(value);
          }
        };
        rafId = window.requestAnimationFrame(step);
      },
      { threshold: 0.35 }
    );

    io.observe(node);
    return () => {
      io.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, [parsed, tier.reducedMotion, value]);

  return (
    <span ref={elRef} className={className}>
      {display}
    </span>
  );
}
