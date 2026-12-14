import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { dampValue, scrollStore } from '../../lib/scrollStore';
import { detectDeviceTier } from '../../lib/deviceTier';

const SUBJECT_VERTEX_SHADER = /* glsl */ `
  uniform sampler2D uDepthMap;
  uniform vec2 uMouse;
  uniform float uTime;
  uniform float uScroll;
  uniform float uDepthScale;

  varying vec2 vUv;
  varying float vDepth;

  void main() {
    vUv = uv;
    float depth = texture2D(uDepthMap, uv).r;
    vDepth = depth;

    vec3 pos = position;
    float breath = sin(uTime * 0.85) * 0.009 * depth;
    pos.z += depth * uDepthScale + breath;
    pos.x += uMouse.x * depth * 0.048;
    pos.y += uMouse.y * depth * 0.032;
    pos.z += uScroll * depth * 0.14;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const SUBJECT_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTexture;
  uniform sampler2D uDepthMap;
  uniform vec2 uMouse;
  uniform float uTime;
  uniform float uBlur;
  uniform float uOpacity;
  uniform float uParallax;

  varying vec2 vUv;
  varying float vDepth;

  vec4 sampleBlurred(vec2 uv, float radius) {
    if (radius < 0.0004) {
      return texture2D(uTexture, uv);
    }
    float r1 = radius * 0.45;
    float r2 = radius;
    vec4 acc = texture2D(uTexture, uv) * 0.22;
    acc += texture2D(uTexture, uv + vec2(r1, 0.0)) * 0.11;
    acc += texture2D(uTexture, uv + vec2(-r1, 0.0)) * 0.11;
    acc += texture2D(uTexture, uv + vec2(0.0, r1 * 1.4)) * 0.11;
    acc += texture2D(uTexture, uv + vec2(0.0, -r1 * 1.4)) * 0.11;
    acc += texture2D(uTexture, uv + vec2(r2 * 0.72, r2)) * 0.085;
    acc += texture2D(uTexture, uv + vec2(-r2 * 0.72, r2)) * 0.085;
    acc += texture2D(uTexture, uv + vec2(r2 * 0.72, -r2)) * 0.085;
    acc += texture2D(uTexture, uv + vec2(-r2 * 0.72, -r2)) * 0.085;
    return acc;
  }

  void main() {
    float depth = texture2D(uDepthMap, vUv).r;
    vec2 parallaxOffset = uMouse * uParallax * (depth - 0.35);
    vec2 sampleUv = clamp(vUv + parallaxOffset, 0.002, 0.998);

    vec4 tex = sampleBlurred(sampleUv, uBlur * 0.0058);
    if (tex.a < 0.02) discard;

    // Subtle warm tungsten edge kiss reacting calmly to pointer movement
    float dR = texture2D(uDepthMap, clamp(sampleUv + vec2(0.008, 0.0), 0.0, 1.0)).r;
    float dU = texture2D(uDepthMap, clamp(sampleUv + vec2(0.0, 0.012), 0.0, 1.0)).r;
    vec2 grad = vec2(depth - dR, depth - dU);
    float lightWaveX = sin(uTime * 0.5) * 0.22;
    vec2 warmDir = normalize(vec2(0.75 + lightWaveX + uMouse.x * 0.45, 0.3 + uMouse.y * 0.35));
    float warmRim = clamp(dot(grad * 9.5, warmDir), 0.0, 1.0);
    float edgeMask = smoothstep(0.08, 0.65, depth) * (1.0 - smoothstep(0.68, 0.98, depth));

    vec3 tungsten = vec3(0.851, 0.643, 0.392);
    vec3 color = tex.rgb + tungsten * warmRim * edgeMask * 0.14;

    // Clean bottom hem gradient into dark editorial HUD
    float bottomFade = smoothstep(0.0, 0.16, vUv.y);
    color *= mix(0.42, 1.0, bottomFade);

    gl_FragColor = vec4(color, tex.a * uOpacity);
  }
`;

const BG_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BG_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTexture;
  uniform float uBlur;
  uniform float uOpacity;
  uniform vec2 uMouse;

  varying vec2 vUv;

  void main() {
    float r = 0.002 + uBlur * 0.011;
    vec4 c = texture2D(uTexture, vUv) * 0.36;
    c += texture2D(uTexture, clamp(vUv + vec2(r, 0.0), 0.001, 0.999)) * 0.16;
    c += texture2D(uTexture, clamp(vUv - vec2(r, 0.0), 0.001, 0.999)) * 0.16;
    c += texture2D(uTexture, clamp(vUv + vec2(0.0, r * 1.4), 0.001, 0.999)) * 0.16;
    c += texture2D(uTexture, clamp(vUv - vec2(0.0, r * 1.4), 0.001, 0.999)) * 0.16;

    vec2 center = vec2(0.5 + uMouse.x * 0.06, 0.45 + uMouse.y * 0.05);
    float radial = 1.0 - smoothstep(0.18, 0.85, distance(vUv, center));
    vec3 color = c.rgb * (0.86 + radial * 0.18);
    float vig = 1.0 - smoothstep(0.32, 0.92, distance(vUv, vec2(0.5, 0.48)));
    color *= mix(0.35, 1.0, vig) * mix(1.0, 0.22, uBlur);

    gl_FragColor = vec4(color, uOpacity);
  }
`;

function createTypographyPlaneTexture(lineText, opacity = 0.16) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = `rgba(242, 240, 235, ${opacity})`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '500 228px "Bodoni Moda", Georgia, serif';
  ctx.fillText(lineText, canvas.width / 2, canvas.height / 2 + 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function getCoverScale(camera, viewportAspect, planeZ, imageAspect, overscan = 1.04) {
  const dist = Math.abs(camera.position.z - planeZ);
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const visH = 2 * Math.tan(vFov / 2) * dist;
  const visW = visH * viewportAspect;

  let w = visW;
  let h = w / imageAspect;
  if (h < visH) {
    h = visH;
    w = h * imageAspect;
  }
  return [w * overscan, h * overscan];
}

export default function DepthPortraitMesh() {
  const { camera, size, gl } = useThree();
  const tier = useMemo(() => detectDeviceTier(), []);
  const isDesktop = !tier.isMobile;
  const groupRef = useRef(null);
  const bgRef = useRef(null);
  const bgMatRef = useRef(null);
  const subjectRef = useRef(null);
  const subjectMatRef = useRef(null);
  const titleRef = useRef(null);
  const titleMatRef = useRef(null);

  const textures = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy?.() || 4);

    const bgUrl = tier.isMobile || tier.lowEnd ? '/images/hero-bg-mobile.webp' : '/images/hero-bg-2k.webp';
    const subjectUrl = tier.isMobile || tier.lowEnd ? '/images/hero-subject-mobile.webp' : '/images/hero-subject-2k.webp';

    const bgTex = loader.load(bgUrl);
    bgTex.colorSpace = THREE.SRGBColorSpace;
    bgTex.anisotropy = maxAniso;

    const subjectTex = loader.load(subjectUrl);
    subjectTex.colorSpace = THREE.SRGBColorSpace;
    subjectTex.anisotropy = maxAniso;

    const depthTex = loader.load('/images/hero-depth.webp');
    depthTex.colorSpace = THREE.NoColorSpace;

    return { bgTex, subjectTex, depthTex };
  }, [gl, tier.isMobile, tier.lowEnd]);

  const titleTexture = useMemo(() => {
    if (!isDesktop || typeof document === 'undefined') return null;
    return createTypographyPlaneTexture('ABDUL MAJID', 0.16);
  }, [isDesktop]);

  useEffect(() => {
    let active = true;
    if (isDesktop && titleTexture && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!active || !titleTexture.image) return;
        const canvas = titleTexture.image;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(242, 240, 235, 0.16)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '500 228px "Bodoni Moda", Georgia, serif';
        ctx.fillText('ABDUL MAJID', canvas.width / 2, canvas.height / 2 + 12);
        titleTexture.needsUpdate = true;
      });
    }
    return () => {
      active = false;
    };
  }, [titleTexture, isDesktop]);

  useEffect(() => {
    return () => {
      textures.bgTex.dispose();
      textures.subjectTex.dispose();
      textures.depthTex.dispose();
      titleTexture?.dispose();
    };
  }, [textures, titleTexture]);

  const subjectUniforms = useMemo(
    () => ({
      uTexture: { value: textures.subjectTex },
      uDepthMap: { value: textures.depthTex },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uDepthScale: { value: tier.lowEnd ? 0.14 : 0.22 },
      uBlur: { value: 0 },
      uOpacity: { value: 1 },
      uParallax: { value: tier.isTouch ? 0.006 : 0.013 },
    }),
    [textures, tier.lowEnd, tier.isTouch]
  );

  const bgUniforms = useMemo(
    () => ({
      uTexture: { value: textures.bgTex },
      uBlur: { value: 0 },
      uOpacity: { value: 1 },
      uMouse: { value: new THREE.Vector2(0, 0) },
    }),
    [textures]
  );

  const viewportAspect = size.width / Math.max(size.height, 1);
  const bgScale = useMemo(
    () => getCoverScale(camera, viewportAspect, -1.8, 16 / 9, 1.12),
    [camera, viewportAspect]
  );
  const subjectScale = useMemo(
    () => getCoverScale(camera, viewportAspect, 0.0, 16 / 9, 1.05),
    [camera, viewportAspect]
  );

  const smoothHeroRef = useRef(0);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    smoothHeroRef.current = dampValue(smoothHeroRef.current, scrollStore.heroProgress, 7.5, dt);
    const p = smoothHeroRef.current;

    const visible = p < 0.99;
    if (groupRef.current) {
      groupRef.current.visible = visible;
    }
    if (!visible) return;

    const mx = scrollStore.mouseX;
    const my = scrollStore.mouseY;
    const elapsed = state.clock.elapsedTime;

    // Gentle optical lens dissolve as Selected Works rises cleanly over Hero
    const blur = THREE.MathUtils.smoothstep(p, 0.1, 0.9);
    const opacity = 1 - THREE.MathUtils.smoothstep(p, 0.35, 0.98);
    const textFade = 1 - THREE.MathUtils.smoothstep(p, 0.08, 0.6);

    if (bgRef.current) {
      const bgZoom = 1 + p * 0.06;
      bgRef.current.position.x = -mx * 0.12;
      bgRef.current.position.y = -my * 0.08 + p * 0.12;
      bgRef.current.position.z = -1.8;
      bgRef.current.scale.set(bgScale[0] * bgZoom, bgScale[1] * bgZoom, 1);
    }

    if (bgMatRef.current) {
      bgMatRef.current.uniforms.uBlur.value = blur;
      bgMatRef.current.uniforms.uOpacity.value = opacity;
      bgMatRef.current.uniforms.uMouse.value.set(mx, my);
    }

    if (titleRef.current) {
      titleRef.current.position.x = -mx * 0.08;
      titleRef.current.position.y = 0.24 - my * 0.04 + p * 0.22;
      titleRef.current.position.z = -0.82;
      const tScale = 1 + p * 0.05;
      titleRef.current.scale.set(tScale, tScale, 1);
    }
    if (titleMatRef.current) {
      titleMatRef.current.opacity = textFade;
    }

    if (subjectRef.current) {
      const sZoom = 1 + p * 0.045;
      subjectRef.current.position.x = mx * 0.065 + Math.sin(elapsed * 0.35) * 0.015;
      subjectRef.current.position.y = -0.04 + Math.sin(elapsed * 0.65) * 0.01 + p * 0.14;
      subjectRef.current.position.z = 0;
      subjectRef.current.rotation.y = mx * 0.032;
      subjectRef.current.rotation.x = -my * 0.018;
      subjectRef.current.scale.set(subjectScale[0] * sZoom, subjectScale[1] * sZoom, 1);
    }

    if (subjectMatRef.current) {
      const u = subjectMatRef.current.uniforms;
      u.uMouse.value.set(mx, my);
      u.uTime.value = elapsed;
      u.uScroll.value = p;
      u.uBlur.value = blur;
      u.uOpacity.value = opacity;
    }
  });

  const meshSegments = tier.lowEnd || tier.isMobile ? 24 : 56;

  return (
    <group ref={groupRef}>
      {/* Clean Moody Studio Dark Backdrop */}
      <mesh ref={bgRef} position={[0, 0, -1.8]} renderOrder={1}>
        <planeGeometry args={[1, 1, 1, 1]} />
        <shaderMaterial
          ref={bgMatRef}
          vertexShader={BG_VERTEX_SHADER}
          fragmentShader={BG_FRAGMENT_SHADER}
          uniforms={bgUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Subtle Editorial Serif Watermark Sandwiched Behind Majid */}
      {isDesktop && titleTexture && (
        <mesh ref={titleRef} position={[0, 0.24, -0.82]} renderOrder={4}>
          <planeGeometry args={[5.8, 1.45]} />
          <meshBasicMaterial
            ref={titleMatRef}
            map={titleTexture}
            transparent
            depthWrite={false}
          />
        </mesh>
      )}

      {/* 2.5D Depth-Mapped 4K Studio Portrait Cutout */}
      <mesh ref={subjectRef} position={[0, -0.04, 0]} renderOrder={10}>
        <planeGeometry args={[1, 1, meshSegments, meshSegments]} />
        <shaderMaterial
          ref={subjectMatRef}
          vertexShader={SUBJECT_VERTEX_SHADER}
          fragmentShader={SUBJECT_FRAGMENT_SHADER}
          uniforms={subjectUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
