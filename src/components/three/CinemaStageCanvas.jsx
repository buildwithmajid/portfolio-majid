import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import ErrorBoundary from '../ErrorBoundary';
import DepthPortraitMesh from './DepthPortraitMesh';
import StudioDustMotes from './StudioDustMotes';
import { dampValue, scrollStore } from '../../lib/scrollStore';
import { detectDeviceTier } from '../../lib/deviceTier';

const DARK_BG_COLOR = new THREE.Color('#060708');
const LIGHT_BG_COLOR = new THREE.Color('#EFECE6');
const WORK_COLOR = new THREE.Color();

function StageController() {
  const { gl } = useThree();

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    scrollStore.mouseX = dampValue(scrollStore.mouseX, scrollStore.targetMouseX, 5.5, dt);
    scrollStore.mouseY = dampValue(scrollStore.mouseY, scrollStore.targetMouseY, 5.5, dt);
    scrollStore.velocity = dampValue(scrollStore.velocity, 0, 6.8, dt);
    scrollStore.themeMix = dampValue(scrollStore.themeMix, scrollStore.themeTarget, 7.2, dt);

    WORK_COLOR.lerpColors(DARK_BG_COLOR, LIGHT_BG_COLOR, scrollStore.themeMix);
    gl.setClearColor(WORK_COLOR, 1);

    const t = state.clock.elapsedTime;
    const cam = state.camera;

    // Parallel cinema dolly breathing + pointer shift (keeps portrait plane square to lens)
    const targetX = Math.sin(t * 0.36) * 0.024 + scrollStore.mouseX * 0.11;
    const targetY = Math.cos(t * 0.27) * 0.015 + scrollStore.mouseY * 0.05;
    const targetZ = 5.0 - scrollStore.heroProgress * 0.28;

    cam.position.x = dampValue(cam.position.x, targetX, 5.2, dt);
    cam.position.y = dampValue(cam.position.y, targetY, 5.2, dt);
    cam.position.z = dampValue(cam.position.z, targetZ, 5.2, dt);
    cam.lookAt(cam.position.x * 0.85, cam.position.y * 0.85, -1.8);
  });

  return null;
}

const CinemaStageCanvas = React.memo(function CinemaStageCanvas({ onWebglFallback }) {
  const tier = useMemo(() => detectDeviceTier(), []);
  const [contextLost, setContextLost] = useState(false);
  const [paused, setPaused] = useState(false);
  const canvasDomRef = useRef(null);

  useEffect(() => {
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
    };
  }, []);

  // Auto-sleep GPU as soon as the user scrolls past the Hero stage
  useEffect(() => {
    const interval = window.setInterval(() => {
      const shouldSleep = !scrollStore.webglActive && !document.hidden;
      setPaused((prev) => (prev === shouldSleep ? prev : shouldSleep));
    }, 180);
    return () => window.clearInterval(interval);
  }, []);

  if (contextLost) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none select-none"
      style={{ visibility: paused ? 'hidden' : 'visible' }}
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
          camera={{ position: [0, 0, 5], fov: 38, near: 0.1, far: 30 }}
          gl={{
            antialias: false,
            alpha: false,
            depth: false,
            stencil: false,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.02,
          }}
          onCreated={({ gl }) => {
            canvasDomRef.current = gl.domElement;
            gl.setClearColor(scrollStore.theme === 'light' ? '#EFECE6' : '#060708', 1);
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
            <StageController />
            <DepthPortraitMesh />
            <StudioDustMotes />
          </Suspense>
        </Canvas>
      </ErrorBoundary>
    </div>
  );
});

export default CinemaStageCanvas;
