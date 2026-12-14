import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { dampValue, scrollStore } from '../../lib/scrollStore';
import { detectDeviceTier } from '../../lib/deviceTier';

const DUST_VERTEX_SHADER = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aWarmth;

  uniform float uTime;
  uniform vec2 uMouse;
  uniform float uPixelRatio;
  uniform float uOpacity;

  varying float vAlpha;
  varying float vWarmth;

  void main() {
    vec3 pos = position;

    // Lazy atmospheric float in 3D gallery space
    float t = uTime * aSpeed + aPhase;
    pos.y += mod(uTime * (0.045 * aSpeed) + aPhase, 4.4) - 2.2;
    pos.x += sin(t * 0.7) * 0.14 - uMouse.x * (0.18 + pos.z * 0.08);
    pos.y -= uMouse.y * 0.08;
    pos.z += cos(t * 0.5) * 0.08;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float depthSize = aScale * (4.2 / max(-mvPosition.z, 1.0));
    gl_PointSize = clamp(depthSize * uPixelRatio, 1.5, 22.0);

    // Gentle organic twinkle
    float twinkle = 0.45 + 0.55 * sin(t * 1.35);
    float edgeFade = smoothstep(-2.1, -1.3, pos.y) * (1.0 - smoothstep(1.3, 2.1, pos.y));
    vAlpha = twinkle * edgeFade * uOpacity * 0.42;
    vWarmth = aWarmth;
  }
`;

const DUST_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;
  varying float vWarmth;

  void main() {
    float d = distance(gl_PointCoord, vec2(0.5));
    if (d > 0.5) discard;

    // Soft circular bokeh falloff
    float soft = pow(1.0 - smoothstep(0.0, 0.5, d), 2.1);
    vec3 silver = vec3(0.92, 0.91, 0.89);
    vec3 tungsten = vec3(0.88, 0.68, 0.42);
    vec3 col = mix(silver, tungsten, vWarmth);

    gl_FragColor = vec4(col, soft * vAlpha);
  }
`;

export default function StudioDustMotes() {
  const tier = useMemo(() => detectDeviceTier(), []);
  const matRef = useRef(null);
  const pointsRef = useRef(null);
  const smoothHeroRef = useRef(0);

  const count = tier.lowEnd || tier.isMobile ? 20 : 48;

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);
    const warmth = new Float32Array(count);

    // Deterministic seeded distribution for clean gallery balance
    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * 6.8;
      positions[i * 3 + 1] = (rand() - 0.5) * 3.8;
      // Span both behind Majid (-1.45..-0.25) and subtly in front (+0.15..+0.65)
      positions[i * 3 + 2] = rand() < 0.72 ? -1.45 + rand() * 1.15 : 0.15 + rand() * 0.55;

      scales[i] = 4.5 + rand() * 8.5;
      phases[i] = rand() * Math.PI * 2;
      speeds[i] = 0.55 + rand() * 0.95;
      warmth[i] = rand() > 0.48 ? 0.85 : 0.15;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aWarmth', new THREE.BufferAttribute(warmth, 1));
    return geo;
  }, [count]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1 },
      uOpacity: { value: 1 },
    }),
    []
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    smoothHeroRef.current = dampValue(smoothHeroRef.current, scrollStore.heroProgress, 7.0, dt);
    const opacity = 1 - THREE.MathUtils.smoothstep(smoothHeroRef.current, 0.25, 0.82);

    if (pointsRef.current) {
      pointsRef.current.visible = opacity > 0.01 && !scrollStore.worksPinnedActive;
    }
    if (!matRef.current || opacity <= 0.01) return;

    matRef.current.uniforms.uTime.value = state.clock.elapsedTime;
    matRef.current.uniforms.uMouse.value.set(scrollStore.mouseX, scrollStore.mouseY);
    matRef.current.uniforms.uOpacity.value = opacity;
  });

  return (
    <points ref={pointsRef} geometry={geometry} renderOrder={12}>
      <shaderMaterial
        ref={matRef}
        vertexShader={DUST_VERTEX_SHADER}
        fragmentShader={DUST_FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
