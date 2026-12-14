import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { scrollStore } from '../../lib/scrollStore';
import { detectDeviceTier } from '../../lib/deviceTier';

const DUST_VERTEX_SHADER = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aWarmth;

  uniform float uTime;
  uniform vec2 uMouse;
  uniform float uPixelRatio;

  varying float vAlpha;
  varying float vWarmth;

  void main() {
    vec3 pos = position;
    float t = uTime * aSpeed + aPhase;
    pos.y += mod(uTime * (0.04 * aSpeed) + aPhase, 4.4) - 2.2;
    pos.x += sin(t * 0.65) * 0.16 - uMouse.x * 0.14;
    pos.z += cos(t * 0.45) * 0.12;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float depthSize = aScale * (4.6 / max(-mvPosition.z, 1.2));
    gl_PointSize = clamp(depthSize * uPixelRatio, 1.4, 18.0);

    float twinkle = 0.45 + 0.55 * sin(t * 1.3);
    vAlpha = twinkle * 0.36;
    vWarmth = aWarmth;
  }
`;

const DUST_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;
  varying float vWarmth;

  void main() {
    float d = distance(gl_PointCoord, vec2(0.5));
    if (d > 0.5) discard;
    float soft = pow(1.0 - smoothstep(0.0, 0.5, d), 2.1);
    vec3 sapphireSilver = vec3(0.76, 0.85, 0.96);
    vec3 tungsten = vec3(0.92, 0.72, 0.44);
    vec3 col = mix(sapphireSilver, tungsten, vWarmth);
    gl_FragColor = vec4(col, soft * vAlpha);
  }
`;

export default function StudioDustMotes({ isGalleryWorld = true }) {
  const tier = useMemo(() => detectDeviceTier(), []);
  const matRef = useRef(null);
  const count = tier.lowEnd || tier.isMobile ? 22 : 70;

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);
    const warmth = new Float32Array(count);

    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * (isGalleryWorld ? 11.5 : 6.4);
      positions[i * 3 + 1] = -1.2 + rand() * 4.2;
      positions[i * 3 + 2] = isGalleryWorld ? 7.0 - rand() * 27.0 : -1.4 + rand() * 2.0;

      scales[i] = 4.0 + rand() * 7.5;
      phases[i] = rand() * Math.PI * 2;
      speeds[i] = 0.55 + rand() * 0.9;
      warmth[i] = rand() > 0.45 ? 0.85 : 0.15;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aWarmth', new THREE.BufferAttribute(warmth, 1));
    return geo;
  }, [count, isGalleryWorld]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1 },
    }),
    []
  );

  useFrame((state) => {
    if (!matRef.current) return;
    matRef.current.uniforms.uTime.value = state.clock.elapsedTime;
    matRef.current.uniforms.uMouse.value.set(scrollStore.mouseX, scrollStore.mouseY);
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
