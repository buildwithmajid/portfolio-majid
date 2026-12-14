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
    float breath = sin(uTime * 0.9) * 0.012 * depth;
    pos.z += depth * uDepthScale + breath;
    pos.x += uMouse.x * depth * 0.065;
    pos.y += uMouse.y * depth * 0.042;
    pos.z += uScroll * depth * 0.18;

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

    vec4 tex = sampleBlurred(sampleUv, uBlur * 0.0062);
    if (tex.a < 0.02) discard;

    // Living tungsten + midnight sapphire studio rim lights
    float dR = texture2D(uDepthMap, clamp(sampleUv + vec2(0.008, 0.0), 0.0, 1.0)).r;
    float dU = texture2D(uDepthMap, clamp(sampleUv + vec2(0.0, 0.012), 0.0, 1.0)).r;
    vec2 grad = vec2(depth - dR, depth - dU);
    float lightWaveX = sin(uTime * 0.58) * 0.28;
    float lightWaveY = cos(uTime * 0.42) * 0.14;
    vec2 warmDir = normalize(vec2(0.72 + lightWaveX + uMouse.x * 0.55, 0.32 + lightWaveY + uMouse.y * 0.45));
    vec2 coolDir = normalize(vec2(-0.85, 0.25));
    float warmRim = clamp(dot(grad * 10.5, warmDir), 0.0, 1.0);
    float coolRim = clamp(dot(grad * 8.5, coolDir), 0.0, 1.0);
    float edgeMask = smoothstep(0.06, 0.65, depth) * (1.0 - smoothstep(0.68, 0.98, depth));

    vec3 tungsten = vec3(0.851, 0.643, 0.392);
    vec3 sapphire = vec3(0.28, 0.48, 0.82);
    float rimPulse = 0.18 + 0.05 * sin(uTime * 0.85);

    vec3 color = tex.rgb + tungsten * warmRim * edgeMask * rimPulse + sapphire * coolRim * edgeMask * 0.12;

    // Gentle bottom hem feathering into mirrored floor
    float bottomFade = smoothstep(0.0, 0.14, vUv.y);
    color *= mix(0.58, 1.0, bottomFade);

    gl_FragColor = vec4(color, tex.a * uOpacity * smoothstep(0.0, 0.03, vUv.y));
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
  uniform float uTime;

  varying vec2 vUv;

  void main() {
    float r = 0.0025 + uBlur * 0.012;
    vec4 c = texture2D(uTexture, vUv) * 0.36;
    c += texture2D(uTexture, clamp(vUv + vec2(r, 0.0), 0.001, 0.999)) * 0.16;
    c += texture2D(uTexture, clamp(vUv - vec2(r, 0.0), 0.001, 0.999)) * 0.16;
    c += texture2D(uTexture, clamp(vUv + vec2(0.0, r * 1.4), 0.001, 0.999)) * 0.16;
    c += texture2D(uTexture, clamp(vUv - vec2(0.0, r * 1.4), 0.001, 0.999)) * 0.16;

    vec2 center = vec2(0.5 + uMouse.x * 0.08, 0.45 + uMouse.y * 0.06);
    float radial = 1.0 - smoothstep(0.18, 0.85, distance(vUv, center));
    vec3 color = c.rgb * (0.85 + radial * 0.22);
    float vig = 1.0 - smoothstep(0.32, 0.92, distance(vUv, vec2(0.5, 0.48)));
    color *= mix(0.32, 1.0, vig) * mix(1.0, 0.25, uBlur);

    gl_FragColor = vec4(color, uOpacity);
  }
`;

function createTypographyPlaneTexture(lineText, opacity = 0.24) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = `rgba(242, 240, 235, ${opacity})`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '500 236px "Bodoni Moda", Georgia, serif';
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

export default function DepthPortraitMesh({ isGalleryWorld = true }) {
  const { camera, size, gl } = useThree();
  const tier = useMemo(() => detectDeviceTier(), []);
  const groupRef = useRef(null);
  const bgRef = useRef(null);
  const bgMatRef = useRef(null);
  const subjectRef = useRef(null);
  const subjectMatRef = useRef(null);
  const titleTopRef = useRef(null);
  const titleBottomRef = useRef(null);
  const titleTopMatRef = useRef(null);
  const titleBottomMatRef = useRef(null);

  const textures = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy?.() || 4);

    const bgUrl = tier.isMobile || tier.lowEnd ? '/images/hero-bg-mobile.webp' : '/images/hero-bg-2k.webp';
    const subjectUrl = tier.isMobile || tier.lowEnd ? '/images/hero-subject-mobile.webp' : '/images/hero-subject-2k.webp';

    const bgTex = isGalleryWorld ? null : loader.load(bgUrl);
    if (bgTex) {
      bgTex.colorSpace = THREE.SRGBColorSpace;
      bgTex.anisotropy = maxAniso;
    }

    const subjectTex = loader.load(subjectUrl);
    subjectTex.colorSpace = THREE.SRGBColorSpace;
    subjectTex.anisotropy = maxAniso;

    const depthTex = loader.load('/images/hero-depth.webp');
    depthTex.colorSpace = THREE.NoColorSpace;

    return { bgTex, subjectTex, depthTex };
  }, [gl, tier.isMobile, tier.lowEnd, isGalleryWorld]);

  const titleTextures = useMemo(() => {
    if (!isGalleryWorld) return { top: null, bottom: null };
    return {
      top: createTypographyPlaneTexture('MUHAMMAD', 0.2),
      bottom: createTypographyPlaneTexture('ABDUL MAJID', 0.28),
    };
  }, [isGalleryWorld]);

  useEffect(() => {
    if (!isGalleryWorld) return undefined;
    let active = true;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!active) return;
        const redraw = (tex, text, opacity) => {
          if (!tex?.image) return;
          const canvas = tex.image;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = `rgba(242, 240, 235, ${opacity})`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = '500 236px "Bodoni Moda", Georgia, serif';
          ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 12);
          tex.needsUpdate = true;
        };
        redraw(titleTextures.top, 'MUHAMMAD', 0.2);
        redraw(titleTextures.bottom, 'ABDUL MAJID', 0.28);
      });
    }
    return () => {
      active = false;
    };
  }, [titleTextures, isGalleryWorld]);

  useEffect(() => {
    return () => {
      textures.bgTex?.dispose();
      textures.subjectTex.dispose();
      textures.depthTex.dispose();
      titleTextures.top?.dispose();
      titleTextures.bottom?.dispose();
    };
  }, [textures, titleTextures]);

  const subjectUniforms = useMemo(
    () => ({
      uTexture: { value: textures.subjectTex },
      uDepthMap: { value: textures.depthTex },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uDepthScale: { value: tier.lowEnd ? 0.16 : 0.26 },
      uBlur: { value: 0 },
      uOpacity: { value: 1 },
      uParallax: { value: tier.isTouch ? 0.008 : 0.016 },
    }),
    [textures, tier.lowEnd, tier.isTouch]
  );

  const bgUniforms = useMemo(
    () => ({
      uTexture: { value: textures.bgTex },
      uBlur: { value: 0 },
      uOpacity: { value: 1 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uTime: { value: 0 },
    }),
    [textures]
  );

  const viewportAspect = size.width / Math.max(size.height, 1);
  const mobileBgScale = useMemo(
    () => getCoverScale(camera, viewportAspect, -1.8, 16 / 9, 1.14),
    [camera, viewportAspect]
  );
  const mobileSubjectScale = useMemo(
    () => getCoverScale(camera, viewportAspect, 0.0, 16 / 9, 1.06),
    [camera, viewportAspect]
  );

  const smoothHeroRef = useRef(0);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    smoothHeroRef.current = dampValue(smoothHeroRef.current, scrollStore.heroProgress, 7.2, dt);
    const p = smoothHeroRef.current;

    const visible = p < 0.48 && !scrollStore.worksPinnedActive && scrollStore.activeChapter === 1;
    if (groupRef.current) {
      groupRef.current.visible = visible;
    }
    if (!visible) return;

    const mx = scrollStore.mouseX;
    const my = scrollStore.mouseY;
    const elapsed = state.clock.elapsedTime;

    // Dissolve portrait into luminous mist WELL BEFORE camera flies past z = +4.5 through glass gates
    const dissolve = THREE.MathUtils.smoothstep(p, 0.12, 0.44);
    const opacity = 1 - dissolve;
    const blur = THREE.MathUtils.smoothstep(p, 0.06, 0.40);

    if (isGalleryWorld) {
      // World-space Atrium positioning (grounded nicely over y = -1.75 mirrored floor at z = +2.85)
      const textFade = 1 - THREE.MathUtils.smoothstep(p, 0.08, 0.36);
      if (titleTopRef.current) {
        titleTopRef.current.position.x = -mx * 0.14 - p * 3.0;
        titleTopRef.current.position.y = 0.82 - my * 0.05 + p * 0.3;
        titleTopRef.current.position.z = 1.65;
      }
      if (titleBottomRef.current) {
        titleBottomRef.current.position.x = -mx * 0.16 + p * 3.2;
        titleBottomRef.current.position.y = -0.02 - my * 0.06 - p * 0.2;
        titleBottomRef.current.position.z = 1.7;
      }
      if (titleTopMatRef.current) titleTopMatRef.current.opacity = textFade;
      if (titleBottomMatRef.current) titleBottomMatRef.current.opacity = textFade;

      if (subjectRef.current) {
        subjectRef.current.position.x = mx * 0.1 + Math.sin(elapsed * 0.36) * 0.03;
        subjectRef.current.position.y = -0.02 + Math.sin(elapsed * 0.72) * 0.016 + p * 0.24;
        subjectRef.current.position.z = 2.85 - p * 0.5;
        subjectRef.current.rotation.y = mx * 0.05 + Math.sin(elapsed * 0.45) * 0.012;
        subjectRef.current.rotation.x = -my * 0.025;
        // 16:9 RGBA cutout scaled cleanly to touch mirrored floor at y = -1.75 (height = 3.5 -> half = 1.75!)
        const driftScale = 1 + p * 0.06;
        subjectRef.current.scale.set(6.22 * driftScale, 3.5 * driftScale, 1);
      }
    } else {
      // Lightweight mobile 2.5D portrait mode
      if (bgRef.current) {
        bgRef.current.position.x = -mx * 0.15;
        bgRef.current.position.y = -my * 0.1;
        bgRef.current.position.z = -1.8;
        bgRef.current.scale.set(mobileBgScale[0], mobileBgScale[1], 1);
      }
      if (bgMatRef.current) {
        bgMatRef.current.uniforms.uBlur.value = blur;
        bgMatRef.current.uniforms.uOpacity.value = opacity;
        bgMatRef.current.uniforms.uMouse.value.set(mx, my);
        bgMatRef.current.uniforms.uTime.value = elapsed;
      }
      if (subjectRef.current) {
        subjectRef.current.position.set(mx * 0.08, -0.08, 0);
        subjectRef.current.scale.set(mobileSubjectScale[0], mobileSubjectScale[1], 1);
      }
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

  const meshSegments = tier.lowEnd || tier.isMobile ? 24 : 64;

  return (
    <group ref={groupRef}>
      {/* Mobile-only static backdrop plane (Desktop reveals full 3D Architectural Gallery behind Majid!) */}
      {!isGalleryWorld && textures.bgTex && (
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
      )}

      {/* World-Space Sandwiched Display Typography floating in Atrium behind Majid */}
      {isGalleryWorld && titleTextures.top && (
        <mesh ref={titleTopRef} position={[0, 0.82, 1.65]} renderOrder={4}>
          <planeGeometry args={[7.4, 1.85]} />
          <meshBasicMaterial
            ref={titleTopMatRef}
            map={titleTextures.top}
            transparent
            depthWrite={false}
          />
        </mesh>
      )}
      {isGalleryWorld && titleTextures.bottom && (
        <mesh ref={titleBottomRef} position={[0, -0.02, 1.7]} renderOrder={5}>
          <planeGeometry args={[8.0, 2.0]} />
          <meshBasicMaterial
            ref={titleBottomMatRef}
            map={titleTextures.bottom}
            transparent
            depthWrite={false}
          />
        </mesh>
      )}

      {/* True 3D Depth-Map Foreground Cutout of Majid (reflects live onto obsidian floor!) */}
      <mesh ref={subjectRef} position={[0, -0.02, isGalleryWorld ? 2.85 : 0]} renderOrder={10}>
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
