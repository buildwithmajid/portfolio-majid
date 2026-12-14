import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import ErrorBoundary from '../ErrorBoundary';
import DepthPortraitMesh from './DepthPortraitMesh';
import StudioDustMotes from './StudioDustMotes';
import CurvedWorksReel from './CurvedWorksReel';
import { dampValue, scrollStore } from '../../lib/scrollStore';
import { detectDeviceTier } from '../../lib/deviceTier';

function StageController({ canPinCinema }) {
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    scrollStore.mouseX = dampValue(scrollStore.mouseX, scrollStore.targetMouseX, 6.5, dt);
    scrollStore.mouseY = dampValue(scrollStore.mouseY, scrollStore.targetMouseY, 6.5, dt);
    scrollStore.velocity = dampValue(scrollStore.velocity, 0, 7.0, dt);

    // Subtle autonomous gimbal breathing + cursor parallax
    const t = state.clock.elapsedTime;
    const cam = state.camera;
    const baseZ = 5.0 + Math.sin(t * 0.38) * 0.04;
    const idleX = Math.sin(t * 0.42) * 0.045;
    const idleY = Math.cos(t * 0.31) * 0.024;
    const targetX = idleX + scrollStore.mouseX * (canPinCinema ? 0.09 : 0.03);
    const targetY = idleY + scrollStore.mouseY * (canPinCinema ? 0.055 : 0.02);
    cam.position.x = dampValue(cam.position.x, targetX, 5.5, dt);
    cam.position.y = dampValue(cam.position.y, targetY, 5.5, dt);
    cam.position.z = dampValue(cam.position.z, baseZ, 3.5, dt);
    cam.lookAt(0, 0, 0);
  });

  return null;
}

export default function CinemaStageCanvas({
  projects,
  onSelectProject,
  onJumpToIndex,
  onWebglFallback,
}) {
  const tier = useMemo(() => detectDeviceTier(), []);
  const [contextLost, setContextLost] = useState(false);
  const [paused, setPaused] = useState(false);
  const canvasDomRef = useRef(null);

  useEffect(() => {
    if (tier.reducedMotion) {
      scrollStore.webglFailed = true;
      onWebglFallback?.(true);
      return undefined;
    }

    const handlePointerMove = (e) => {
      if (scrollStore.isDrawerOpen) return;
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = -((e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1);
      scrollStore.targetMouseX = Math.max(-1, Math.min(1, nx));
      scrollStore.targetMouseY = Math.max(-1, Math.min(1, ny));
    };

    const handleVisibility = () => {
      setPaused(document.hidden);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('visibilitychange', handleVisibility);
      document.body.style.cursor = '';
    };
  }, [tier.reducedMotion, onWebglFallback]);

  // Throttle rendering when user is deep in static Limestone sections
  useEffect(() => {
    if (tier.reducedMotion) return undefined;
    const interval = window.setInterval(() => {
      const shouldSleep = !scrollStore.webglActive && !document.hidden;
      setPaused((prev) => (prev === shouldSleep ? prev : shouldSleep));
    }, 220);
    return () => window.clearInterval(interval);
  }, [tier.reducedMotion]);

  if (tier.reducedMotion || contextLost) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none select-none"
      aria-hidden="true"
    >
      <ErrorBoundary
        fallback={null}
        onError={() => {
          scrollStore.webglFailed = true;
          setContextLost(true);
          onWebglFallback?.(true);
        }}
      >
        <Canvas
          dpr={tier.dpr}
          frameloop={paused ? 'never' : 'always'}
          camera={{ position: [0, 0, 5], fov: 38, near: 0.1, far: 40 }}
          eventSource={typeof document !== 'undefined' ? document.body : undefined}
          eventPrefix="client"
          gl={{
            antialias: !tier.lowEnd,
            alpha: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.04,
          }}
          onCreated={({ gl }) => {
            canvasDomRef.current = gl.domElement;
            const handleLost = (evt) => {
              evt.preventDefault();
              scrollStore.webglFailed = true;
              setContextLost(true);
              onWebglFallback?.(true);
            };
            gl.domElement.addEventListener('webglcontextlost', handleLost, false);
          }}
        >
          <Suspense fallback={null}>
            <StageController canPinCinema={tier.canPinCinema} />
            <DepthPortraitMesh />
            <StudioDustMotes />
            {tier.canPinCinema && (
              <CurvedWorksReel
                projects={projects}
                onSelectProject={onSelectProject}
                onJumpToIndex={onJumpToIndex}
              />
            )}
          </Suspense>
        </Canvas>
      </ErrorBoundary>
    </div>
  );
}
