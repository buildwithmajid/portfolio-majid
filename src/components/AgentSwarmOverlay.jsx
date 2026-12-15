import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { detectDeviceTier } from '../lib/deviceTier';
import {
  isSoundEnabled,
  playBlueprintTick,
  playShutterClick,
  setSoundEnabled,
} from '../lib/cinemaAudio';
import { scrollStore } from '../lib/scrollStore';

// Editorial Atelier palette for persistent agent crew (adapts cleanly to Dark & Light themes)
const AGENT_SPECS_DARK = [
  { id: 0, role: 'UI', color: '#D9A464', ink: '#060708', fill: 'rgba(217, 164, 100, 0.10)' },
  { id: 1, role: '3D', color: '#E8C08B', ink: '#060708', fill: 'rgba(232, 192, 139, 0.09)' },
  { id: 2, role: 'AI', color: '#64A8D9', ink: '#060708', fill: 'rgba(100, 168, 217, 0.11)' },
  { id: 3, role: 'API', color: '#94ADC7', ink: '#060708', fill: 'rgba(148, 173, 199, 0.09)' },
  { id: 4, role: 'DB', color: '#CC8A64', ink: '#060708', fill: 'rgba(204, 138, 100, 0.10)' },
  { id: 5, role: 'SYS', color: '#D6D2C9', ink: '#060708', fill: 'rgba(214, 210, 201, 0.08)' },
  { id: 6, role: 'TYPE', color: '#E2B478', ink: '#060708', fill: 'rgba(226, 180, 120, 0.09)' },
  { id: 7, role: 'GRID', color: '#7BB6DF', ink: '#060708', fill: 'rgba(123, 182, 223, 0.10)' },
  { id: 8, role: 'UX', color: '#C9955C', ink: '#060708', fill: 'rgba(201, 149, 92, 0.09)' },
  { id: 9, role: 'CSS', color: '#A5B8CB', ink: '#060708', fill: 'rgba(165, 184, 203, 0.08)' },
  { id: 10, role: 'AI', color: '#5D9FD1', ink: '#060708', fill: 'rgba(93, 159, 209, 0.10)' },
  { id: 11, role: 'UI', color: '#DFB071', ink: '#060708', fill: 'rgba(223, 176, 113, 0.09)' },
];

const AGENT_SPECS_LIGHT = [
  { id: 0, role: 'UI', color: '#8E6733', ink: '#FAF8F4', fill: 'rgba(142, 103, 51, 0.10)' },
  { id: 1, role: '3D', color: '#A97B3E', ink: '#FAF8F4', fill: 'rgba(169, 123, 62, 0.09)' },
  { id: 2, role: 'AI', color: '#2B6CA3', ink: '#FAF8F4', fill: 'rgba(43, 108, 163, 0.10)' },
  { id: 3, role: 'API', color: '#4B637D', ink: '#FAF8F4', fill: 'rgba(75, 99, 125, 0.09)' },
  { id: 4, role: 'DB', color: '#9C5B39', ink: '#FAF8F4', fill: 'rgba(156, 91, 57, 0.09)' },
  { id: 5, role: 'SYS', color: '#383E47', ink: '#FAF8F4', fill: 'rgba(56, 62, 71, 0.08)' },
  { id: 6, role: 'TYPE', color: '#996D34', ink: '#FAF8F4', fill: 'rgba(153, 109, 52, 0.09)' },
  { id: 7, role: 'GRID', color: '#3574A8', ink: '#FAF8F4', fill: 'rgba(53, 116, 168, 0.09)' },
  { id: 8, role: 'UX', color: '#855D2B', ink: '#FAF8F4', fill: 'rgba(133, 93, 43, 0.09)' },
  { id: 9, role: 'CSS', color: '#536A82', ink: '#FAF8F4', fill: 'rgba(83, 106, 130, 0.08)' },
  { id: 10, role: 'AI', color: '#266194', ink: '#FAF8F4', fill: 'rgba(38, 97, 148, 0.10)' },
  { id: 11, role: 'UI', color: '#9F743A', ink: '#FAF8F4', fill: 'rgba(159, 116, 58, 0.09)' },
];

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function cubicBezier(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  return (
    mt * mt * mt * p0 +
    3 * mt * mt * t * p1 +
    3 * mt * t * t * p2 +
    t * t * t * p3
  );
}

// =========================================================================
// SMART FULL-DOM EDITORIAL LAYER SCANNER
// Automatically discovers EVERY crisp UI block across Hero, Works, Craft,
// Behind the Build, Journey, and Closing (sorted top-to-bottom, left-to-right).
// =========================================================================
const LAYER_SELECTOR = [
  'main h1',
  'main h2',
  'main h3',
  'main h4',
  'main p',
  'main figure',
  'main [role="tablist"]',
  'main dl > div',
  'main article > button:first-child',
  'main article > div > button',
  'main article img',
  'main article span.rounded-full',
  'main a',
  'main button',
  'footer h2',
  'footer p',
  'footer a',
  'footer button',
  'footer [data-agent-layer="3D"]',
  '[data-agent-section="hero"]',
].join(', ');

function inferLayerKind(el) {
  const tag = el.tagName;
  if (tag === 'H1' || tag === 'H2' || tag === 'H3' || tag === 'H4' || tag === 'P') {
    return 'text';
  }
  if (
    tag === 'FIGURE' ||
    el.querySelector('img') ||
    el.getAttribute('data-agent-layer') === '3D'
  ) {
    return 'media';
  }
  if (tag === 'BUTTON' || tag === 'A' || el.getAttribute('role') === 'tablist') {
    return 'control';
  }
  return 'block';
}

function scanAllPageLayers() {
  if (typeof document === 'undefined') return [];
  const vw = window.innerWidth;
  const scrollY = window.scrollY || 0;
  const raw = Array.from(document.querySelectorAll(LAYER_SELECTOR));
  const seen = new Set();
  const candidates = [];

  for (const el of raw) {
    if (seen.has(el)) continue;
    // Never scan fixed overlays, navbars, drawers, or hidden elements
    if (el.closest('header, [role="dialog"], [data-agent-ignore]')) continue;
    // Avoid selecting tiny buttons/links inside the flipped back face of 3D press card
    if (el.closest('[data-agent-layer="3D"]') && el.getAttribute('data-agent-layer') !== '3D') {
      continue;
    }

    const r = el.getBoundingClientRect();
    if (r.width < 26 || r.height < 12) continue;
    if (r.width > vw * 0.96 && r.height > 780) continue; // skip whole-section containers
    if (r.right < 0 || r.left > vw) continue;

    seen.add(el);
    candidates.push({
      el,
      docTop: r.top + scrollY,
      docLeft: r.left,
      width: r.width,
      height: r.height,
      kind: inferLayerKind(el),
      role: el.getAttribute('data-agent-layer') || '',
    });
  }

  // Deduplicate tightly nested wrappers so both container AND sole child aren't double-boxed
  const filtered = [];
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const hasTightChild = candidates.some(
      (other) =>
        other !== c &&
        c.el.contains(other.el) &&
        Math.abs(other.width - c.width) < 28 &&
        Math.abs(other.height - c.height) < 28
    );
    if (hasTightChild) continue;
    filtered.push(c);
  }

  // Sort strictly in natural visual reading order (top-to-bottom bands of 28px, then left-to-right)
  filtered.sort((a, b) => {
    const bandDiff = Math.floor(a.docTop / 28) - Math.floor(b.docTop / 28);
    if (bandDiff !== 0) return bandDiff;
    return a.docLeft - b.docLeft;
  });

  return filtered;
}

function clearAllTourAttributes() {
  if (typeof document === 'undefined') return;
  delete document.documentElement.dataset.agentTour;
  document.querySelectorAll('[data-tour-state]').forEach((el) => {
    el.removeAttribute('data-tour-state');
  });
}

// =========================================================================
// HIGH-DPI VECTOR RENDERERS (Zero CPU shadowBlur, pixel-aligned 0.5px lines)
// =========================================================================
function drawAgentCursor(ctx, x, y, role, color, ink, opacity, isLight, isTextTool = false) {
  if (opacity <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(x, y);

  if (isTextTool) {
    // Crisp Figma-style Type I-Beam cursor while constructing text elements
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-3.5, -7);
    ctx.lineTo(3.5, -7);
    ctx.moveTo(0, -7);
    ctx.lineTo(0, 7);
    ctx.moveTo(-3.5, 7);
    ctx.lineTo(3.5, 7);
    ctx.stroke();
  } else {
    // Crisp Figma-style vector arrow cursor
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 14.5);
    ctx.lineTo(3.6, 11.2);
    ctx.lineTo(6.4, 16.5);
    ctx.lineTo(8.5, 15.4);
    ctx.lineTo(5.7, 10.2);
    ctx.lineTo(10.8, 10.2);
    ctx.closePath();

    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = isLight ? '#FAF8F4' : '#060708';
    ctx.stroke();
  }

  // Compact JetBrains Mono role badge beside cursor
  ctx.font = '500 9px "JetBrains Mono", ui-monospace, monospace';
  const label = role || 'UI';
  const tw = ctx.measureText(label).width;
  const px = isTextTool ? 8 : 11.5;
  const py = isTextTool ? 4 : 10;
  const pw = tw + 9;
  const ph = 15;

  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 3.5);
  ctx.fillStyle = color;
  ctx.fill();

  ctx.fillStyle = ink;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(label, px + 4.5, py + ph * 0.5 + 0.5);

  ctx.restore();
}

function drawPixelRulers(ctx, w, h, activeRects, rulerAlpha, isLight) {
  if (rulerAlpha <= 0.01) return;
  const size = 20;
  const scrollY = window.scrollY || 0;

  ctx.save();
  ctx.globalAlpha = rulerAlpha;

  const bg = isLight ? 'rgba(244, 241, 235, 0.92)' : 'rgba(9, 11, 14, 0.9)';
  const line = isLight ? 'rgba(17, 19, 22, 0.14)' : 'rgba(242, 240, 235, 0.13)';
  const tick = isLight ? 'rgba(17, 19, 22, 0.28)' : 'rgba(242, 240, 235, 0.26)';
  const text = isLight ? 'rgba(17, 19, 22, 0.55)' : 'rgba(242, 240, 235, 0.52)';
  const band = isLight ? 'rgba(43, 108, 163, 0.17)' : 'rgba(100, 168, 217, 0.21)';
  const bandEdge = isLight ? 'rgba(142, 103, 51, 0.68)' : 'rgba(217, 164, 100, 0.72)';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, size);
  ctx.fillRect(0, size, size, h - size);

  for (let i = 0; i < activeRects.length; i++) {
    const r = activeRects[i];
    if (r.w > 2) {
      ctx.fillStyle = band;
      ctx.fillRect(r.x, 0, r.w, size);
      ctx.fillStyle = bandEdge;
      ctx.fillRect(Math.round(r.x) + 0.5, 0, 1, size);
      ctx.fillRect(Math.round(r.x + r.w) + 0.5, 0, 1, size);
    }
    if (r.h > 2) {
      ctx.fillStyle = band;
      ctx.fillRect(0, r.y, size, r.h);
      ctx.fillStyle = bandEdge;
      ctx.fillRect(0, Math.round(r.y) + 0.5, size, 1);
      ctx.fillRect(0, Math.round(r.y + r.h) + 0.5, size, 1);
    }
  }

  ctx.strokeStyle = line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, size + 0.5);
  ctx.lineTo(w, size + 0.5);
  ctx.moveTo(size + 0.5, 0);
  ctx.lineTo(size + 0.5, h);
  ctx.stroke();

  ctx.font = '400 8.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = text;
  ctx.strokeStyle = tick;
  ctx.beginPath();
  for (let x = size; x < w; x += 20) {
    const px = Math.round(x) + 0.5;
    const major = x % 100 === 0;
    ctx.moveTo(px, size);
    ctx.lineTo(px, size - (major ? 7 : 3.5));
    if (major && x > size + 16) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(String(x), x + 3, 2.5);
    }
  }
  ctx.stroke();

  const firstTickY = Math.floor(scrollY / 20) * 20;
  ctx.beginPath();
  for (let docY = firstTickY; docY < scrollY + h; docY += 20) {
    const sy = docY - scrollY;
    if (sy < size) continue;
    const py = Math.round(sy) + 0.5;
    const major = docY % 100 === 0;
    ctx.moveTo(size, py);
    ctx.lineTo(size - (major ? 7 : 3.5), py);
    if (major && sy > size + 14) {
      ctx.save();
      ctx.translate(3, sy + 3);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(String(docY), 0, 0);
      ctx.restore();
    }
  }
  ctx.stroke();

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = bandEdge;
  ctx.beginPath();
  ctx.moveTo(6, 10.5);
  ctx.lineTo(14, 10.5);
  ctx.moveTo(10.5, 6);
  ctx.lineTo(10.5, 14);
  ctx.stroke();

  ctx.restore();
}

function drawWireframeBox(ctx, rx, ry, boxW, boxH, fullW, fullH, spec, opts) {
  const {
    boxOpacity,
    fillOpacity,
    handlesOpacity,
    dimOpacity,
    showGuides,
    isMedia,
    isLight,
    vw,
    vh,
  } = opts;

  if (boxOpacity <= 0.01 || boxW < 2 || boxH < 2) return;

  const x0 = Math.round(rx) + 0.5;
  const y0 = Math.round(ry) + 0.5;
  const bw = Math.round(boxW);
  const bh = Math.round(boxH);

  // Subtle dashed alignment guides + precision corner crosshairs
  if (showGuides && boxOpacity > 0.12 && bw > 14) {
    ctx.save();
    ctx.globalAlpha = boxOpacity * 0.24;
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.lineTo(vw, y0);
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0, vh);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.globalAlpha = boxOpacity * 0.65;
    ctx.beginPath();
    ctx.moveTo(x0 - 4.5, y0);
    ctx.lineTo(x0 + 4.5, y0);
    ctx.moveTo(x0, y0 - 4.5);
    ctx.lineTo(x0, y0 + 4.5);
    ctx.moveTo(x0 + bw - 4.5, y0 + bh);
    ctx.lineTo(x0 + bw + 4.5, y0 + bh);
    ctx.moveTo(x0 + bw, y0 + bh - 4.5);
    ctx.lineTo(x0 + bw, y0 + bh + 4.5);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();

  // Translucent blueprint tint + architectural diagonal X placeholder for images/cards
  if (fillOpacity > 0.01) {
    ctx.globalAlpha = fillOpacity;
    ctx.fillStyle = spec.fill;
    ctx.fillRect(x0, y0, bw, bh);

    if (isMedia && bw > 40 && bh > 40) {
      ctx.strokeStyle = spec.color;
      ctx.globalAlpha = fillOpacity * 0.35;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + bw, y0 + bh);
      ctx.moveTo(x0 + bw, y0);
      ctx.lineTo(x0, y0 + bh);
      ctx.stroke();
    }
  }

  // Crisp 1px wireframe selection box
  ctx.globalAlpha = boxOpacity;
  ctx.strokeStyle = spec.color;
  ctx.lineWidth = 1;
  ctx.strokeRect(x0, y0, bw, bh);

  // Corner precision brackets
  const cl = Math.min(9, bw * 0.2, bh * 0.2);
  if (cl >= 3.5) {
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + cl);
    ctx.lineTo(x0, y0);
    ctx.lineTo(x0 + cl, y0);
    ctx.moveTo(x0 + bw - cl, y0);
    ctx.lineTo(x0 + bw, y0);
    ctx.lineTo(x0 + bw, y0 + cl);
    ctx.moveTo(x0, y0 + bh - cl);
    ctx.lineTo(x0, y0 + bh);
    ctx.lineTo(x0 + cl, y0 + bh);
    ctx.moveTo(x0 + bw - cl, y0 + bh);
    ctx.lineTo(x0 + bw, y0 + bh);
    ctx.lineTo(x0 + bw, y0 + bh - cl);
    ctx.stroke();
  }

  // 8 crisp Figma resize handles
  if (handlesOpacity > 0.05 && bw > 22 && bh > 16) {
    ctx.globalAlpha = handlesOpacity;
    const hs = 4.5;
    const half = hs * 0.5;
    const pts = [
      [x0, y0],
      [x0 + bw * 0.5, y0],
      [x0 + bw, y0],
      [x0 + bw, y0 + bh * 0.5],
      [x0 + bw, y0 + bh],
      [x0 + bw * 0.5, y0 + bh],
      [x0, y0 + bh],
      [x0, y0 + bh * 0.5],
    ];
    ctx.fillStyle = isLight ? '#FAF8F4' : '#0B0D11';
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = 1.1;
    for (const [px, py] of pts) {
      ctx.fillRect(px - half, py - half, hs, hs);
      ctx.strokeRect(px - half, py - half, hs, hs);
    }
  }

  // Dimension readout pill ("390 × 154")
  if (dimOpacity > 0.05 && bw > 44) {
    ctx.globalAlpha = dimOpacity;
    ctx.font = '500 9px "JetBrains Mono", ui-monospace, monospace';
    const dimLabel = `${Math.round(fullW)} × ${Math.round(fullH)}`;
    const tw = ctx.measureText(dimLabel).width;
    const pw = tw + 10;
    const ph = 15;
    const px = x0 + bw * 0.5 - pw * 0.5;
    const py = y0 + bh + 5;

    if (py + ph < vh - 12 && py > 22) {
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, 3.5);
      ctx.fillStyle = spec.color;
      ctx.fill();

      ctx.fillStyle = spec.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(dimLabel, px + pw * 0.5, py + ph * 0.5 + 0.5);
    }
  }

  ctx.restore();
}

export default function AgentSwarmOverlay({ onTourStateChange, tourTriggerId = 0 }) {
  const { isLight } = useTheme();
  const { t } = useLanguage();
  const tier = useMemo(() => detectDeviceTier(), []);

  const canvasRef = useRef(null);
  const isLightRef = useRef(isLight);
  isLightRef.current = isLight;

  const [tourMode, setTourMode] = useState('idle'); // 'idle' | 'scanning' | 'touring' | 'paused' | 'complete'
  const [tourSpeed, setTourSpeed] = useState(1);
  const [builtLayers, setBuiltLayers] = useState(0);
  const [totalLayers, setTotalLayers] = useState(0);
  const [soundOn, setSoundOn] = useState(isSoundEnabled());

  const agentCount = tier.isMobile ? 6 : 12;

  const engRef = useRef({
    rafId: 0,
    sleeping: true,
    rulerAlpha: 0,
    rulerTarget: 0,
    // Mode 1 & 2: Lightweight non-blocking Hybrid ambient tasks
    hybridTasks: [],
    builtSections: new Set(),
    // Mode 3: Full Continuous-Camera Persistent Swarm Tour
    tourActive: false,
    tourPhase: 'idle', // 'scanning' | 'touring' | 'complete'
    tourPaused: false,
    tourSpeed: 1,
    scanStart: 0,
    lastFrameTime: 0,
    camY: 0,
    maxScrollY: 0,
    tourQueue: [], // [{ el, kind, role, status: 'pending'|'assigned'|'built', docTop, docLeft, width, height }]
    builtCount: 0,
    lastReportedBuilt: 0,
    tickSoundCounter: 0,
    agents: [], // Persistent agent crew: { id, x, y, vx, vy, orbitAngle, orbitRadius, task }
  });

  useEffect(() => {
    engRef.current.tourSpeed = tourSpeed;
  }, [tourSpeed]);

  useEffect(() => {
    if (tourMode === 'idle') return undefined;
    setSoundOn(isSoundEnabled());
    const syncSound = window.setInterval(() => {
      const current = isSoundEnabled();
      setSoundOn((prev) => (prev === current ? prev : current));
    }, 450);
    return () => window.clearInterval(syncSound);
  }, [tourMode]);

  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, tier.lowEnd ? 1.25 : 1.75);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    canvas.style.width = `${vw}px`;
    canvas.style.height = `${vh}px`;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }, [tier.lowEnd]);

  useEffect(() => {
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas, { passive: true });
    return () => window.removeEventListener('resize', resizeCanvas);
  }, [resizeCanvas]);

  // =========================================================================
  // UNIFIED 60FPS RENDER & CONTINUOUS CAMERA CRUISE LOOP
  // =========================================================================
  const renderFrame = useCallback(() => {
    const eng = engRef.current;
    const canvas = canvasRef.current;
    if (!canvas) {
      eng.sleeping = true;
      eng.rafId = 0;
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const now = performance.now();
    const dt = eng.lastFrameTime ? Math.min(32, Math.max(4, now - eng.lastFrameTime)) : 16;
    eng.lastFrameTime = now;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    ctx.clearRect(0, 0, vw, vh);

    const light = isLightRef.current;
    const specs = light ? AGENT_SPECS_LIGHT : AGENT_SPECS_DARK;
    const activeRects = [];

    // -----------------------------------------------------------------------
    // BRANCH A: FULL CONTINUOUS-CAMERA PERSISTENT SWARM TOUR (VIDEO 1 STYLE)
    // -----------------------------------------------------------------------
    if (eng.tourActive) {
      const spd = eng.tourSpeed || 1;

      if (eng.tourPhase === 'scanning') {
        const elapsed = (now - eng.scanStart) * spd;
        const scanProgress = Math.min(1, elapsed / 620);

        // Subtle center swirling monogram + converging editorial agent crew
        const cx = vw * 0.5;
        const cy = vh * 0.5;

        // Subtle architectural focus ring during scan
        ctx.save();
        ctx.globalAlpha = (1 - scanProgress * 0.6) * 0.45;
        ctx.strokeStyle = specs[0].color;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.arc(cx, cy, 44 + scanProgress * 36, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        for (let i = 0; i < eng.agents.length; i++) {
          const ag = eng.agents[i];
          const sp = specs[ag.id % specs.length];
          ag.orbitAngle += dt * 0.0042 * (i % 2 === 0 ? 1 : -1) * spd;
          const rad = (1 - scanProgress * 0.35) * ag.orbitRadius + 32;
          ag.x = cx + Math.cos(ag.orbitAngle) * rad * 1.45;
          ag.y = cy + Math.sin(ag.orbitAngle) * rad * 0.85;
          drawAgentCursor(ctx, ag.x, ag.y, sp.role, sp.color, sp.ink, 0.96, light, false);
        }

        if (scanProgress >= 1) {
          eng.tourPhase = 'touring';
          setTourMode('touring');
        }
      } else if (eng.tourPhase === 'touring') {
        if (!eng.tourPaused) {
          // Determine how many layers inside or above the current viewport are still pending
          let pendingVisible = 0;
          let nextPendingY = Infinity;
            for (let i = 0; i < eng.tourQueue.length; i++) {
            const item = eng.tourQueue[i];
            if (item.status === 'built') continue;
            const viewTop = item.docTop - eng.camY;
            if (viewTop < vh * 0.76) {
              pendingVisible += 1;
            }
            if (item.docTop < nextPendingY) {
              nextPendingY = item.docTop;
            }
          }

          // Smooth adaptive cinema cruise speed tuned so 5-8 layers assemble visibly mid-screen
          eng.maxScrollY = Math.max(
            0,
            document.documentElement.scrollHeight - window.innerHeight
          );
          const basePxPerSec =
            pendingVisible >= 10
              ? 78
              : pendingVisible >= 5
                ? 145
                : pendingVisible >= 1
                  ? 215
                  : 360;

          if (eng.camY < eng.maxScrollY) {
            const heroStillDense = eng.camY < 20 && pendingVisible >= 4;
            const cruiseVel = heroStillDense ? 20 : basePxPerSec;
            eng.camY = Math.min(eng.maxScrollY, eng.camY + (cruiseVel * spd * dt) / 1000);
            window.scrollTo(0, eng.camY);
            ScrollTrigger.update();
          }

          // Batch-read live bounding rects ONLY for currently assigned agents (<=12 reads, 0 thrashing!)
          const liveRects = new Map();
          for (let i = 0; i < eng.agents.length; i++) {
            const ag = eng.agents[i];
            if (ag.task) {
              liveRects.set(ag.id, ag.task.item.el.getBoundingClientRect());
            }
          }

          // Assign idle agents to the closest pending layer inside the active build window
          for (let i = 0; i < eng.agents.length; i++) {
            const ag = eng.agents[i];
            if (ag.task) continue;

            // Find best unassigned pending layer currently visible in viewport
            let bestItem = null;
            let bestScore = Infinity;
            for (let q = 0; q < eng.tourQueue.length; q++) {
              const item = eng.tourQueue[q];
              if (item.status !== 'pending') continue;
              const approxY = item.docTop - eng.camY;
              // Assemble elements cleanly inside eye-level viewport above bottom HUD bar
              if (approxY > vh * 0.78 && eng.camY < eng.maxScrollY - 4) continue;
              // Prioritize top-most elements first, with light proximity bonus so cursors glide naturally
              const dist = Math.hypot(item.docLeft - ag.x, approxY - ag.y);
              const score = approxY * 1.4 + dist * 0.35;
              if (score < bestScore) {
                bestScore = score;
                bestItem = item;
              }
            }

            if (bestItem) {
              bestItem.status = 'assigned';
              bestItem.el.setAttribute('data-tour-state', 'building');
              const liveRect = bestItem.el.getBoundingClientRect();
              liveRects.set(ag.id, liveRect);

              const originX = ag.x;
              const originY = ag.y;
              const tx = liveRect.left;
              const ty = liveRect.top;
              const bend = (i % 2 === 0 ? -1 : 1) * Math.min(75, Math.hypot(tx - originX, ty - originY) * 0.25);

              ag.task = {
                item: bestItem,
                originX,
                originY,
                ctrl1X: originX + (tx - originX) * 0.32 + bend,
                ctrl1Y: originY + (ty - originY) * 0.28 - 24,
                ctrl2X: tx - (tx - originX) * 0.18,
                ctrl2Y: ty - 22,
                elapsed: 0,
                // Crisp rhythmic build time scaled by element type
                duration: bestItem.kind === 'media' ? 860 : bestItem.kind === 'text' ? 660 : 540,
                revealed: false,
              };
            }
          }

          // Advance every persistent agent smoothly
          for (let i = 0; i < eng.agents.length; i++) {
            const ag = eng.agents[i];
            const sp = specs[ag.id % specs.length];

            if (!ag.task) {
              // Gentle organic hover/drift along lower-mid waiting band so cursors never pop out
              ag.orbitAngle += dt * 0.0022 * (i % 2 === 0 ? 1 : -1);
              const idleX = vw * (0.14 + ((i * 0.618) % 0.72)) + Math.cos(ag.orbitAngle) * 34;
              const idleY = vh * (0.58 + Math.sin(ag.orbitAngle * 1.2 + i) * 0.18);
              ag.x += (idleX - ag.x) * 0.055;
              ag.y += (idleY - ag.y) * 0.055;
              drawAgentCursor(ctx, ag.x, ag.y, sp.role, sp.color, sp.ink, 0.52, light, false);
              continue;
            }

            const task = ag.task;
            task.elapsed += dt * spd;
            const p = Math.min(1, task.elapsed / task.duration);
            const rect = liveRects.get(ag.id);

            if (!rect || rect.width < 2 || rect.height < 2) {
              task.item.status = 'built';
              task.item.el.setAttribute('data-tour-state', 'built');
              eng.builtCount += 1;
              ag.task = null;
              continue;
            }

            const rx = rect.left;
            const ry = rect.top;
            const rw = rect.width;
            const rh = rect.height;
            const isText = task.item.kind === 'text';

            let boxW = 0;
            let boxH = 0;
            let boxOpacity = 0;
            let fillOpacity = 0;
            let handlesOpacity = 0;
            let dimOpacity = 0;

            if (p < 0.28) {
              // Smooth Bezier curve directly from previous element to new element's top-left
              const u = easeInOutCubic(p / 0.28);
              ag.x = cubicBezier(task.originX, task.ctrl1X, task.ctrl2X, rx, u);
              ag.y = cubicBezier(task.originY, task.ctrl1Y, task.ctrl2Y, ry, u);
            } else if (p < 0.74) {
              // Active blueprint sketch drag across element
              const u = easeOutCubic((p - 0.28) / 0.46);
              if (isText) {
                boxW = rw * u;
                boxH = rh;
                ag.x = rx + boxW;
                ag.y = ry + rh * 0.52;
              } else {
                boxW = rw * u;
                boxH = rh * u;
                ag.x = rx + boxW;
                ag.y = ry + boxH;
              }
              boxOpacity = 0.94;
              fillOpacity = 1 - u * 0.35;
              handlesOpacity = Math.min(1, u * 1.4);
              dimOpacity = Math.min(1, Math.max(0, (u - 0.2) / 0.45));

              if (u > 0.62 && !task.revealed) {
                task.revealed = true;
                task.item.el.setAttribute('data-tour-state', 'built');
              }
            } else {
              // Lock-in flash & dissolve cleanly
              const u = easeOutCubic((p - 0.74) / 0.26);
              boxW = rw;
              boxH = rh;
              ag.x = rx + rw + u * 8;
              ag.y = ry + (isText ? rh * 0.52 : rh) + u * 4;
              boxOpacity = 1 - u;
              fillOpacity = (1 - u) * 0.3;
              handlesOpacity = 1 - u;
              dimOpacity = 1 - u;

              if (!task.revealed) {
                task.revealed = true;
                task.item.el.setAttribute('data-tour-state', 'built');
              }
            }

            if (boxOpacity > 0.05 && ry + rh > 0 && ry < vh) {
              activeRects.push({ x: rx, y: ry, w: boxW, h: boxH });
              drawWireframeBox(ctx, rx, ry, boxW, boxH, rw, rh, sp, {
                boxOpacity,
                fillOpacity,
                handlesOpacity,
                dimOpacity,
                showGuides: !tier.isMobile,
                isMedia: task.item.kind === 'media',
                isLight: light,
                vw,
                vh,
              });
            }

            drawAgentCursor(
              ctx,
              ag.x,
              ag.y,
              sp.role,
              sp.color,
              sp.ink,
              0.98,
              light,
              isText && p >= 0.28 && p < 0.78
            );

            if (p >= 1) {
              task.item.status = 'built';
              task.item.el.setAttribute('data-tour-state', 'built');
              eng.builtCount += 1;
              eng.tickSoundCounter += 1;
              if (eng.tickSoundCounter % 3 === 0) {
                playBlueprintTick(eng.builtCount);
              }
              ag.task = null;
            }
          }

          // Throttle React layer counter state updates smoothly (~8 times/sec max, zero stutter!)
          if (
            eng.builtCount !== eng.lastReportedBuilt &&
            (eng.builtCount - eng.lastReportedBuilt >= 2 ||
              eng.builtCount >= eng.tourQueue.length)
          ) {
            eng.lastReportedBuilt = eng.builtCount;
            setBuiltLayers(eng.builtCount);
          }

          // Check completion: reached bottom & all layers constructed
          const anyActive = eng.agents.some((a) => a.task !== null);
          const allDone = eng.builtCount >= eng.tourQueue.length;
          if ((allDone && !anyActive) || (eng.camY >= eng.maxScrollY - 1 && !anyActive && pendingVisible === 0)) {
            // Ensure any stray off-screen layers are revealed
            eng.tourQueue.forEach((item) => {
              item.status = 'built';
              item.el.setAttribute('data-tour-state', 'built');
            });
            eng.builtCount = eng.tourQueue.length;
            setBuiltLayers(eng.tourQueue.length);
            eng.tourPhase = 'complete';
            eng.rulerTarget = 0.45;
            setTourMode('complete');
          }
        } else {
          // Paused: keep persistent cursors visibly frozen in place
          for (let i = 0; i < eng.agents.length; i++) {
            const ag = eng.agents[i];
            const sp = specs[ag.id % specs.length];
            drawAgentCursor(ctx, ag.x, ag.y, sp.role, sp.color, sp.ink, 0.85, light, false);
          }
        }
      } else if (eng.tourPhase === 'complete') {
        // Gentle ambient float of a few resting cursors until user closes or replays
        for (let i = 0; i < Math.min(4, eng.agents.length); i++) {
          const ag = eng.agents[i];
          const sp = specs[ag.id % specs.length];
          ag.orbitAngle += dt * 0.0014;
          ag.x += Math.cos(ag.orbitAngle) * 0.25;
          ag.y += Math.sin(ag.orbitAngle * 1.1) * 0.2;
          drawAgentCursor(ctx, ag.x, ag.y, sp.role, sp.color, sp.ink, 0.45, light, false);
        }
      }
    }

    // -----------------------------------------------------------------------
    // BRANCH B: LIGHTWEIGHT HYBRID MODE (Intro Sweep + Fast On-Scroll Trace)
    // -----------------------------------------------------------------------
    if (!eng.tourActive && eng.hybridTasks.length > 0) {
      const scrollY = window.scrollY || 0;
      const remaining = [];

      for (let i = 0; i < eng.hybridTasks.length; i++) {
        const task = eng.hybridTasks[i];
        if (now < task.startTime) {
          remaining.push(task);
          continue;
        }
        const p = Math.min(1, (now - task.startTime) / task.duration);
        const rx = task.docLeft;
        const ry = task.docTop - scrollY;
        const rw = task.rw;
        const rh = task.rh;
        const sp = specs[task.specIdx % specs.length];

        let cx = task.originX;
        let cy = task.originY;
        let cop = 1;
        let bw = 0;
        let bh = 0;
        let bop = 0;
        let fop = 0;
        let hop = 0;
        let dop = 0;

        if (p < 0.25) {
          const u = easeInOutCubic(p / 0.25);
          cx = cubicBezier(task.originX, task.ctrl1X, task.ctrl2X, rx, u);
          cy = cubicBezier(task.originY, task.ctrl1Y, task.ctrl2Y, ry, u);
          cop = Math.min(1, p / 0.09);
        } else if (p < 0.68) {
          const u = easeOutCubic((p - 0.25) / 0.43);
          bw = rw * u;
          bh = rh * u;
          cx = rx + bw;
          cy = ry + bh;
          bop = 0.9;
          fop = 1 - u * 0.4;
          hop = Math.min(1, u * 1.4);
          dop = Math.min(1, Math.max(0, (u - 0.25) / 0.45));
        } else {
          const u = easeOutCubic((p - 0.68) / 0.32);
          bw = rw;
          bh = rh;
          cx = rx + rw + u * 14;
          cy = ry + rh - u * 8;
          bop = 1 - u;
          fop = (1 - u) * 0.28;
          hop = 1 - u;
          dop = 1 - u;
          cop = 1 - u;
        }

        if (bop > 0.04) {
          activeRects.push({ x: rx, y: ry, w: bw, h: bh });
          drawWireframeBox(ctx, rx, ry, bw, bh, rw, rh, sp, {
            boxOpacity: bop,
            fillOpacity: fop,
            handlesOpacity: hop,
            dimOpacity: dop,
            showGuides: !tier.isMobile,
            isMedia: false,
            isLight: light,
            vw,
            vh,
          });
        }
        drawAgentCursor(ctx, cx, cy, sp.role, sp.color, sp.ink, cop, light, false);

        if (p < 1) remaining.push(task);
      }

      eng.hybridTasks = remaining;
    }

    // Smooth fade for Figma top & left pixel rulers
    eng.rulerAlpha += (eng.rulerTarget - eng.rulerAlpha) * 0.14;
    if (Math.abs(eng.rulerAlpha - eng.rulerTarget) < 0.008) {
      eng.rulerAlpha = eng.rulerTarget;
    }
    if (eng.rulerAlpha > 0.01 && !tier.isMobile) {
      drawPixelRulers(ctx, vw, vh, activeRects, eng.rulerAlpha, light);
    }

    // Auto-sleep RAF when nothing is animating (0% idle CPU)
    if (
      !eng.tourActive &&
      eng.hybridTasks.length === 0 &&
      eng.rulerAlpha <= 0.01 &&
      eng.rulerTarget === 0
    ) {
      ctx.clearRect(0, 0, vw, vh);
      eng.lastFrameTime = 0;
      eng.sleeping = true;
      eng.rafId = 0;
      return;
    }

    eng.rafId = window.requestAnimationFrame(renderFrame);
  }, [tier.isMobile]);

  const wakeEngine = useCallback(() => {
    const eng = engRef.current;
    if (!eng.sleeping) return;
    eng.sleeping = false;
    eng.lastFrameTime = 0;
    eng.rafId = window.requestAnimationFrame(renderFrame);
  }, [renderFrame]);

  // Queue lightweight non-blocking Hybrid tasks (Intro Hero sweep & On-Scroll section sweep)
  const enqueueHybrid = useCallback(
    (elements, { baseDelay = 0, stagger = 80, duration = 760, showRulersBriefly = false } = {}) => {
      const eng = engRef.current;
      const now = performance.now();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const scrollY = window.scrollY || 0;
      const batch = elements.slice(0, tier.isMobile ? 3 : 6);
      const measured = batch.map((el) => ({ el, rect: el.getBoundingClientRect() }));

      measured.forEach(({ rect }, idx) => {
        if (rect.width < 2 || rect.height < 2) return;
        const side = idx % 4;
        const originX =
          side === 0 || side === 2
            ? Math.max(24, rect.left - 110)
            : Math.min(vw - 32, rect.right + 100);
        const originY =
          side < 2 ? Math.max(24, rect.top - 80) : Math.min(vh - 32, rect.bottom + 70);

        eng.hybridTasks.push({
          docLeft: rect.left,
          docTop: rect.top + scrollY,
          rw: rect.width,
          rh: rect.height,
          specIdx: idx,
          originX,
          originY,
          ctrl1X: originX + (rect.left - originX) * 0.35 + (idx % 2 === 0 ? -38 : 38),
          ctrl1Y: originY + (rect.top - originY) * 0.28 - 30,
          ctrl2X: rect.left + (originX - rect.left) * 0.18,
          ctrl2Y: rect.top - 24,
          startTime: now + baseDelay + idx * stagger,
          duration,
        });
      });

      if (showRulersBriefly && !tier.isMobile) {
        eng.rulerTarget = 0.82;
        const totalWindow = baseDelay + batch.length * stagger + duration + 140;
        window.setTimeout(() => {
          if (!engRef.current.tourActive) engRef.current.rulerTarget = 0;
        }, totalWindow);
      }

      wakeEngine();
    },
    [tier.isMobile, wakeEngine]
  );

  // HYBRID MODE 1: Hero Blueprint Sweep right as Split-Shutter parts
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;

    const timer = window.setTimeout(() => {
      if (engRef.current.tourActive || window.scrollY > 140) return;
      const heroEls = Array.from(document.querySelectorAll('[data-agent-section="hero"]'));
      if (heroEls.length === 0) return;
      engRef.current.builtSections.add('hero');
      enqueueHybrid(heroEls, {
        baseDelay: 30,
        stagger: 85,
        duration: 820,
        showRulersBriefly: true,
      });
    }, 1520);

    return () => window.clearTimeout(timer);
  }, [enqueueHybrid]);

  // HYBRID MODE 2: Fast non-blocking on-scroll trace as visitor browses sections
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;

    const sectionIds = ['works', 'craft', 'behind-build', 'journey', 'contact'];
    const targets = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);
    if (targets.length === 0) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (engRef.current.tourActive) return;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = entry.target.id;
          if (!id || engRef.current.builtSections.has(id)) continue;
          engRef.current.builtSections.add(id);

          const layerEls = Array.from(entry.target.querySelectorAll('[data-agent-layer]')).filter(
            (el) => {
              const r = el.getBoundingClientRect();
              return r.bottom > -40 && r.top < window.innerHeight + 160;
            }
          );

          if (layerEls.length > 0) {
            enqueueHybrid(layerEls, { baseDelay: 20, stagger: 70, duration: 720 });
          }
        }
      },
      { threshold: 0.14, rootMargin: '0px 0px -8% 0px' }
    );

    targets.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, [enqueueHybrid]);

  // Cleanly stop Tour & guarantee 100% instant DOM restoration via single attribute removal
  const stopAgentTour = useCallback(() => {
    const eng = engRef.current;
    eng.tourActive = false;
    eng.tourPhase = 'idle';
    eng.tourPaused = false;
    eng.tourQueue = [];
    eng.agents = [];
    eng.rulerTarget = 0;
    scrollStore.agentTourActive = false;
    clearAllTourAttributes();
    setTourMode('idle');
    onTourStateChange?.(false);
    wakeEngine();
  }, [onTourStateChange, wakeEngine]);

  // =========================================================================
  // START FULL VIDEO-1 CONTINUOUS-CAMERA PERSISTENT SWARM TOUR
  // =========================================================================
  const startAgentTour = useCallback(() => {
    playShutterClick();
    const eng = engRef.current;

    // Reset clean state & jump cleanly to top before full-DOM scan
    clearAllTourAttributes();
    window.scrollTo({ top: 0, behavior: 'instant' });
    ScrollTrigger.update();

    const layers = scanAllPageLayers();
    if (layers.length === 0) return;

    // Mark every scanned layer pending via pure CSS class (100% instant zero-leak cleanup!)
    document.documentElement.dataset.agentTour = 'active';
    const queue = layers.map((item) => {
      item.el.setAttribute('data-tour-state', 'pending');
      return { ...item, status: 'pending' };
    });

    // Spawn persistent orbiting editorial agent crew at center of screen
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const agents = Array.from({ length: agentCount }, (_, i) => ({
      id: i,
      x: vw * 0.5,
      y: vh * 0.5,
      orbitAngle: (i / agentCount) * Math.PI * 2,
      orbitRadius: 68 + (i % 3) * 34,
      task: null,
    }));

    eng.hybridTasks = [];
    eng.tourActive = true;
    eng.tourPhase = 'scanning';
    eng.tourPaused = false;
    eng.scanStart = performance.now();
    eng.lastFrameTime = 0;
    eng.camY = 0;
    eng.maxScrollY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    eng.tourQueue = queue;
    eng.builtCount = 0;
    eng.lastReportedBuilt = 0;
    eng.tickSoundCounter = 0;
    eng.agents = agents;
    eng.rulerTarget = 1;

    scrollStore.agentTourActive = true;
    onTourStateChange?.(true);
    setTotalLayers(queue.length);
    setBuiltLayers(0);
    setTourMode('scanning');
    wakeEngine();
  }, [agentCount, onTourStateChange, wakeEngine]);

  // Trigger from Navbar Agent Tour button
  const lastTriggerRef = useRef(tourTriggerId);
  useEffect(() => {
    if (tourTriggerId > lastTriggerRef.current) {
      lastTriggerRef.current = tourTriggerId;
      startAgentTour();
    }
  }, [tourTriggerId, startAgentTour]);

  // Allow Esc key or manual wheel/touch interruption to exit cleanly
  useEffect(() => {
    if (tourMode === 'idle') return undefined;

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        playShutterClick();
        stopAgentTour();
      }
    };

    const onUserInterrupt = () => {
      if (tourMode === 'touring' || tourMode === 'scanning') {
        stopAgentTour();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('wheel', onUserInterrupt, { passive: true });
    window.addEventListener('touchstart', onUserInterrupt, { passive: true });

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('wheel', onUserInterrupt);
      window.removeEventListener('touchstart', onUserInterrupt);
    };
  }, [tourMode, stopAgentTour]);

  useEffect(() => {
    return () => {
      if (engRef.current.rafId) window.cancelAnimationFrame(engRef.current.rafId);
      scrollStore.agentTourActive = false;
      clearAllTourAttributes();
    };
  }, []);

  const togglePause = () => {
    playShutterClick();
    const nextPaused = !engRef.current.tourPaused;
    engRef.current.tourPaused = nextPaused;
    setTourMode(nextPaused ? 'paused' : 'touring');
  };

  const toggleSpeed = () => {
    playShutterClick();
    setTourSpeed((prev) => (prev === 1 ? 2 : 1));
  };

  const toggleAudio = () => {
    const next = !soundOn;
    setSoundEnabled(next);
    setSoundOn(next);
  };

  const palette = isLight ? AGENT_SPECS_LIGHT : AGENT_SPECS_DARK;
  const pct = totalLayers > 0 ? Math.min(100, Math.round((builtLayers / totalLayers) * 100)) : 0;

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[42]"
      />

      {tourMode !== 'idle' && (
        <div
          role="region"
          aria-label="Agent Tour Controls"
          data-agent-ignore
          className="fixed bottom-4 sm:bottom-6 inset-x-0 z-[48] flex justify-center px-3 pointer-events-none"
        >
          <div className="pointer-events-auto optical-glass rounded-full px-3.5 sm:px-4 h-11 sm:h-12 shadow-[var(--shadow-nav)] flex items-center gap-2.5 sm:gap-3.5 max-w-full overflow-x-auto no-scrollbar">
            <div className="hidden sm:flex items-center -space-x-1 shrink-0" aria-hidden="true">
              {palette.slice(0, 6).map((agent) => (
                <span
                  key={agent.id}
                  className="h-3 w-3 rounded-full ring-1 ring-[var(--surface-canvas)]"
                  style={{ backgroundColor: agent.color }}
                />
              ))}
            </div>

            <div className="flex items-center gap-2.5 shrink-0 font-mono-tech text-[10.5px] sm:text-[11px] text-[var(--ink-secondary)]">
              <span className="text-[var(--ink-primary)] font-medium">
                {agentCount} {t.nav.agentAgents}
              </span>
              <span className="opacity-40">·</span>
              <span>
                {tourMode === 'scanning'
                  ? t.nav.agentScanning
                  : `${builtLayers} / ${totalLayers} ${t.nav.agentLayers}`}
              </span>
              <span className="hidden md:inline-block w-16 h-1 rounded-full bg-[var(--border-hairline)] overflow-hidden">
                <span
                  className="block h-full bg-[var(--accent)] transition-[width] duration-200"
                  style={{ width: `${pct}%` }}
                />
              </span>
            </div>

            <span className="h-4 w-px bg-[var(--border-hairline)] shrink-0" aria-hidden="true" />

            {tourMode === 'complete' ? (
              <button
                type="button"
                onClick={startAgentTour}
                className="h-7 px-3 rounded-full bg-[var(--accent)] text-[#060708] text-[10.5px] font-mono-tech font-medium tracking-[0.06em] uppercase inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t.nav.agentReplay}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={togglePause}
                className="h-7 px-3 rounded-full border border-[var(--accent)]/60 bg-[var(--accent)]/15 text-[var(--accent)] text-[10.5px] font-mono-tech font-medium tracking-[0.06em] uppercase inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {tourMode === 'paused' ? (
                  <>
                    <Play className="w-2.5 h-2.5 fill-current" />
                    <span>{t.nav.agentResume}</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-2.5 h-2.5" />
                    <span>{t.nav.agentTouring}</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={toggleSpeed}
              aria-label={`Speed ${tourSpeed}x`}
              className="h-7 px-2.5 rounded-full border border-[var(--border-medium)] text-[10.5px] font-mono-tech text-[var(--ink-primary)] hover:border-[var(--accent)] transition-colors cursor-pointer shrink-0"
            >
              {tourSpeed}x
            </button>

            <button
              type="button"
              onClick={toggleAudio}
              aria-label={soundOn ? t.nav.soundOn : t.nav.soundOff}
              className="h-7 w-7 rounded-full border border-[var(--border-medium)] inline-flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--accent)] transition-colors cursor-pointer shrink-0"
            >
              {soundOn ? (
                <Volume2 className="w-3.5 h-3.5 text-[var(--accent)]" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                playShutterClick();
                stopAgentTour();
              }}
              aria-label={t.nav.agentClose}
              className="h-7 w-7 rounded-full border border-[var(--border-medium)] inline-flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--accent)] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
