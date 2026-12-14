import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import ErrorBoundary from '../ErrorBoundary';
import GalleryArchitecture from './GalleryArchitecture';
import HallVideoBackdrop from './HallVideoBackdrop';
import MorphingSculpture from './MorphingSculpture';
import DepthPortraitMesh from './DepthPortraitMesh';
import StudioDustMotes from './StudioDustMotes';
import CurvedWorksReel from './CurvedWorksReel';
import { sampleGalleryCamera } from '../../lib/cameraPath';
import { dampValue, scrollStore } from '../../lib/scrollStore';
import { detectDeviceTier } from '../../lib/deviceTier';

function StageController({ canPinCinema }) {
  const lookAtRef = useRef(new THREE.Vector3(0, 0.06, 2.4));
  const targetLookRef = useRef(new THREE.Vector3(0, 0.06, 2.4));

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    scrollStore.mouseX = dampValue(scrollStore.mouseX, scrollStore.targetMouseX, 6.2, dt);
    scrollStore.mouseY = dampValue(scrollStore.mouseY, scrollStore.targetMouseY, 6.2, dt);
    scrollStore.velocity = dampValue(scrollStore.velocity, 0, 6.8, dt);

    const t = state.clock.elapsedTime;
    const cam = state.camera;

    if (!canPinCinema) {
      // Lightweight mobile/touch camera framing the 2.5D depth portrait
      const targetX = Math.sin(t * 0.42) * 0.03 + scrollStore.mouseX * 0.03;
      const targetY = Math.cos(t * 0.31) * 0.02 + scrollStore.mouseY * 0.02;
      cam.position.x = dampValue(cam.position.x, targetX, 5.5, dt);
      cam.position.y = dampValue(cam.position.y, targetY, 5.5, dt);
      cam.position.z = 5.0;
      cam.lookAt(0, 0, 0);
      return;
    }

    // Desktop One-Shot 3D Architectural Gallery Camera Flight
    const pose = sampleGalleryCamera({
      heroProgress: scrollStore.heroProgress,
      worksProgress: scrollStore.worksProgress,
      closingProgress: scrollStore.closingProgress,
      activeChapter: scrollStore.activeChapter,
      worksPinnedActive: scrollStore.worksPinnedActive,
    });

    const idleX = Math.sin(t * 0.42) * 0.055;
    const idleY = Math.cos(t * 0.31) * 0.028;
    const pointerX = scrollStore.mouseX * 0.24;
    const pointerY = scrollStore.mouseY * 0.13;

    cam.position.x = dampValue(cam.position.x, pose.position[0] + idleX + pointerX, 5.2, dt);
    cam.position.y = dampValue(cam.position.y, pose.position[1] + idleY + pointerY, 5.2, dt);
    cam.position.z = dampValue(cam.position.z, pose.position[2], 5.2, dt);

    if (Math.abs(cam.fov - pose.fov) > 0.05) {
      cam.fov = dampValue(cam.fov, pose.fov, 4.5, dt);
      cam.updateProjectionMatrix();
    }

    targetLookRef.current.set(
      pose.lookAt[0] + pointerX * 0.35,
      pose.lookAt[1] + pointerY * 0.25,
      pose.lookAt[2]
    );
    lookAtRef.current.lerp(targetLookRef.current, Math.min(1, dt * 5.8));
    cam.lookAt(lookAtRef.current);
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

  // Sleep GPU while fully inside bright Limestone chapters; auto-wake for Act I, II, and V Sanctuary
  useEffect(() => {
    if (tier.reducedMotion) return undefined;
    const interval = window.setInterval(() => {
      const shouldSleep = !scrollStore.webglActive && !document.hidden;
      setPaused((prev) => (prev === shouldSleep ? prev : shouldSleep));
    }, 180);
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
          camera={{
            position: tier.canPinCinema ? [0, 0.18, 8.2] : [0, 0, 5],
            fov: tier.canPinCinema ? 37 : 38,
            near: 0.1,
            far: 60,
          }}
          eventSource={typeof document !== 'undefined' ? document.body : undefined}
          eventPrefix="client"
          gl={{
            antialias: !tier.lowEnd,
            alpha: false,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.06,
          }}
          onCreated={({ gl }) => {
            canvasDomRef.current = gl.domElement;
            gl.setClearColor('#06070a', 1);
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

            {/* Desktop Full 3D Architectural Gallery World */}
            {tier.canPinCinema && (
              <>
                <Environment files="/textures/studio_gallery_1k.hdr" environmentIntensity={0.28} />
                <GalleryArchitecture projects={projects} />
                <HallVideoBackdrop projects={projects} />
                <MorphingSculpture projects={projects} />
                <CurvedWorksReel
                  projects={projects}
                  onSelectProject={onSelectProject}
                  onJumpToIndex={onJumpToIndex}
                />
              </>
            )}

            <DepthPortraitMesh isGalleryWorld={tier.canPinCinema} />
            <StudioDustMotes isGalleryWorld={tier.canPinCinema} />

            {/* Selective Filmic Bloom & Soft Vignette (Desktop Only) */}
            {tier.canPinCinema && !tier.lowEnd && (
              <EffectComposer multisampling={0}>
                <Bloom
                  mipmapBlur
                  luminanceThreshold={1.08}
                  luminanceSmoothing={0.22}
                  intensity={0.38}
                />
                <Vignette eskil={false} offset={0.26} darkness={0.44} />
              </EffectComposer>
            )}
          </Suspense>
        </Canvas>
      </ErrorBoundary>
    </div>
  );
}
