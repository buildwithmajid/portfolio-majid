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
    // Smooth volumetric Z relief driven by Gaussian-smoothed depth dome
    float breath = sin(uTime * 0.9) * 0.012 * depth;
    pos.z += depth * uDepthScale + breath;

    // Gentle perspective turn responding to pointer
    pos.x += uMouse.x * depth * 0.065;
    pos.y += uMouse.y * depth * 0.042;

    // Slight forward presence as scroll dollies in
    pos.z += uScroll * depth * 0.22;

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
    // Inner soft Gaussian ring
    acc += texture2D(uTexture, uv + vec2(r1, 0.0)) * 0.11;
    acc += texture2D(uTexture, uv + vec2(-r1, 0.0)) * 0.11;
    acc += texture2D(uTexture, uv + vec2(0.0, r1 * 1.4)) * 0.11;
    acc += texture2D(uTexture, uv + vec2(0.0, -r1 * 1.4)) * 0.11;
    // Outer soft optical bokeh ring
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
    if (tex.a < 0.015) discard;

    // Estimate local relief normal from depth gradient for living studio tungsten rim light sweep
    float dR = texture2D(uDepthMap, clamp(sampleUv + vec2(0.008, 0.0), 0.0, 1.0)).r;
    float dU = texture2D(uDepthMap, clamp(sampleUv + vec2(0.0, 0.012), 0.0, 1.0)).r;
    vec2 grad = vec2(depth - dR, depth - dU);
    float lightWaveX = sin(uTime * 0.58) * 0.28;
    float lightWaveY = cos(uTime * 0.42) * 0.14;
    vec2 lightDir = normalize(vec2(0.72 + lightWaveX + uMouse.x * 0.55, 0.32 + lightWaveY + uMouse.y * 0.45));
    float rim = clamp(dot(grad * 10.5, lightDir), 0.0, 1.0);
    float edgeMask = smoothstep(0.06, 0.65, depth) * (1.0 - smoothstep(0.68, 0.98, depth));
    vec3 tungsten = vec3(0.851, 0.643, 0.392);
    float rimPulse = 0.16 + 0.05 * sin(uTime * 0.85);

    vec3 color = tex.rgb + tungsten * rim * edgeMask * rimPulse;

    // Subtle grounding vignette near bottom hem to blend cleanly into cinema darkroom
    float bottomFade = smoothstep(0.0, 0.16, vUv.y);
    color *= mix(0.62, 1.0, bottomFade);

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
  uniform float uTime;

  varying vec2 vUv;

  void main() {
    float r = 0.0025 + uBlur * 0.014;
    vec4 c = texture2D(uTexture, vUv) * 0.32;
    c += texture2D(uTexture, clamp(vUv + vec2(r, 0.0), 0.001, 0.999)) * 0.17;
    c += texture2D(uTexture, clamp(vUv - vec2(r, 0.0), 0.001, 0.999)) * 0.17;
    c += texture2D(uTexture, clamp(vUv + vec2(0.0, r * 1.4), 0.001, 0.999)) * 0.17;
    c += texture2D(uTexture, clamp(vUv - vec2(0.0, r * 1.4), 0.001, 0.999)) * 0.17;

    // Atmospheric corridor light shift following cursor
    vec2 center = vec2(0.5 + uMouse.x * 0.08, 0.45 + uMouse.y * 0.06);
    float radial = 1.0 - smoothstep(0.18, 0.85, distance(vUv, center));
    vec3 coolMist = vec3(0.16, 0.19, 0.23);
    vec3 warmEdge = vec3(0.851, 0.643, 0.392);
    float pulse = 0.5 + 0.5 * sin(uTime * 0.55);

    vec3 color = c.rgb * (0.82 + radial * 0.24) + coolMist * radial * 0.06 + warmEdge * radial * 0.025 * pulse;

    // Cinema darkroom edge vignette
    float vig = 1.0 - smoothstep(0.32, 0.92, distance(vUv, vec2(0.5, 0.48)));
    color *= mix(0.32, 1.0, vig);

    // Darken gently during scroll-out into Act II theater
    color *= mix(1.0, 0.25, uBlur);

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

export default function DepthPortraitMesh() {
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

  const titleTextures = useMemo(() => {
    const top = createTypographyPlaneTexture('MUHAMMAD', 0.19);
    const bottom = createTypographyPlaneTexture('ABDUL MAJID', 0.26);
    return { top, bottom };
  }, []);

  // Re-draw serif canvas textures once Bodoni Moda font finishes loading
  useEffect(() => {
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
        redraw(titleTextures.top, 'MUHAMMAD', 0.19);
        redraw(titleTextures.bottom, 'ABDUL MAJID', 0.26);
      });
    }
    return () => {
      active = false;
    };
  }, [titleTextures]);

  useEffect(() => {
    return () => {
      textures.bgTex.dispose();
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
      uDepthScale: { value: tier.lowEnd ? 0.16 : 0.28 },
      uBlur: { value: 0 },
      uOpacity: { value: 1 },
      uParallax: { value: tier.isTouch ? 0.008 : 0.017 },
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
  const bgScale = useMemo(
    () => getCoverScale(camera, viewportAspect, -1.8, 16 / 9, 1.16),
    [camera, viewportAspect]
  );
  const subjectScale = useMemo(
    () => getCoverScale(camera, viewportAspect, 0.0, 16 / 9, tier.isMobile ? 1.06 : 1.03),
    [camera, viewportAspect, tier.isMobile]
  );

  const titleWidth = useMemo(() => {
    const dist = Math.abs(camera.position.z - -0.85);
    const visH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * dist;
    const visW = visH * viewportAspect;
    return Math.min(visW * 0.94, 7.6);
  }, [camera, viewportAspect]);

  const smoothHeroRef = useRef(0);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    smoothHeroRef.current = dampValue(smoothHeroRef.current, scrollStore.heroProgress, 7.5, dt);
    const p = smoothHeroRef.current;

    const visible = p < 0.94 && !scrollStore.worksPinnedActive;
    if (groupRef.current) {
      groupRef.current.visible = visible;
    }
    if (!visible) return;

    const mx = scrollStore.mouseX;
    const my = scrollStore.mouseY;
    const elapsed = state.clock.elapsedTime;

    // Opacity & optical rack-focus dissolve cleanly before Act II enters
    const dissolve = THREE.MathUtils.smoothstep(p, 0.42, 0.9);
    const opacity = 1 - dissolve;
    const blur = THREE.MathUtils.smoothstep(p, 0.28, 0.88);

    // Layer 0: Architectural Concrete Corridor (breathing studio drift + counter-parallax)
    const driftX = Math.sin(elapsed * 0.36) * 0.06;
    const driftY = Math.cos(elapsed * 0.28) * 0.03;
    if (bgRef.current) {
      bgRef.current.position.x = -mx * 0.26 - driftX;
      bgRef.current.position.y = -my * 0.14 - driftY - p * 0.12;
      bgRef.current.position.z = -1.8 - p * 0.65;
      const s = 1 + p * 0.06 + Math.sin(elapsed * 0.4) * 0.008;
      bgRef.current.scale.set(bgScale[0] * s, bgScale[1] * s, 1);
    }
    if (bgMatRef.current) {
      bgMatRef.current.uniforms.uBlur.value = blur;
      bgMatRef.current.uniforms.uOpacity.value = opacity;
      bgMatRef.current.uniforms.uMouse.value.set(mx, my);
      bgMatRef.current.uniforms.uTime.value = elapsed;
    }

    // Middle Layer: Sandwiched Sculptural Typography behind Majid's shoulders!
    const textFade = 1 - THREE.MathUtils.smoothstep(p, 0.18, 0.72);
    if (titleTopRef.current) {
      titleTopRef.current.position.x = -mx * 0.12 - p * 1.45;
      titleTopRef.current.position.y = 0.76 - my * 0.05 + p * 0.18;
      titleTopRef.current.position.z = -0.85 - p * 0.25;
    }
    if (titleBottomRef.current) {
      titleBottomRef.current.position.x = -mx * 0.14 + p * 1.55;
      titleBottomRef.current.position.y = -0.02 - my * 0.06 - p * 0.14;
      titleBottomRef.current.position.z = -0.82 - p * 0.2;
    }
    if (titleTopMatRef.current) titleTopMatRef.current.opacity = textFade;
    if (titleBottomMatRef.current) titleBottomMatRef.current.opacity = textFade;

    // Layer 1: True 3D Depth-Displaced Foreground Cutout of Majid (gentle breathing presence + dolly-in)
    if (subjectRef.current) {
      subjectRef.current.position.x = mx * 0.11 + driftX * 0.45;
      subjectRef.current.position.y =
        my * 0.055 + Math.sin(elapsed * 0.72) * 0.014 - p * 0.08 - (tier.isMobile ? 0.08 : 0.02);
      subjectRef.current.position.z = p * 0.58;
      subjectRef.current.rotation.y = mx * 0.048 + Math.sin(elapsed * 0.45) * 0.012;
      subjectRef.current.rotation.x = -my * 0.03 + Math.cos(elapsed * 0.35) * 0.006;
      const fgScale = 1 + p * 0.09;
      subjectRef.current.scale.set(subjectScale[0] * fgScale, subjectScale[1] * fgScale, 1);
    }
    if (subjectMatRef.current) {
      subjectMatRef.current.uniforms.uMouse.value.set(mx, my);
      subjectMatRef.current.uniforms.uTime.value = elapsed;
      subjectMatRef.current.uniforms.uScroll.value = p;
      subjectMatRef.current.uniforms.uBlur.value = blur;
      subjectMatRef.current.uniforms.uOpacity.value = opacity;
    }
  });

  const meshSegments = tier.lowEnd || tier.isMobile ? 28 : 64;

  return (
    <group ref={groupRef}>
      {/* Layer 0: Inpainted Dark Architectural Studio Corridor */}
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

      {/* Layer 0.5: Monumental Display Typography Sandwiched Behind Majid */}
      {!tier.isMobile && titleTextures.top && (
        <mesh ref={titleTopRef} position={[0, 0.76, -0.85]} renderOrder={4}>
          <planeGeometry args={[titleWidth, titleWidth * 0.25]} />
          <meshBasicMaterial
            ref={titleTopMatRef}
            map={titleTextures.top}
            transparent
            depthWrite={false}
          />
        </mesh>
      )}
      {!tier.isMobile && titleTextures.bottom && (
        <mesh ref={titleBottomRef} position={[0, -0.02, -0.82]} renderOrder={5}>
          <planeGeometry args={[titleWidth * 1.08, titleWidth * 1.08 * 0.25]} />
          <meshBasicMaterial
            ref={titleBottomMatRef}
            map={titleTextures.bottom}
            transparent
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Layer 1: True 3D Depth-Map Foreground Portrait Cutout */}
      <mesh ref={subjectRef} position={[0, -0.02, 0]} renderOrder={10}>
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
