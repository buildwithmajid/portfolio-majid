import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import ErrorBoundary from '../ErrorBoundary';
import { useTheme } from '../../context/ThemeContext';
import { detectDeviceTier } from '../../lib/deviceTier';
import { dampValue } from '../../lib/scrollStore';

const SCREEN_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SCREEN_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTexture;
  uniform float uGlareShift;
  uniform float uTheme;

  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uTexture, vUv);
    // Subtle diagonal studio softbox reflection sweeping across optical screen glass
    float diag = vUv.x * 0.72 + vUv.y * 0.55 - 0.58 - uGlareShift * 0.55;
    float streak = exp(-pow(diag * 4.8, 2.0)) * mix(0.085, 0.14, uTheme);
    float edgeSheen = pow(1.0 - min(vUv.x, 1.0 - vUv.x) * 2.0, 4.0) * 0.04;
    vec3 glareTint = mix(vec3(0.95, 0.86, 0.72), vec3(1.0, 0.99, 0.97), uTheme);
    vec3 col = tex.rgb + glareTint * (streak + edgeSheen);
    gl_FragColor = vec4(col, 1.0);
  }
`;

function DisplayHardwareMesh({ imgSrc, isLight, dragStateRef }) {
  const { gl } = useThree();
  const groupRef = useRef(null);
  const screenMatRef = useRef(null);
  const shadowMatRef = useRef(null);

  const texture = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const tex = loader.load(imgSrc);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy?.() || 4);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }, [imgSrc, gl]);

  useEffect(() => {
    return () => texture.dispose();
  }, [texture]);

  const screenUniforms = useMemo(
    () => ({
      uTexture: { value: texture },
      uGlareShift: { value: 0 },
      uTheme: { value: isLight ? 1 : 0 },
    }),
    [texture]
  );

  // Soft elliptical ground contact shadow texture (procedural 0 KB)
  const shadowTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const grad = ctx.createRadialGradient(128, 64, 10, 128, 64, 118);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.18)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => {
    return () => shadowTexture?.dispose();
  }, [shadowTexture]);

  const smoothRot = useRef({ x: 0.04, y: -0.14 });

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const drag = dragStateRef.current;

    const targetY = drag.active
      ? drag.rotY
      : -0.12 + drag.hoverX * 0.24 + Math.sin(t * 0.55) * 0.035;
    const targetX = drag.active
      ? drag.rotX
      : 0.04 - drag.hoverY * 0.12 + Math.cos(t * 0.45) * 0.015;

    smoothRot.current.x = dampValue(smoothRot.current.x, targetX, 7.5, dt);
    smoothRot.current.y = dampValue(smoothRot.current.y, targetY, 7.5, dt);

    if (groupRef.current) {
      groupRef.current.rotation.x = smoothRot.current.x;
      groupRef.current.rotation.y = smoothRot.current.y;
      groupRef.current.position.y = 0.08 + Math.sin(t * 0.95) * 0.022;
    }

    if (screenMatRef.current) {
      screenMatRef.current.uniforms.uGlareShift.value = smoothRot.current.y * 1.4;
      screenMatRef.current.uniforms.uTheme.value = dampValue(
        screenMatRef.current.uniforms.uTheme.value,
        isLight ? 1 : 0,
        7,
        dt
      );
    }

    if (shadowMatRef.current) {
      shadowMatRef.current.opacity = isLight ? 0.34 : 0.65;
    }
  });

  const chassisColor = isLight ? '#D4CFC5' : '#1E222A';
  const standColor = isLight ? '#C7C1B6' : '#262B34';

  return (
    <group>
      <group ref={groupRef} position={[0, 0.08, 0]}>
        {/* Anodized Titanium / Brushed Aluminum Unibody Frame */}
        <RoundedBox args={[3.36, 2.14, 0.082]} radius={0.055} smoothness={4} position={[0, 0.16, 0]}>
          <meshPhysicalMaterial
            color={chassisColor}
            metalness={0.86}
            roughness={0.24}
            clearcoat={0.72}
            clearcoatRoughness={0.2}
          />
        </RoundedBox>

        {/* Flush Edge-to-Edge Obsidian Glass Bezel */}
        <RoundedBox args={[3.26, 2.04, 0.018]} radius={0.036} smoothness={4} position={[0, 0.16, 0.038]}>
          <meshPhysicalMaterial
            color="#07080A"
            metalness={0.18}
            roughness={0.09}
            clearcoat={1.0}
            clearcoatRoughness={0.06}
          />
        </RoundedBox>

        {/* Crisp Project Display Screen Plane with Live Specular Sweep */}
        <mesh position={[0, 0.16, 0.05]}>
          <planeGeometry args={[3.12, 1.94]} />
          <shaderMaterial
            ref={screenMatRef}
            vertexShader={SCREEN_VERTEX_SHADER}
            fragmentShader={SCREEN_FRAGMENT_SHADER}
            uniforms={screenUniforms}
            toneMapped={false}
          />
        </mesh>

        {/* Micro Machined Brass Camera Lens Dot */}
        <mesh position={[0, 1.158, 0.049]}>
          <circleGeometry args={[0.014, 16]} />
          <meshBasicMaterial color="#D9A464" />
        </mesh>

        {/* Cantilevered Studio Neck Stem */}
        <RoundedBox
          args={[0.42, 0.66, 0.048]}
          radius={0.015}
          smoothness={2}
          position={[0, -0.96, -0.14]}
          rotation={[0.2, 0, 0]}
        >
          <meshPhysicalMaterial
            color={standColor}
            metalness={0.88}
            roughness={0.26}
            clearcoat={0.5}
          />
        </RoundedBox>

        {/* Machined Solid Studio Base Foot */}
        <RoundedBox args={[1.18, 0.042, 0.68]} radius={0.016} smoothness={3} position={[0, -1.27, -0.02]}>
          <meshPhysicalMaterial
            color={standColor}
            metalness={0.86}
            roughness={0.24}
            clearcoat={0.62}
          />
        </RoundedBox>
      </group>

      {/* Soft Studio Contact Shadow Plane */}
      {shadowTexture && (
        <mesh position={[0, -1.26, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[3.1, 1.35]} />
          <meshBasicMaterial
            ref={shadowMatRef}
            map={shadowTexture}
            transparent
            opacity={isLight ? 0.34 : 0.65}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
}

export default function StudioDisplayMockup({ imgSrc, title, hintText }) {
  const { isLight } = useTheme();
  const tier = useMemo(() => detectDeviceTier(), []);
  const [failed, setFailed] = useState(false);
  const [dragging, setDragging] = useState(false);

  const dragStateRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    baseRotY: -0.12,
    baseRotX: 0.04,
    rotY: -0.12,
    rotX: 0.04,
    hoverX: 0,
    hoverY: 0,
  });

  if (!imgSrc) return null;

  // Clean static HD fallback on low-end mobile or WebGL error
  if (failed || tier.lowEnd || tier.isMobile) {
    return (
      <div className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] aspect-[16/10]">
        <img src={imgSrc} alt={`${title} preview`} className="w-full h-full object-cover" />
      </div>
    );
  }

  const handlePointerDown = (e) => {
    const st = dragStateRef.current;
    st.active = true;
    st.startX = e.clientX;
    st.startY = e.clientY;
    st.baseRotY = st.rotY;
    st.baseRotX = st.rotX;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
  };

  const handlePointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const st = dragStateRef.current;
    st.hoverX = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    st.hoverY = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
    if (!st.active) return;
    const dx = (e.clientX - st.startX) / 170;
    const dy = (e.clientY - st.startY) / 190;
    st.rotY = Math.max(-0.62, Math.min(0.62, st.baseRotY + dx));
    st.rotX = Math.max(-0.26, Math.min(0.28, st.baseRotX + dy));
  };

  const handlePointerUp = (e) => {
    const st = dragStateRef.current;
    if (!st.active) return;
    st.active = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    setDragging(false);
  };

  const handlePointerLeave = () => {
    const st = dragStateRef.current;
    st.hoverX = 0;
    st.hoverY = 0;
    if (!st.active) {
      st.rotY = -0.12;
      st.rotX = 0.04;
    }
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      data-cursor="interactive"
      className={`relative overflow-hidden rounded-xl border border-[var(--border-hairline)] aspect-[16/10.5] select-none theme-surface-transition ${
        dragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
      style={{
        background: isLight
          ? 'radial-gradient(circle at 50% 34%, #F9F7F2 0%, #EAE5DC 68%, #DFD9CE 100%)'
          : 'radial-gradient(circle at 50% 34%, #171B22 0%, #0C0E12 68%, #07080A 100%)',
        touchAction: 'none',
      }}
    >
      <ErrorBoundary fallback={null} onError={() => setFailed(true)}>
        <Canvas
          dpr={[1, Math.min(window.devicePixelRatio || 1.25, 1.5)]}
          camera={{ position: [0, 0.14, 4.45], fov: 36, near: 0.1, far: 30 }}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
          }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener(
              'webglcontextlost',
              (evt) => {
                evt.preventDefault();
                setFailed(true);
              },
              false
            );
          }}
        >
          {/* Multi-point photographic studio lighting rig (zero external HDRI fetch) */}
          <ambientLight intensity={isLight ? 0.95 : 0.55} />
          <directionalLight
            position={[3.5, 4.2, 4.5]}
            intensity={isLight ? 1.85 : 2.15}
            color={isLight ? '#FFFBF4' : '#FFE7C2'}
          />
          <directionalLight
            position={[-4.0, 2.0, 2.8]}
            intensity={isLight ? 0.9 : 1.05}
            color={isLight ? '#E2ECF7' : '#8AB8E6'}
          />
          <pointLight
            position={[0.5, -1.2, 2.5]}
            intensity={isLight ? 0.45 : 0.75}
            color="#D9A464"
          />

          <Suspense fallback={null}>
            <DisplayHardwareMesh
              imgSrc={imgSrc}
              isLight={isLight}
              dragStateRef={dragStateRef}
            />
          </Suspense>
        </Canvas>
      </ErrorBoundary>

      {/* Subtle architectural 3D interaction badge */}
      {hintText && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 right-3 px-2.5 py-1 rounded-full optical-glass font-mono-tech text-[10px] tracking-[0.1em] uppercase text-[var(--ink-muted)]"
        >
          {hintText}
        </div>
      )}
    </div>
  );
}
