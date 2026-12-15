import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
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

// Editorial Atelier palette for agents (zero neon RGB, adapts to Dark & Light themes)
const AGENT_PALETTE_DARK = [
  { role: 'UI', color: '#D9A464', ink: '#060708', fill: 'rgba(217, 164, 100, 0.085)' },
  { role: '3D', color: '#E8C08B', ink: '#060708', fill: 'rgba(232, 192, 139, 0.075)' },
  { role: 'AI', color: '#64A8D9', ink: '#060708', fill: 'rgba(100, 168, 217, 0.09)' },
  { role: 'API', color: '#94ADC7', ink: '#060708', fill: 'rgba(148, 173, 199, 0.075)' },
  { role: 'DB', color: '#CC8A64', ink: '#060708', fill: 'rgba(204, 138, 100, 0.08)' },
  { role: 'SYS', color: '#D6D2C9', ink: '#060708', fill: 'rgba(214, 210, 201, 0.07)' },
];

const AGENT_PALETTE_LIGHT = [
  { role: 'UI', color: '#8E6733', ink: '#FAF8F4', fill: 'rgba(142, 103, 51, 0.085)' },
  { role: '3D', color: '#A97B3E', ink: '#FAF8F4', fill: 'rgba(169, 123, 62, 0.08)' },
  { role: 'AI', color: '#2B6CA3', ink: '#FAF8F4', fill: 'rgba(43, 108, 163, 0.085)' },
  { role: 'API', color: '#4B637D', ink: '#FAF8F4', fill: 'rgba(75, 99, 125, 0.08)' },
  { role: 'DB', color: '#9C5B39', ink: '#FAF8F4', fill: 'rgba(156, 91, 57, 0.08)' },
  { role: 'SYS', color: '#383E47', ink: '#FAF8F4', fill: 'rgba(56, 62, 71, 0.075)' },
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

function getAgentSpec(role, isLight, fallbackIdx = 0) {
  const palette = isLight ? AGENT_PALETTE_LIGHT : AGENT_PALETTE_DARK;
  const matched = palette.find((p) => p.role === role);
  return matched || palette[fallbackIdx % palette.length];
}

function restoreElementStyles(el) {
  if (!el || !el.style) return;
  el.style.opacity = '';
  el.style.clipPath = '';
  el.style.transition = '';
}

function restoreAllLayers() {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('[data-agent-layer]').forEach(restoreElementStyles);
}

// Draw razor-sharp pixel-aligned Figma-style cursor arrow + editorial role badge (zero CPU shadowBlur)
function drawAgentCursor(ctx, x, y, role, color, ink, opacity, isLight) {
  if (opacity <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(x, y);

  // Crisp vector pointer cursor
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

  // Compact JetBrains Mono role tag pill beside pointer
  ctx.font = '500 9.5px "JetBrains Mono", ui-monospace, monospace';
  const label = role || 'UI';
  const tw = ctx.measureText(label).width;
  const px = 12;
  const py = 10;
  const pw = tw + 10;
  const ph = 16;

  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 4);
  ctx.fillStyle = color;
  ctx.fill();

  ctx.fillStyle = ink;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(label, px + 5, py + ph * 0.5 + 0.5);

  ctx.restore();
}

// Draw razor-sharp architectural top & left pixel rulers with live active band highlights
function drawPixelRulers(ctx, w, h, activeRects, rulerAlpha, isLight) {
  if (rulerAlpha <= 0.01) return;
  const size = 20;
  const scrollY = window.scrollY || 0;

  ctx.save();
  ctx.globalAlpha = rulerAlpha;

  const bg = isLight ? 'rgba(244, 241, 235, 0.9)' : 'rgba(9, 11, 14, 0.88)';
  const line = isLight ? 'rgba(17, 19, 22, 0.14)' : 'rgba(242, 240, 235, 0.13)';
  const tick = isLight ? 'rgba(17, 19, 22, 0.28)' : 'rgba(242, 240, 235, 0.26)';
  const text = isLight ? 'rgba(17, 19, 22, 0.55)' : 'rgba(242, 240, 235, 0.5)';
  const band = isLight ? 'rgba(43, 108, 163, 0.18)' : 'rgba(100, 168, 217, 0.22)';
  const bandEdge = isLight ? 'rgba(142, 103, 51, 0.65)' : 'rgba(217, 164, 100, 0.72)';

  // Top & Left ruler bars
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, size);
  ctx.fillRect(0, size, size, h - size);

  // Active layer projection highlights on rulers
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

  // Ruler borders
  ctx.strokeStyle = line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, size + 0.5);
  ctx.lineTo(w, size + 0.5);
  ctx.moveTo(size + 0.5, 0);
  ctx.lineTo(size + 0.5, h);
  ctx.stroke();

  // Horizontal ticks every 20px, labels every 100px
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

  // Vertical ticks synced to document scrollY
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

  // Corner origin badge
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

// Draw a 3-stage blueprint construction frame using cached document coords (zero per-frame layout reflow!)
function drawBlueprintTask(ctx, task, now, scrollY, isLight, showGuides) {
  const elapsed = (now - task.startTime) * task.speed;
  const progress = Math.max(0, Math.min(1, elapsed / task.duration));

  const rx = task.docLeft;
  const ry = task.docTop - scrollY;
  const rw = task.rw;
  const rh = task.rh;
  if (rw < 2 || rh < 2) return { done: progress >= 1, rect: null };

  const spec = getAgentSpec(task.role, isLight, task.colorIdx);
  const w = window.innerWidth;
  const h = window.innerHeight;

  let cursorX = task.originX;
  let cursorY = task.originY;
  let cursorOpacity = 1;
  let boxW = 0;
  let boxH = 0;
  let boxOpacity = 1;
  let handlesOpacity = 0;
  let fillOpacity = 0;
  let dimOpacity = 0;

  if (progress < 0.24) {
    // Stage 0: Smooth Bezier cursor flight to top-left corner
    const t = easeInOutCubic(progress / 0.24);
    cursorX = cubicBezier(task.originX, task.ctrl1X, task.ctrl2X, rx, t);
    cursorY = cubicBezier(task.originY, task.ctrl1Y, task.ctrl2Y, ry, t);
    cursorOpacity = Math.min(1, (progress / 0.1) * 1);
    boxOpacity = 0;
  } else if (progress < 0.64) {
    // Stage 1: Cursor drags diagonally from top-left to bottom-right sketching wireframe!
    const t = easeOutCubic((progress - 0.24) / 0.4);
    boxW = rw * t;
    boxH = rh * t;
    cursorX = rx + boxW;
    cursorY = ry + boxH;
    boxOpacity = 0.92;
    fillOpacity = 1 - t * 0.35;
    handlesOpacity = Math.min(1, t * 1.4);
    dimOpacity = Math.min(1, Math.max(0, (t - 0.25) / 0.45));

    // Progressive reveal of real DOM element synced with agent drag in Tour Mode
    if (task.revealDom) {
      const insetRight = Math.max(0, (1 - t) * 100);
      const insetBottom = Math.max(0, (1 - t) * 100);
      task.el.style.opacity = String(Math.min(1, 0.18 + t * 0.85));
      task.el.style.clipPath = `inset(0% ${insetRight.toFixed(1)}% ${insetBottom.toFixed(1)}% 0%)`;
    }
  } else if (progress < 0.84) {
    // Stage 2: Crisp inspection lock-in (8 handles + WxH pill + smart guides)
    const t = (progress - 0.64) / 0.2;
    boxW = rw;
    boxH = rh;
    cursorX = rx + rw + 6 * easeOutCubic(t);
    cursorY = ry + rh + 4 * easeOutCubic(t);
    boxOpacity = 0.95;
    fillOpacity = Math.max(0, 0.55 * (1 - t));
    handlesOpacity = 1;
    dimOpacity = 1;

    if (task.revealDom && !task.domUnlocked) {
      task.domUnlocked = true;
      restoreElementStyles(task.el);
      if (task.playTick) {
        playBlueprintTick(task.layerIndex);
      }
    }
  } else {
    // Stage 3: Precision dissolve cleanly away
    const t = easeOutCubic((progress - 0.84) / 0.16);
    boxW = rw;
    boxH = rh;
    cursorX = rx + rw + 6 + t * 18;
    cursorY = ry + rh + 4 - t * 10;
    boxOpacity = 1 - t;
    handlesOpacity = 1 - t;
    dimOpacity = 1 - t;
    cursorOpacity = 1 - t;

    if (task.revealDom && !task.domUnlocked) {
      task.domUnlocked = true;
      restoreElementStyles(task.el);
    }
  }

  // Draw alignment smart guides & corner crosshairs
  if (showGuides && boxOpacity > 0.08 && boxW > 6) {
    ctx.save();
    ctx.globalAlpha = boxOpacity * 0.34;
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    const lx = Math.round(rx) + 0.5;
    const ty = Math.round(ry) + 0.5;
    const bx = Math.round(rx + boxW) + 0.5;
    const by = Math.round(ry + boxH) + 0.5;
    ctx.moveTo(0, ty);
    ctx.lineTo(w, ty);
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, h);
    if (progress > 0.55) {
      ctx.moveTo(0, by);
      ctx.lineTo(w, by);
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx, h);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Precision '+' crosshairs at active corners
    ctx.globalAlpha = boxOpacity * 0.75;
    const crossCorners = [
      [lx, ty],
      [bx, by],
    ];
    ctx.beginPath();
    for (const [cx, cy] of crossCorners) {
      ctx.moveTo(cx - 5, cy);
      ctx.lineTo(cx + 5, cy);
      ctx.moveTo(cx, cy - 5);
      ctx.lineTo(cx, cy + 5);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Draw wireframe bounding box, ghost tint, 8 handles, and W×H dimension pill
  if (boxOpacity > 0.01 && boxW > 2 && boxH > 2) {
    ctx.save();
    const x0 = Math.round(rx) + 0.5;
    const y0 = Math.round(ry) + 0.5;
    const bw = Math.round(boxW);
    const bh = Math.round(boxH);

    // Translucent blueprint fill
    if (fillOpacity > 0.01) {
      ctx.globalAlpha = fillOpacity;
      ctx.fillStyle = spec.fill;
      ctx.fillRect(x0, y0, bw, bh);
    }

    // Crisp 1px wireframe stroke
    ctx.globalAlpha = boxOpacity;
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x0, y0, bw, bh);

    // Corner precision bracket accents
    const cornerLen = Math.min(10, bw * 0.2, bh * 0.2);
    if (cornerLen >= 4) {
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      // Top-left
      ctx.moveTo(x0, y0 + cornerLen);
      ctx.lineTo(x0, y0);
      ctx.lineTo(x0 + cornerLen, y0);
      // Top-right
      ctx.moveTo(x0 + bw - cornerLen, y0);
      ctx.lineTo(x0 + bw, y0);
      ctx.lineTo(x0 + bw, y0 + cornerLen);
      // Bottom-left
      ctx.moveTo(x0, y0 + bh - cornerLen);
      ctx.lineTo(x0, y0 + bh);
      ctx.lineTo(x0 + cornerLen, y0 + bh);
      // Bottom-right
      ctx.moveTo(x0 + bw - cornerLen, y0 + bh);
      ctx.lineTo(x0 + bw, y0 + bh);
      ctx.lineTo(x0 + bw, y0 + bh - cornerLen);
      ctx.stroke();
    }

    // 8 Figma-style resize handles
    if (handlesOpacity > 0.05 && bw > 24 && bh > 18) {
      ctx.globalAlpha = handlesOpacity;
      const hs = 4.5;
      const half = hs * 0.5;
      const points = [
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
      for (const [px, py] of points) {
        ctx.fillRect(px - half, py - half, hs, hs);
        ctx.strokeRect(px - half, py - half, hs, hs);
      }
    }

    // Live pixel dimension badge ("428 × 68")
    if (dimOpacity > 0.05 && bw > 44) {
      ctx.globalAlpha = dimOpacity;
      ctx.font = '500 9.5px "JetBrains Mono", ui-monospace, monospace';
      const dimLabel = `${Math.round(rw)} × ${Math.round(rh)}`;
      const tw = ctx.measureText(dimLabel).width;
      const pw = tw + 10;
      const ph = 16;
      const px = x0 + bw * 0.5 - pw * 0.5;
      const py = y0 + bh + 6;

      if (py + ph < h - 8) {
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, 4);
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

  // Draw flying agent cursor on top
  drawAgentCursor(ctx, cursorX, cursorY, task.role, spec.color, spec.ink, cursorOpacity, isLight);

  return {
    done: progress >= 1,
    rect: boxOpacity > 0.08 ? { x: rx, y: ry, w: boxW, h: boxH } : null,
  };
}

export default function AgentSwarmOverlay({ onTourStateChange, tourTriggerId = 0 }) {
  const { isLight } = useTheme();
  const { t } = useLanguage();
  const tier = useMemo(() => detectDeviceTier(), []);

  const canvasRef = useRef(null);
  const isLightRef = useRef(isLight);
  isLightRef.current = isLight;

  // Tour UI state
  const [tourMode, setTourMode] = useState('idle'); // 'idle' | 'scanning' | 'touring' | 'paused' | 'complete'
  const [tourSpeed, setTourSpeed] = useState(1);
  const [builtLayers, setBuiltLayers] = useState(0);
  const [totalLayers, setTotalLayers] = useState(0);
  const [soundOn, setSoundOn] = useState(isSoundEnabled());

  const engineRef = useRef({
    tasks: [],
    rafId: 0,
    sleeping: true,
    builtSections: new Set(),
    rulerAlpha: 0,
    rulerTarget: 0,
    tourCancel: null,
    tourPaused: false,
    tourSpeed: 1,
  });

  useEffect(() => {
    engineRef.current.tourSpeed = tourSpeed;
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

  // Size High-DPI Retina canvas (capped at 1.75x DPR: razor sharp at ~50% lower fill-rate)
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
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }, [tier.lowEnd]);

  useEffect(() => {
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas, { passive: true });
    return () => window.removeEventListener('resize', resizeCanvas);
  }, [resizeCanvas]);

  const renderFrame = useCallback(() => {
    const eng = engineRef.current;
    const canvas = canvasRef.current;
    if (!canvas) {
      eng.sleeping = true;
      eng.rafId = 0;
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    ctx.clearRect(0, 0, vw, vh);

    const now = performance.now();
    const scrollY = window.scrollY || 0;
    const activeRects = [];
    const remaining = [];
    const light = isLightRef.current;
    const showGuides = !tier.isMobile || scrollStore.agentTourActive;

    for (let i = 0; i < eng.tasks.length; i++) {
      const task = eng.tasks[i];
      if (now < task.startTime) {
        remaining.push(task);
        continue;
      }
      const res = drawBlueprintTask(ctx, task, now, scrollY, light, showGuides);
      if (res.rect) activeRects.push(res.rect);
      if (!res.done) {
        remaining.push(task);
      } else {
        if (task.revealDom && !task.domUnlocked) {
          task.domUnlocked = true;
          restoreElementStyles(task.el);
        }
        task.onDone?.();
      }
    }
    eng.tasks = remaining;

    // Smooth fade for pixel rulers
    eng.rulerAlpha += (eng.rulerTarget - eng.rulerAlpha) * 0.14;
    if (Math.abs(eng.rulerAlpha - eng.rulerTarget) < 0.008) {
      eng.rulerAlpha = eng.rulerTarget;
    }
    if (eng.rulerAlpha > 0.01 && !tier.isMobile) {
      drawPixelRulers(ctx, vw, vh, activeRects, eng.rulerAlpha, light);
    }

    if (eng.tasks.length === 0 && eng.rulerAlpha <= 0.01 && eng.rulerTarget === 0) {
      ctx.clearRect(0, 0, vw, vh);
      eng.sleeping = true;
      eng.rafId = 0;
      return;
    }

    eng.rafId = window.requestAnimationFrame(renderFrame);
  }, [tier.isMobile]);

  const wakeEngine = useCallback(() => {
    const eng = engineRef.current;
    if (!eng.sleeping) return;
    eng.sleeping = false;
    eng.rafId = window.requestAnimationFrame(renderFrame);
  }, [renderFrame]);

  const enqueueElements = useCallback(
    (elements, options = {}) => {
      const {
        baseDelay = 0,
        stagger = 90,
        duration = 820,
        revealDom = false,
        playTick = false,
        speed = 1,
        showRulersBriefly = false,
        onEachDone,
      } = options;

      const eng = engineRef.current;
      const now = performance.now();
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      const maxBatch = tier.isMobile ? 4 : elements.length;
      const batch = elements.slice(0, maxBatch);
      const scrollY = window.scrollY || 0;

      // Single read pass before queuing (zero layout thrashing!)
      const measured = batch.map((el) => ({ el, rect: el.getBoundingClientRect() }));

      measured.forEach(({ el, rect }, idx) => {
        if (rect.width < 2 || rect.height < 2) {
          if (revealDom) restoreElementStyles(el);
          onEachDone?.();
          return;
        }

        // Launch agent from balanced architectural margins around viewport
        const side = idx % 4;
        let originX = vw * 0.5;
        let originY = vh * 0.5;
        if (side === 0) {
          originX = Math.max(24, rect.left - 120);
          originY = Math.max(24, rect.top - 90);
        } else if (side === 1) {
          originX = Math.min(vw - 32, rect.right + 110);
          originY = Math.max(32, rect.top - 70);
        } else if (side === 2) {
          originX = Math.max(24, rect.left - 90);
          originY = Math.min(vh - 32, rect.bottom + 80);
        } else {
          originX = Math.min(vw - 32, rect.right + 100);
          originY = Math.min(vh - 32, rect.bottom + 70);
        }

        const ctrl1X = originX + (rect.left - originX) * 0.35 + (idx % 2 === 0 ? -42 : 42);
        const ctrl1Y = originY + (rect.top - originY) * 0.25 - 35;
        const ctrl2X = rect.left + (originX - rect.left) * 0.2;
        const ctrl2Y = rect.top - 28;

        const role = el.getAttribute('data-agent-layer') || 'UI';

        eng.tasks.push({
          el,
          docLeft: rect.left,
          docTop: rect.top + scrollY,
          rw: rect.width,
          rh: rect.height,
          role,
          colorIdx: idx,
          layerIndex: idx,
          originX,
          originY,
          ctrl1X,
          ctrl1Y,
          ctrl2X,
          ctrl2Y,
          startTime: now + baseDelay + idx * stagger,
          duration,
          speed,
          revealDom,
          domUnlocked: false,
          playTick,
          onDone: onEachDone,
        });
      });

      if (showRulersBriefly && !tier.isMobile) {
        eng.rulerTarget = 0.86;
        const totalWindow = baseDelay + batch.length * stagger + duration + 140;
        window.setTimeout(() => {
          if (!scrollStore.agentTourActive) {
            engineRef.current.rulerTarget = 0;
          }
        }, totalWindow);
      }

      wakeEngine();
    },
    [tier.isMobile, wakeEngine]
  );

  // HYBRID MODE 1: Fast architectural Hero Blueprint Sweep timed right as Split Shutters part (~1.38s)
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;

    const timer = window.setTimeout(() => {
      if (scrollStore.agentTourActive || window.scrollY > 140) return;
      const heroEls = Array.from(document.querySelectorAll('[data-agent-section="hero"]'));
      if (heroEls.length === 0) return;
      engineRef.current.builtSections.add('hero');
      enqueueElements(heroEls, {
        baseDelay: 40,
        stagger: 85,
        duration: 840,
        revealDom: false,
        showRulersBriefly: true,
      });
    }, 1360);

    return () => window.clearTimeout(timer);
  }, [enqueueElements]);

  // HYBRID MODE 2: Non-blocking fast section construction as user scrolls down naturally
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;

    const sectionIds = ['works', 'craft', 'behind-build', 'journey', 'contact'];
    const targets = sectionIds
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    if (targets.length === 0) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (scrollStore.agentTourActive) return;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = entry.target.id;
          if (!id || engineRef.current.builtSections.has(id)) continue;
          engineRef.current.builtSections.add(id);

          const layerEls = Array.from(
            entry.target.querySelectorAll('[data-agent-layer]')
          ).filter((el) => {
            const r = el.getBoundingClientRect();
            return r.bottom > -40 && r.top < window.innerHeight + 180;
          });

          if (layerEls.length > 0) {
            enqueueElements(layerEls.slice(0, tier.isMobile ? 3 : 6), {
              baseDelay: 30,
              stagger: 75,
              duration: 740,
              revealDom: false,
              showRulersBriefly: false,
            });
          }
        }
      },
      { threshold: 0.14, rootMargin: '0px 0px -8% 0px' }
    );

    targets.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, [enqueueElements, tier.isMobile]);

  // Stop Tour cleanly & guarantee every DOM element is 100% restored
  const stopAgentTour = useCallback(() => {
    const eng = engineRef.current;
    if (eng.tourCancel) {
      eng.tourCancel();
      eng.tourCancel = null;
    }
    eng.tasks = [];
    eng.rulerTarget = 0;
    eng.tourPaused = false;
    scrollStore.agentTourActive = false;
    restoreAllLayers();
    setTourMode('idle');
    onTourStateChange?.(false);
    wakeEngine();
  }, [onTourStateChange, wakeEngine]);

  // HYBRID MODE 3: Full Cinematic Video-1 "Agent Tour" Auto-Builder
  const startAgentTour = useCallback(async () => {
    playShutterClick();

    // Cancel any existing tour cleanly
    if (engineRef.current.tourCancel) {
      engineRef.current.tourCancel();
    }

    let cancelled = false;
    engineRef.current.tourCancel = () => {
      cancelled = true;
    };
    engineRef.current.tourPaused = false;
    engineRef.current.tasks = [];

    scrollStore.agentTourActive = true;
    onTourStateChange?.(true);
    setTourMode('scanning');

    const waitMs = (ms) =>
      new Promise((resolve) => {
        const start = performance.now();
        const check = () => {
          if (cancelled) return resolve();
          if (engineRef.current.tourPaused) {
            window.setTimeout(check, 80);
            return;
          }
          const spd = engineRef.current.tourSpeed || 1;
          if ((performance.now() - start) * spd >= ms) {
            resolve();
          } else {
            window.setTimeout(check, 24);
          }
        };
        check();
      });

    // Smoothly return to top of page first
    window.scrollTo({ top: 0, behavior: 'instant' });
    await waitMs(120);
    if (cancelled) return;

    const sectionOrder = ['top', 'works', 'craft', 'behind-build', 'journey', 'contact'];
    const allLayers = [];
    const grouped = [];

    for (const secId of sectionOrder) {
      const secEl = document.getElementById(secId);
      if (!secEl) continue;
      const els = Array.from(secEl.querySelectorAll('[data-agent-layer]'));
      if (els.length === 0) continue;
      grouped.push({ secId, secEl, els });
      allLayers.push(...els);
    }

    setTotalLayers(allLayers.length);
    setBuiltLayers(0);

    // Mask all targeted layers gently before agents construct them one by one
    allLayers.forEach((el) => {
      el.style.opacity = '0.06';
      el.style.clipPath = 'inset(0% 100% 100% 0%)';
    });

    engineRef.current.rulerTarget = 1;
    wakeEngine();

    await waitMs(420);
    if (cancelled) return;

    setTourMode('touring');
    let builtCount = 0;

    for (let gIdx = 0; gIdx < grouped.length; gIdx++) {
      if (cancelled) break;
      const { secEl, els } = grouped[gIdx];

      // Scroll smoothly to each chapter (Hero stays at y=0)
      if (gIdx > 0) {
        const targetTop = Math.max(
          0,
          secEl.getBoundingClientRect().top + window.scrollY - 64
        );
        window.scrollTo({ top: targetTop, behavior: 'smooth' });
        await waitMs(640);
        if (cancelled) break;
      }

      // Split large sections into visible viewport waves so user sees every card built live!
      const waveSize = tier.isMobile ? 3 : 4;
      for (let i = 0; i < els.length; i += waveSize) {
        if (cancelled) break;
        const slice = els.slice(i, i + waveSize);

        // If this wave sits below viewport fold, glide down to frame it cleanly
        const firstRect = slice[0].getBoundingClientRect();
        if (firstRect.top > window.innerHeight * 0.72 || firstRect.top < 40) {
          const desiredY = Math.max(
            0,
            firstRect.top + window.scrollY - Math.round(window.innerHeight * 0.22)
          );
          window.scrollTo({ top: desiredY, behavior: 'smooth' });
          await waitMs(480);
          if (cancelled) break;
        }

        const spd = engineRef.current.tourSpeed || 1;
        await new Promise((resolveWave) => {
          let pending = slice.length;
          const onDone = () => {
            builtCount += 1;
            setBuiltLayers(builtCount);
            pending -= 1;
            if (pending <= 0) resolveWave();
          };
          enqueueElements(slice, {
            baseDelay: 20,
            stagger: 120 / spd,
            duration: 920 / spd,
            revealDom: true,
            playTick: true,
            speed: 1,
            onEachDone: onDone,
          });
        });

        await waitMs(120);
      }
    }

    if (!cancelled) {
      restoreAllLayers();
      setBuiltLayers(allLayers.length);
      setTourMode('complete');
      engineRef.current.rulerTarget = 0.55;
      wakeEngine();
    }
  }, [enqueueElements, onTourStateChange, tier.isMobile, wakeEngine]);

  // Allow Esc key or manual wheel/touch interruption to exit Tour gracefully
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

  // Launch tour whenever Navbar Agent Tour trigger increments
  const lastTriggerRef = useRef(tourTriggerId);
  useEffect(() => {
    if (tourTriggerId > lastTriggerRef.current) {
      lastTriggerRef.current = tourTriggerId;
      startAgentTour();
    }
  }, [tourTriggerId, startAgentTour]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (engineRef.current.rafId) {
        window.cancelAnimationFrame(engineRef.current.rafId);
      }
      if (engineRef.current.tourCancel) {
        engineRef.current.tourCancel();
      }
      scrollStore.agentTourActive = false;
      restoreAllLayers();
    };
  }, []);

  const togglePause = () => {
    playShutterClick();
    const nextPaused = !engineRef.current.tourPaused;
    engineRef.current.tourPaused = nextPaused;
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

  const palette = isLight ? AGENT_PALETTE_LIGHT : AGENT_PALETTE_DARK;
  const pct = totalLayers > 0 ? Math.min(100, Math.round((builtLayers / totalLayers) * 100)) : 0;

  return (
    <>
      {/* Single High-DPI Retina 2D Canvas Overlay (0% CPU when sleeping) */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[42]"
      />

      {/* Active Tour Mode: Video-1 Inspired Sleek Floating Control Bar (Bottom-Center) */}
      {tourMode !== 'idle' && (
        <div
          role="region"
          aria-label="Agent Tour Controls"
          className="fixed bottom-4 sm:bottom-6 inset-x-0 z-[48] flex justify-center px-3 pointer-events-none"
        >
          <div className="pointer-events-auto optical-glass rounded-full px-3.5 sm:px-4 h-11 sm:h-12 shadow-[var(--shadow-nav)] flex items-center gap-2.5 sm:gap-3.5 max-w-full overflow-x-auto no-scrollbar">
            {/* Editorial Agent Swarm Dots */}
            <div className="hidden sm:flex items-center -space-x-1 shrink-0" aria-hidden="true">
              {palette.map((agent) => (
                <span
                  key={agent.role}
                  className="h-3 w-3 rounded-full ring-1 ring-[var(--surface-canvas)]"
                  style={{ backgroundColor: agent.color }}
                />
              ))}
            </div>

            {/* Live Layer Counter + Micro Progress Bar */}
            <div className="flex items-center gap-2.5 shrink-0 font-mono-tech text-[10.5px] sm:text-[11px] text-[var(--ink-secondary)]">
              <span className="text-[var(--ink-primary)] font-medium">
                {tier.isMobile ? '4' : '6'} {t.nav.agentAgents}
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

            {/* Status / Pause / Replay Control */}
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

            {/* 1x / 2x Speed Toggle */}
            <button
              type="button"
              onClick={toggleSpeed}
              aria-label={`Speed ${tourSpeed}x`}
              className="h-7 px-2.5 rounded-full border border-[var(--border-medium)] text-[10.5px] font-mono-tech text-[var(--ink-primary)] hover:border-[var(--accent)] transition-colors cursor-pointer shrink-0"
            >
              {tourSpeed}x
            </button>

            {/* Quick Audio Toggle */}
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

            {/* Close Tour */}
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
