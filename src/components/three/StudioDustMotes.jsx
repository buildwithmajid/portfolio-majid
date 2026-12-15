import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { scrollStore } from '../../lib/scrollStore';
import { detectDeviceTier } from '../../lib/deviceTier';

const DUST_VERTEX_SHADER = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  attribute float aSpeed;

  uniform float uTime;
  uniform vec2 uMouse;
  uniform float uPixelRatio;
  uniform float uFade;

  varying float vAlpha;

  void main() {
    vec3 pos = position;
    float t = uTime * aSpeed + aPhase;
    pos.y += mod(uTime * (0.032 * aSpeed) + aPhase, 3.8) - 1.9;
    pos.x += sin(t * 0.55) * 0.12 + uMouse.x * (0.04 + pos.z * 0.09);
    pos.z += cos(t * 0.4) * 0.08;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float depthSize = aScale * (4.2 / max(-mvPosition.z, 1.2));
    gl_PointSize = clamp(depthSize * uPixelRatio, 1.2, 12.0);

    float twinkle = 0.45 + 0.55 * sin(t * 1.1);
    // Motes glow brighter when drifting inside the diagonal upper-right studio light beam
    float beamBoost = smoothstep(-0.8, 2.2, pos.x * 0.72 + pos.y * 0.58);
    vAlpha = twinkle * (0.18 + beamBoost * 0.24) * uFade;
  }
`;

const DUST_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTheme;
  varying float vAlpha;

  void main() {
    float d = distance(gl_PointCoord, vec2(0.5));
    if (d > 0.5) discard;
    float soft = pow(1.0 - smoothstep(0.0, 0.5, d), 2.2);
    vec3 darkDust = vec3(0.9, 0.72, 0.46);
    vec3 lightDust = vec3(0.58, 0.44, 0.24);
    vec3 tint = mix(darkDust, lightDust, uTheme);
    float themeOpacity = mix(1.0, 0.36, uTheme);
    gl_FragColor = vec4(tint, soft * vAlpha * themeOpacity);
  }
`;

export default function StudioDustMotes() {
  const tier = useMemo(() => detectDeviceTier(), []);
  const matRef = useRef(null);
  const count = tier.lowEnd || tier.isMobile ? 16 : 34;

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);

    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * 6.8;
      positions[i * 3 + 1] = -1.6 + rand() * 3.4;
      positions[i * 3 + 2] = -1.4 + rand() * 2.2;

      scales[i] = 3.2 + rand() * 5.4;
      phases[i] = rand() * Math.PI * 2;
      speeds[i] = 0.45 + rand() * 0.75;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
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
      uFade: { value: 1 },
      uTheme: { value: scrollStore.themeMix || 0 },
    }),
    []
  );

  useFrame((state) => {
    if (!matRef.current) return;
    const u = matRef.current.uniforms;
    u.uTime.value = state.clock.elapsedTime;
    u.uMouse.value.set(scrollStore.mouseX, scrollStore.mouseY);
    u.uFade.value = 1 - THREE.MathUtils.smoothstep(scrollStore.heroProgress, 0.15, 0.85);
    u.uTheme.value = scrollStore.themeMix;
  });

  return (
    <points geometry={geometry} renderOrder={12}>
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
