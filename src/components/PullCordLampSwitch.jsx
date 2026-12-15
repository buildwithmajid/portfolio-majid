import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { playLampSwitch } from '../lib/cinemaAudio';
import { scrollStore } from '../lib/scrollStore';
import { detectDeviceTier } from '../lib/deviceTier';

const NODE_COUNT = 9;
const PULL_THRESHOLD = 42;
const MAX_PULL = 72;

function buildSmoothRopePath(nodes) {
  if (nodes.length < 2) return '';
  let d = `M ${nodes[0].x.toFixed(2)} ${nodes[0].y.toFixed(2)}`;
  for (let i = 1; i < nodes.length - 1; i++) {
    const midX = (nodes[i].x + nodes[i + 1].x) * 0.5;
    const midY = (nodes[i].y + nodes[i + 1].y) * 0.5;
    d += ` Q ${nodes[i].x.toFixed(2)} ${nodes[i].y.toFixed(2)}, ${midX.toFixed(2)} ${midY.toFixed(2)}`;
  }
  const last = nodes[nodes.length - 1];
  d += ` L ${last.x.toFixed(2)} ${last.y.toFixed(2)}`;
  return d;
}

export default function PullCordLampSwitch() {
  const { isLight, toggleTheme } = useTheme();
  const { t } = useLanguage();
  const tier = useMemo(() => detectDeviceTier(), []);
  const uid = useId().replace(/:/g, '');

  const svgRef = useRef(null);
  const shadowPathRef = useRef(null);
  const cordPathRef = useRef(null);
  const highlightPathRef = useRef(null);
  const knobGroupRef = useRef(null);
  const glowRef = useRef(null);

  const [hovered, setHovered] = useState(false);
  const [armed, setArmed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [showIntroHint, setShowIntroHint] = useState(false);

  const restLength = tier.isMobile ? 96 : 128;
  const segLen = restLength / (NODE_COUNT - 1);
  const originX = 48;

  const stateRef = useRef({
    nodes: Array.from({ length: NODE_COUNT }, (_, i) => ({
      x: originX,
      y: i * segLen,
      ox: originX,
      oy: i * segLen,
    })),
    dragging: false,
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    dragX: originX,
    dragY: restLength,
    pullDist: 0,
    movedDist: 0,
    rafId: 0,
    sleeping: true,
    lastScrollVel: 0,
  });

  // Gentle discovery hint shortly after hero settles, then hides automatically
  useEffect(() => {
    const showTimer = window.setTimeout(() => setShowIntroHint(true), 2400);
    const hideTimer = window.setTimeout(() => setShowIntroHint(false), 6800);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  const renderDom = useCallback(() => {
    const { nodes, pullDist } = stateRef.current;
    const d = buildSmoothRopePath(nodes);
    if (shadowPathRef.current) shadowPathRef.current.setAttribute('d', d);
    if (cordPathRef.current) cordPathRef.current.setAttribute('d', d);
    if (highlightPathRef.current) highlightPathRef.current.setAttribute('d', d);

    const end = nodes[NODE_COUNT - 1];
    const prev = nodes[NODE_COUNT - 2];
    const angleRad = Math.atan2(end.x - prev.x, Math.max(4, end.y - prev.y));
    const angleDeg = -(angleRad * 180) / Math.PI;

    if (knobGroupRef.current) {
      knobGroupRef.current.setAttribute(
        'transform',
        `translate(${end.x.toFixed(2)} ${end.y.toFixed(2)}) rotate(${angleDeg.toFixed(2)})`
      );
    }

    if (glowRef.current) {
      const boost = Math.min(1, pullDist / PULL_THRESHOLD);
      glowRef.current.setAttribute('opacity', (0.35 + boost * 0.55).toFixed(2));
    }
  }, []);

  const stepPhysics = useCallback(() => {
    const st = stateRef.current;
    const { nodes } = st;
    const damping = 0.948;
    const gravity = 0.62;

    // Integrate Verlet nodes
    for (let i = 1; i < NODE_COUNT; i++) {
      const n = nodes[i];
      if (st.dragging && i === NODE_COUNT - 1) {
        n.x = st.dragX;
        n.y = st.dragY;
        n.ox = st.dragX;
        n.oy = st.dragY;
        continue;
      }
      const vx = (n.x - n.ox) * damping;
      const vy = (n.y - n.oy) * damping;
      n.ox = n.x;
      n.oy = n.y;
      n.x += vx;
      n.y += vy + gravity;
    }

    // Distance constraints (6 iterations for crisp inelastic cord feel when idle, elastic stretch while dragging)
    const activeSegLen = st.dragging
      ? segLen + (Math.max(0, st.dragY - restLength) / (NODE_COUNT - 1)) * 0.96
      : segLen;

    for (let iter = 0; iter < 7; iter++) {
      nodes[0].x = originX;
      nodes[0].y = 0;

      if (st.dragging) {
        nodes[NODE_COUNT - 1].x = st.dragX;
        nodes[NODE_COUNT - 1].y = st.dragY;
      }

      for (let i = 0; i < NODE_COUNT - 1; i++) {
        const a = nodes[i];
        const b = nodes[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (dist - activeSegLen) / dist;

        const aFixed = i === 0;
        const bFixed = st.dragging && i + 1 === NODE_COUNT - 1;

        if (!aFixed && !bFixed) {
          a.x += dx * diff * 0.5;
          a.y += dy * diff * 0.5;
          b.x -= dx * diff * 0.5;
          b.y -= dy * diff * 0.5;
        } else if (aFixed && !bFixed) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else if (!aFixed && bFixed) {
          a.x += dx * diff;
          a.y += dy * diff;
        }
      }
    }

    renderDom();

    // Check kinetic energy to auto-sleep RAF when settled (0% idle CPU)
    let energy = 0;
    for (let i = 1; i < NODE_COUNT; i++) {
      const n = nodes[i];
      energy += Math.abs(n.x - n.ox) + Math.abs(n.y - n.oy);
      energy += Math.abs(n.x - originX) * 0.08;
    }

    if (!st.dragging && energy < 0.08 && Math.abs(nodes[NODE_COUNT - 1].y - restLength) < 0.6) {
      for (let i = 0; i < NODE_COUNT; i++) {
        nodes[i].x = originX;
        nodes[i].y = i * segLen;
        nodes[i].ox = originX;
        nodes[i].oy = i * segLen;
      }
      st.pullDist = 0;
      renderDom();
      st.sleeping = true;
      st.rafId = 0;
      return;
    }

    st.rafId = window.requestAnimationFrame(stepPhysics);
  }, [originX, renderDom, restLength, segLen]);

  const wakePhysics = useCallback(() => {
    const st = stateRef.current;
    if (!st.sleeping) return;
    st.sleeping = false;
    st.rafId = window.requestAnimationFrame(stepPhysics);
  }, [stepPhysics]);

  // Initial geometry paint + subtle scroll-velocity inertia breeze
  useEffect(() => {
    renderDom();
    const interval = window.setInterval(() => {
      const st = stateRef.current;
      if (st.dragging) return;
      const vel = scrollStore.velocity || 0;
      if (Math.abs(vel) > 0.18 && Math.abs(vel - st.lastScrollVel) > 0.12) {
        const push = Math.max(-1.6, Math.min(1.6, vel * 0.55));
        for (let i = 2; i < NODE_COUNT; i++) {
          const factor = i / NODE_COUNT;
          st.nodes[i].ox -= push * factor * 0.9;
        }
        wakePhysics();
      }
      st.lastScrollVel = vel;
    }, 120);

    return () => {
      window.clearInterval(interval);
      if (stateRef.current.rafId) {
        window.cancelAnimationFrame(stateRef.current.rafId);
      }
    };
  }, [renderDom, wakePhysics]);

  const triggerSwitch = useCallback(
    (withTapWhip = false) => {
      const st = stateRef.current;
      const end = st.nodes[NODE_COUNT - 1];
      let origin = { x: window.innerWidth - 44, y: restLength + 18 };
      if (svgRef.current) {
        const rect = svgRef.current.getBoundingClientRect();
        origin = {
          x: rect.left + end.x,
          y: rect.top + end.y,
        };
      }

      // Inject crisp physical S-wave whip impulse (matches real pull-cord snap-back!)
      const dir = isLight ? -1 : 1;
      for (let i = 1; i < NODE_COUNT; i++) {
        const tNorm = i / (NODE_COUNT - 1);
        const wave = Math.sin(tNorm * Math.PI * 1.65) * (withTapWhip ? 4.8 : 6.4) * dir;
        st.nodes[i].ox -= wave;
        st.nodes[i].oy += (withTapWhip ? -5.8 : 7.2) * tNorm;
      }

      if (withTapWhip) {
        st.nodes[NODE_COUNT - 1].y = restLength + 34;
        st.nodes[NODE_COUNT - 1].oy = restLength + 20;
      }

      playLampSwitch(!isLight);
      toggleTheme(origin);
      setShowIntroHint(false);
      wakePhysics();
    },
    [isLight, restLength, toggleTheme, wakePhysics]
  );

  const handlePointerDown = (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.stopPropagation();

    const st = stateRef.current;
    st.dragging = true;
    st.pointerId = e.pointerId;
    st.startClientX = e.clientX;
    st.startClientY = e.clientY;
    st.movedDist = 0;
    st.pullDist = 0;
    st.dragX = originX;
    st.dragY = restLength;

    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
    setShowIntroHint(false);
    wakePhysics();
  };

  const handlePointerMove = (e) => {
    const st = stateRef.current;
    if (!st.dragging || st.pointerId !== e.pointerId) return;

    const dxRaw = e.clientX - st.startClientX;
    const dyRaw = e.clientY - st.startClientY;
    st.movedDist = Math.hypot(dxRaw, dyRaw);

    // Tactile rubber resistance when pulling down
    const dampedY = dyRaw > 0 ? Math.tanh(dyRaw / 82) * MAX_PULL : Math.max(-14, dyRaw * 0.25);
    const dampedX = Math.tanh(dxRaw / 65) * 34;

    st.pullDist = Math.max(0, dampedY);
    st.dragX = originX + dampedX;
    st.dragY = restLength + dampedY;

    const nowArmed = st.pullDist >= PULL_THRESHOLD;
    setArmed((prev) => (prev === nowArmed ? prev : nowArmed));
  };

  const handlePointerUp = (e) => {
    const st = stateRef.current;
    if (!st.dragging || st.pointerId !== e.pointerId) return;

    e.currentTarget.releasePointerCapture?.(e.pointerId);
    const pulledEnough = st.pullDist >= PULL_THRESHOLD;
    const wasQuickTap = st.movedDist < 12;

    st.dragging = false;
    st.pointerId = null;
    st.pullDist = 0;
    setDragging(false);
    setArmed(false);

    if (pulledEnough) {
      triggerSwitch(false);
    } else if (wasQuickTap) {
      triggerSwitch(true);
    } else {
      // Released early before threshold: gentle bounce back
      wakePhysics();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerSwitch(true);
    }
  };

  const ariaLabel = isLight ? t.nav.lampToDark : t.nav.lampToLight;
  const hintText = isLight ? t.nav.lampHintDark : t.nav.lampHintLight;
  const showHintPill = (hovered || dragging || showIntroHint) && !tier.isMobile;

  return (
    <div
      className="fixed top-0 -right-5 sm:right-3 lg:right-9 z-[46] pointer-events-none select-none"
      style={{ width: 96, height: restLength + MAX_PULL + 64 }}
    >
      {/* Subtle architectural tooltip pill to the left of the brass pendant */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute right-[62px] whitespace-nowrap px-2.5 py-1 rounded-full font-mono-tech text-[10px] tracking-[0.12em] uppercase transition-all duration-300 ${
          isLight
            ? 'bg-[#F7F4EE]/92 border border-[#14171C]/18 shadow-[0_6px_18px_rgba(20,23,28,0.12)]'
            : 'optical-glass'
        } ${
          showHintPill ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-2'
        }`}
        style={{
          top: restLength - 4,
          color: armed ? 'var(--accent)' : 'var(--ink-primary)',
          borderColor: armed ? 'var(--accent)' : isLight ? 'rgba(20,23,28,0.18)' : 'var(--border-hairline)',
        }}
      >
        {hintText}
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 96 ${restLength + MAX_PULL + 64}`}
        width="96"
        height={restLength + MAX_PULL + 64}
        className="overflow-visible block"
      >
        <defs>
          {/* High-DPI machined brass metallic gradient */}
          <linearGradient id={`brass-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isLight ? '#D4A86A' : '#F7E1B8'} />
            <stop offset="38%" stopColor={isLight ? '#9A7038' : '#D9A464'} />
            <stop offset="76%" stopColor={isLight ? '#6B4A20' : '#966A34'} />
            <stop offset="100%" stopColor={isLight ? '#3B2812' : '#573B1A'} />
          </linearGradient>

          {/* Cord sheen gradient */}
          <linearGradient id={`cord-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={isLight ? '#6E685F' : '#8E8577'} />
            <stop offset="60%" stopColor={isLight ? '#3F3A34' : '#C8B89E'} />
            <stop offset="100%" stopColor={isLight ? '#8E6733' : '#D9A464'} />
          </linearGradient>

          {/* Warm studio tungsten halo around knob */}
          <radialGradient id={`halo-${uid}`} cx="50%" cy="50%" r="50%">
            <stop
              offset="0%"
              stopColor={isLight ? '#8E6733' : '#F5CE8D'}
              stopOpacity={isLight ? '0.28' : '0.62'}
            />
            <stop
              offset="55%"
              stopColor={isLight ? '#8E6733' : '#D9A464'}
              stopOpacity={isLight ? '0.08' : '0.18'}
            />
            <stop offset="100%" stopColor="#D9A464" stopOpacity="0" />
          </radialGradient>

          <filter id={`drop-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow
              dx="0"
              dy="3"
              stdDeviation="2.5"
              floodColor={isLight ? '#111316' : '#000000'}
              floodOpacity={isLight ? '0.22' : '0.55'}
            />
          </filter>
        </defs>

        {/* Ceiling brass escutcheon mount anchored flush to top viewport edge */}
        <g aria-hidden="true">
          <rect
            x={originX - 9}
            y="0"
            width="18"
            height="4"
            rx="1.5"
            fill={`url(#brass-${uid})`}
          />
          <path
            d={`M ${originX - 5} 4 L ${originX + 5} 4 L ${originX + 3} 9 L ${originX - 3} 9 Z`}
            fill={`url(#brass-${uid})`}
          />
        </g>

        {/* Soft ambient cord shadow */}
        <path
          ref={shadowPathRef}
          d={`M ${originX} 0 L ${originX} ${restLength}`}
          fill="none"
          stroke={isLight ? 'rgba(17,19,22,0.16)' : 'rgba(0,0,0,0.6)'}
          strokeWidth="3.2"
          strokeLinecap="round"
          transform="translate(1.2, 1.5)"
          aria-hidden="true"
        />

        {/* Primary braided cord */}
        <path
          ref={cordPathRef}
          d={`M ${originX} 0 L ${originX} ${restLength}`}
          fill="none"
          stroke={`url(#cord-${uid})`}
          strokeWidth="1.75"
          strokeLinecap="round"
          aria-hidden="true"
        />

        {/* Ultra-crisp 0.55px specular highlight thread */}
        <path
          ref={highlightPathRef}
          d={`M ${originX} 0 L ${originX} ${restLength}`}
          fill="none"
          stroke={isLight ? 'rgba(255,255,255,0.45)' : 'rgba(255,244,224,0.52)'}
          strokeWidth="0.55"
          strokeLinecap="round"
          strokeDasharray="3 3"
          aria-hidden="true"
        />

        {/* Weighted Machined-Brass Pull Finial (Interactive Handle) */}
        <g
          ref={knobGroupRef}
          transform={`translate(${originX} ${restLength})`}
          role="switch"
          aria-checked={isLight}
          aria-label={ariaLabel}
          tabIndex={0}
          data-cursor="interactive"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          onKeyDown={handleKeyDown}
          className={`pointer-events-auto focus:outline-none ${
            dragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{ touchAction: 'none' }}
        >
          {/* Generous invisible hit area for effortless grabbing & tapping */}
          <circle cx="0" cy="14" r="28" fill="transparent" />

          {/* Warm luminous tungsten aura */}
          <circle
            ref={glowRef}
            cx="0"
            cy="14"
            r={armed ? 26 : hovered ? 22 : 17}
            fill={`url(#halo-${uid})`}
            opacity="0.45"
            className="transition-[r] duration-300"
          />

          {/* Brass finial body with realistic bevels */}
          <g filter={`url(#drop-${uid})`}>
            {/* Top crimp ring */}
            <circle cx="0" cy="0" r="2.6" fill={`url(#brass-${uid})`} />
            {/* Neck collar */}
            <rect x="-2.2" y="2.2" width="4.4" height="3.2" rx="1" fill={`url(#brass-${uid})`} />
            {/* Tapered luxury cylindrical/teardrop brass weight */}
            <path
              d="M -3.4 5.4 C -5.4 9.5, -5.8 18.5, -4.6 22.8 C -3.5 26.2, 3.5 26.2, 4.6 22.8 C 5.8 18.5, 5.4 9.5, 3.4 5.4 Z"
              fill={`url(#brass-${uid})`}
              stroke={armed ? '#FFF2D6' : 'rgba(255,245,224,0.28)'}
              strokeWidth={armed ? '0.9' : '0.5'}
            />
            {/* Chamfered horizontal machined groove */}
            <line
              x1="-4.4"
              y1="10.2"
              x2="4.4"
              y2="10.2"
              stroke={isLight ? 'rgba(255,255,255,0.35)' : 'rgba(255,248,232,0.55)'}
              strokeWidth="0.6"
            />
            {/* Specular highlight bar along left bevel */}
            <path
              d="M -2.3 7.5 C -3.4 11.5, -3.5 17.5, -2.6 21.2"
              fill="none"
              stroke="rgba(255,250,240,0.68)"
              strokeWidth="0.95"
              strokeLinecap="round"
            />
            {/* Glowing tungsten indicator dot at center of finial */}
            <circle
              cx="0"
              cy="16.5"
              r={armed ? '2.4' : '1.9'}
              fill={isLight ? '#1F2329' : '#FFF4D4'}
              stroke={isLight ? 'rgba(255,255,255,0.45)' : '#F5CE8D'}
              strokeWidth="0.6"
            />
          </g>
        </g>
      </svg>
    </div>
  );
}
