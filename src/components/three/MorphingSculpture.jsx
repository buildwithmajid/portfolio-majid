import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getProjectMood } from '../../lib/cameraPath';
import { clampReelIndex, scrollStore } from '../../lib/scrollStore';

const SCULPTURE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uVelocity;

  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  varying float vDisplacement;

  // Compact smooth 3D trigonometric organic liquid noise
  float organicNoise(vec3 p, float t) {
    float n = sin(p.x * 2.4 + t * 0.85) * cos(p.y * 2.3 - t * 0.7) * sin(p.z * 2.5 + t * 0.6);
    n += 0.42 * sin(p.y * 4.3 + p.x * 3.1 - t * 1.05);
    n += 0.18 * cos(p.z * 5.8 - p.y * 4.5 + t * 1.25);
    return n;
  }

  void main() {
    vec3 p = normalize(position);
    float energy = 0.105 + min(abs(uVelocity) * 0.04, 0.07);
    float d = organicNoise(p, uTime) * energy;

    // Finite-difference perturbed normal for silky dark liquid obsidian-mercury highlights
    float eps = 0.04;
    vec3 tangent = normalize(cross(abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), p));
    vec3 bitangent = normalize(cross(p, tangent));
    vec3 p1 = normalize(p + tangent * eps);
    vec3 p2 = normalize(p + bitangent * eps);
    float d1 = organicNoise(p1, uTime) * energy;
    float d2 = organicNoise(p2, uTime) * energy;

    vec3 pos = position + normal * d;
    vec3 pos1 = p1 * (length(position) + d1);
    vec3 pos2 = p2 * (length(position) + d2);
    vec3 perturbedNormal = normalize(cross(pos1 - pos, pos2 - pos));
    if (dot(perturbedNormal, normal) < 0.0) perturbedNormal = -perturbedNormal;

    vec4 worldPos = modelMatrix * vec4(pos, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * perturbedNormal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    vDisplacement = d;

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SCULPTURE_FRAGMENT = /* glsl */ `
  uniform vec3 uAccent;
  uniform float uTime;
  uniform float uReveal;

  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  varying float vDisplacement;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(vViewDir);
    vec3 R = reflect(-V, N);

    // Sleek dark liquid obsidian-mercury chrome with razor-sharp gallery reflections
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
    float ceilingBand = pow(smoothstep(0.55, 0.98, R.y), 2.4) * 0.92;
    float rimSweep = pow(smoothstep(0.2, 0.95, sin(R.x * 3.4 + uTime * 0.35)), 2.0) * 0.42;
    float horizon = smoothstep(-0.35, 0.25, R.y);

    vec3 obsidianMetal = mix(vec3(0.015, 0.018, 0.026), vec3(0.11, 0.13, 0.17), horizon);
    obsidianMetal += vec3(0.92, 0.9, 0.88) * ceilingBand;
    obsidianMetal += uAccent * (rimSweep * 0.65 + fresnel * 1.15);

    // Delicate dark iridescent oil-slick sheen along silhouette edge
    vec3 pearl = 0.5 + 0.5 * cos(6.28318 * (fresnel * 0.65 + vDisplacement * 1.8 + vec3(0.0, 0.16, 0.34)));
    vec3 col = mix(obsidianMetal, mix(pearl * 0.55, uAccent, 0.72) * 1.1, fresnel * 0.48);

    if (uReveal < 0.01) discard;
    gl_FragColor = vec4(col, uReveal);
  }
`;

export default function MorphingSculpture({ projects }) {
  const meshRef = useRef(null);
  const matRef = useRef(null);
  const accentRef = useRef(new THREE.Color('#D8A85B'));
  const targetAccentRef = useRef(new THREE.Color('#D8A85B'));

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uVelocity: { value: 0 },
      uAccent: { value: new THREE.Color('#D8A85B') },
      uReveal: { value: 0 },
    }),
    []
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    if (!meshRef.current || !matRef.current) return;

    const inSanctuary = scrollStore.activeChapter === 5 || scrollStore.closingProgress > 0.05;
    const reveal = inSanctuary
      ? 0
      : scrollStore.worksPinnedActive
        ? 1
        : THREE.MathUtils.smoothstep(scrollStore.heroProgress, 0.42, 0.88);

    meshRef.current.visible = reveal > 0.02;
    if (reveal <= 0.02) return;

    const total = projects?.length || 1;
    const idx = clampReelIndex(scrollStore.worksProgress * Math.max(0, total - 1), total);
    const mood = getProjectMood(projects?.[idx]?.id);

    targetAccentRef.current.set(mood.accent);
    accentRef.current.lerp(targetAccentRef.current, Math.min(1, dt * 4.2));

    // Positioned asymmetrically in the upper-right bay so it frames the architecture without
    // intruding behind the centered project showcase card
    meshRef.current.position.x = 3.05 + Math.sin(t * 0.34) * 0.32 - scrollStore.mouseX * 0.22;
    meshRef.current.position.y = 1.92 + Math.cos(t * 0.5) * 0.11;
    meshRef.current.position.z = -10.8;
    meshRef.current.rotation.y = t * 0.24;
    meshRef.current.rotation.x = Math.sin(t * 0.28) * 0.22;

    const u = matRef.current.uniforms;
    u.uTime.value = t;
    u.uVelocity.value = scrollStore.velocity;
    u.uAccent.value.copy(accentRef.current);
    u.uReveal.value = reveal;
  });

  return (
    <mesh ref={meshRef} position={[3.05, 1.92, -10.8]} visible={false}>
      <icosahedronGeometry args={[0.44, 48]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={SCULPTURE_VERTEX}
        fragmentShader={SCULPTURE_FRAGMENT}
        uniforms={uniforms}
        transparent
      />
    </mesh>
  );
}
