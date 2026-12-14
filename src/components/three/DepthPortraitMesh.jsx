import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { dampValue, scrollStore } from '../../lib/scrollStore';
import { detectDeviceTier } from '../../lib/deviceTier';

const SUBJECT_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SUBJECT_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTexture;
  uniform vec2 uMouse;
  uniform float uTime;
  uniform float uBlur;
  uniform float uOpacity;

  varying vec2 vUv;

  vec4 sampleBlurred(vec2 uv, float radius) {
    if (radius < 0.0004) {
      return texture2D(uTexture, uv);
    }
    float r1 = radius * 0.45;
    float r2 = radius;
    vec4 acc = texture2D(uTexture, uv) * 0.22;
    acc += texture2D(uTexture, clamp(uv + vec2(r1, 0.0), 0.001, 0.999)) * 0.11;
    acc += texture2D(uTexture, clamp(uv + vec2(-r1, 0.0), 0.001, 0.999)) * 0.11;
    acc += texture2D(uTexture, clamp(uv + vec2(0.0, r1 * 1.4), 0.001, 0.999)) * 0.11;
    acc += texture2D(uTexture, clamp(uv + vec2(0.0, -r1 * 1.4), 0.001, 0.999)) * 0.11;
    acc += texture2D(uTexture, clamp(uv + vec2(r2 * 0.72, r2), 0.001, 0.999)) * 0.085;
    acc += texture2D(uTexture, clamp(uv + vec2(-r2 * 0.72, r2), 0.001, 0.999)) * 0.085;
    acc += texture2D(uTexture, clamp(uv + vec2(r2 * 0.72, -r2), 0.001, 0.999)) * 0.085;
    acc += texture2D(uTexture, clamp(uv + vec2(-r2 * 0.72, -r2), 0.001, 0.999)) * 0.085;
    return acc;
  }

  void main() {
    // 100% rigid UV sampling: zero facial warping or glasses distortion
    vec4 tex = sampleBlurred(vUv, uBlur * 0.0058);
    if (tex.a < 0.02) discard;

    // Subtle photographic tungsten rim light derived purely from silhouette alpha contour
    float aR1 = texture2D(uTexture, clamp(vUv + vec2(0.0022, 0.0), 0.0, 1.0)).a;
    float aL1 = texture2D(uTexture, clamp(vUv - vec2(0.0022, 0.0), 0.0, 1.0)).a;
    float aU1 = texture2D(uTexture, clamp(vUv + vec2(0.0, 0.004), 0.0, 1.0)).a;
    float aD1 = texture2D(uTexture, clamp(vUv - vec2(0.0, 0.004), 0.0, 1.0)).a;

    float aR2 = texture2D(uTexture, clamp(vUv + vec2(0.0055, 0.0), 0.0, 1.0)).a;
    float aL2 = texture2D(uTexture, clamp(vUv - vec2(0.0055, 0.0), 0.0, 1.0)).a;
    float aU2 = texture2D(uTexture, clamp(vUv + vec2(0.0, 0.009), 0.0, 1.0)).a;
    float aD2 = texture2D(uTexture, clamp(vUv - vec2(0.0, 0.009), 0.0, 1.0)).a;

    vec2 edgeNormal = vec2(
      (aL1 - aR1) * 0.6 + (aL2 - aR2) * 0.4,
      (aD1 - aU1) * 0.6 + (aD2 - aU2) * 0.4
    );
    float lightWave = sin(uTime * 0.45) * 0.16;
    vec2 lightDir = normalize(vec2(0.45 + lightWave + uMouse.x * 0.95, 0.32 + uMouse.y * 0.55));
    float rim = pow(clamp(dot(edgeNormal, lightDir), 0.0, 1.0), 1.45);
    float edgeMask = smoothstep(0.25, 0.92, tex.a);
    float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));

    vec3 tungsten = vec3(0.88, 0.67, 0.42);
    float keyGrad = clamp(dot(vUv - vec2(0.5, 0.55), lightDir) * 0.10 + 1.0, 0.96, 1.04);
    vec3 color = tex.rgb * keyGrad + tungsten * rim * edgeMask * mix(0.07, 0.16, smoothstep(0.05, 0.35, luma));

    // Clean bottom hem gradient into dark editorial HUD
    float bottomFade = smoothstep(0.0, 0.15, vUv.y);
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

    vec2 center = vec2(0.5 + uMouse.x * 0.14, 0.46 + uMouse.y * 0.08);
    float radial = 1.0 - smoothstep(0.16, 0.84, distance(vUv, center));
    vec3 color = c.rgb * (0.82 + radial * 0.24);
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

// Height-anchored fit keeps the portrait cutout properly framed below the navbar
// across ultrawide laptops (2.1:1), 16:9 desktops, and portrait mobile viewports.
function getHeightFitScale(camera, planeZ, imageAspect, heightFactor = 0.98) {
  const dist = Math.abs(camera.position.z - planeZ);
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const visH = 2 * Math.tan(vFov / 2) * dist;
  const h = visH * heightFactor;
  const w = h * imageAspect;
  return [w, h];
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

    return { bgTex, subjectTex };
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
      titleTexture?.dispose();
    };
  }, [textures, titleTexture]);

  const subjectUniforms = useMemo(
    () => ({
      uTexture: { value: textures.subjectTex },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uTime: { value: 0 },
      uBlur: { value: 0 },
      uOpacity: { value: 1 },
    }),
    [textures]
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
  const isWideViewport = viewportAspect >= 1.15;
  const baseSubjectY = isWideViewport ? -0.17 : -0.09;

  const bgScale = useMemo(
    () => getCoverScale(camera, viewportAspect, -1.8, 16 / 9, 1.16),
    [camera, viewportAspect]
  );
  const subjectScale = useMemo(
    () => getHeightFitScale(camera, 0.0, 16 / 9, isWideViewport ? 0.98 : 1.0),
    [camera, isWideViewport]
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

    // Layer 1 (Deepest): Studio backdrop moves opposite cursor
    if (bgRef.current) {
      const bgZoom = 1 + p * 0.06;
      bgRef.current.position.x = -mx * 0.18;
      bgRef.current.position.y = -my * 0.08 + p * 0.12;
      bgRef.current.position.z = -1.8;
      bgRef.current.scale.set(bgScale[0] * bgZoom, bgScale[1] * bgZoom, 1);
    }

    if (bgMatRef.current) {
      bgMatRef.current.uniforms.uBlur.value = blur;
      bgMatRef.current.uniforms.uOpacity.value = opacity;
      bgMatRef.current.uniforms.uMouse.value.set(mx, my);
    }

    // Layer 2 (Mid-depth): Editorial serif watermark behind shoulders
    if (titleRef.current) {
      titleRef.current.position.x = -mx * 0.10;
      titleRef.current.position.y = 0.14 - my * 0.04 + p * 0.22;
      titleRef.current.position.z = -0.85;
      const tScale = 1 + p * 0.05;
      titleRef.current.scale.set(tScale, tScale, 1);
    }
    if (titleMatRef.current) {
      titleMatRef.current.opacity = textFade;
    }

    // Layer 3 (Foreground): 100% rigid, zero-warp studio portrait cutout
    if (subjectRef.current) {
      const sZoom = 1 + p * 0.045;
      subjectRef.current.position.x = mx * 0.055 + Math.sin(elapsed * 0.35) * 0.012;
      subjectRef.current.position.y =
        baseSubjectY + my * 0.018 + Math.sin(elapsed * 0.65) * 0.008 + p * 0.14;
      subjectRef.current.position.z = 0;
      subjectRef.current.rotation.set(0, 0, 0);
      subjectRef.current.scale.set(subjectScale[0] * sZoom, subjectScale[1] * sZoom, 1);
    }

    if (subjectMatRef.current) {
      const u = subjectMatRef.current.uniforms;
      u.uMouse.value.set(mx, my);
      u.uTime.value = elapsed;
      u.uBlur.value = blur;
      u.uOpacity.value = opacity;
    }
  });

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
        <mesh ref={titleRef} position={[0, 0.14, -0.85]} renderOrder={4}>
          <planeGeometry args={[5.8, 1.45]} />
          <meshBasicMaterial
            ref={titleMatRef}
            map={titleTexture}
            transparent
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Rigid Zero-Warp 4K Studio Portrait Cutout with Dynamic Rim Light */}
      <mesh ref={subjectRef} position={[0, baseSubjectY, 0]} renderOrder={10}>
        <planeGeometry args={[1, 1, 1, 1]} />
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
