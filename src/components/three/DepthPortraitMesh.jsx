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
  uniform float uTheme;

  varying vec2 vUv;

  vec4 sampleBlurred(vec2 uv, float radius) {
    vec4 acc = texture2D(uTexture, uv) * 0.40;
    acc += texture2D(uTexture, clamp(uv + vec2(radius, 0.0), 0.001, 0.999)) * 0.15;
    acc += texture2D(uTexture, clamp(uv + vec2(-radius, 0.0), 0.001, 0.999)) * 0.15;
    acc += texture2D(uTexture, clamp(uv + vec2(0.0, radius * 1.4), 0.001, 0.999)) * 0.15;
    acc += texture2D(uTexture, clamp(uv + vec2(0.0, -radius * 1.4), 0.001, 0.999)) * 0.15;
    return acc;
  }

  void main() {
    // Rigid UV sampling: 1 fetch at rest, 5-tap optical blur only while scrolling away
    vec4 tex = uBlur < 0.002 ? texture2D(uTexture, vUv) : sampleBlurred(vUv, uBlur * 0.0058);
    if (tex.a < 0.02) discard;

    // Fast 4-tap silhouette rim normal (cuts fragment texture reads by >50%)
    float aR = texture2D(uTexture, clamp(vUv + vec2(0.0036, 0.0), 0.0, 1.0)).a;
    float aL = texture2D(uTexture, clamp(vUv - vec2(0.0036, 0.0), 0.0, 1.0)).a;
    float aU = texture2D(uTexture, clamp(vUv + vec2(0.0, 0.0064), 0.0, 1.0)).a;
    float aD = texture2D(uTexture, clamp(vUv - vec2(0.0, 0.0064), 0.0, 1.0)).a;

    vec2 edgeNormal = vec2(aL - aR, aD - aU);
    float lightWave = sin(uTime * 0.45) * 0.16;
    vec2 lightDir = normalize(vec2(0.45 + lightWave + uMouse.x * 0.95, 0.32 + uMouse.y * 0.55));
    float rim = pow(clamp(dot(edgeNormal, lightDir), 0.0, 1.0), 1.45);
    float edgeMask = smoothstep(0.25, 0.92, tex.a);
    float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));

    // Soft studio beauty-dish face & skin fill (in linear space; keeps hair, glasses & charcoal jacket rich)
    vec2 faceDelta = (vUv - vec2(0.505, 0.662)) / vec2(0.12, 0.22);
    float faceZone = 1.0 - smoothstep(0.52, 1.35, length(faceDelta));
    float warmSpread = max(0.0, tex.r - tex.b);
    float skinTone = smoothstep(0.015, 0.085, warmSpread) * smoothstep(0.018, 0.075, luma);
    float skinMask = clamp(faceZone * skinTone, 0.0, 1.0);

    float shadowFill = 1.0 - smoothstep(0.06, 0.46, luma);
    float liftStrength = mix(0.22, 0.32, uTheme);
    vec3 brightSkin = tex.rgb * (1.0 + liftStrength * (0.64 + 0.56 * shadowFill));
    // Clean neutral-fair studio key balance (reduces muddy shadow warmth without washing out highlights)
    brightSkin *= vec3(0.985, 1.038, 1.095);
    brightSkin += vec3(0.011, 0.013, 0.014) * mix(0.62, 1.0, uTheme) * shadowFill;
    vec3 gradedRgb = mix(tex.rgb, brightSkin, skinMask);

    // Subtle daylight bounce on clothing in Light Mode so silhouette feels seated inside the sunlit gallery
    vec3 baseRgb = mix(gradedRgb, gradedRgb * 1.08 + vec3(0.005, 0.005, 0.0045), uTheme * (1.0 - skinMask));

    // Linear-space rim lights (warm tungsten in Dark Mode, crisp sunlit bounce in Light Mode)
    vec3 tungsten = vec3(0.75, 0.41, 0.15);
    vec3 daylightRim = vec3(0.96, 0.90, 0.78);
    vec3 rimColor = mix(tungsten, daylightRim, uTheme);

    float keyGrad = clamp(dot(vUv - vec2(0.5, 0.55), lightDir) * 0.08 + 1.0, 0.96, 1.04);
    float rimIntensity = mix(mix(0.08, 0.18, smoothstep(0.03, 0.28, luma)), 0.16, uTheme);
    vec3 color = baseRgb * keyGrad + rimColor * rim * edgeMask * rimIntensity;

    // Clean bottom hem blend (linear-space #EFECE6 = 0.862, 0.839, 0.791)
    float bottomFade = smoothstep(0.0, 0.14, vUv.y);
    vec3 darkHem = color * mix(0.32, 1.0, bottomFade);
    vec3 lightHem = mix(vec3(0.862, 0.839, 0.791), color, mix(0.72, 1.0, bottomFade));
    color = mix(darkHem, lightHem, uTheme);

    gl_FragColor = vec4(color, tex.a * uOpacity);
    #include <colorspace_fragment>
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
  uniform sampler2D uLightTexture;
  uniform float uBlur;
  uniform float uOpacity;
  uniform vec2 uMouse;
  uniform float uTheme;
  uniform float uTime;

  varying vec2 vUv;

  vec4 sampleTex(sampler2D tex, vec2 uv) {
    if (uBlur < 0.005) {
      return texture2D(tex, uv);
    }
    float r = 0.002 + uBlur * 0.011;
    vec4 acc = texture2D(tex, uv) * 0.36;
    acc += texture2D(tex, clamp(uv + vec2(r, 0.0), 0.001, 0.999)) * 0.16;
    acc += texture2D(tex, clamp(uv - vec2(r, 0.0), 0.001, 0.999)) * 0.16;
    acc += texture2D(tex, clamp(uv + vec2(0.0, r * 1.4), 0.001, 0.999)) * 0.16;
    acc += texture2D(tex, clamp(uv - vec2(0.0, r * 1.4), 0.001, 0.999)) * 0.16;
    return acc;
  }

  void main() {
    // Dark Mode: Moody Concrete Atelier + Volumetric Tungsten Light Beam (linear space)
    vec3 finalColor = vec3(0.0);
    if (uTheme < 0.995) {
      vec4 c = sampleTex(uTexture, vUv);
      vec2 center = vec2(0.5 + uMouse.x * 0.14, 0.46 + uMouse.y * 0.08);
      float radial = 1.0 - smoothstep(0.16, 0.84, distance(vUv, center));
      // Preserve deep obsidian contrast after accurate sRGB output encoding
      vec3 darkColor = pow(max(c.rgb, vec3(0.0)), vec3(1.22)) * (0.44 + radial * 0.16);
      float vig = 1.0 - smoothstep(0.32, 0.92, distance(vUv, vec2(0.5, 0.48)));
      darkColor *= mix(0.28, 1.0, vig);

      vec2 lampOrigin = vec2(0.86 + uMouse.x * 0.04, 1.06);
      vec2 fromLamp = vUv - lampOrigin;
      vec2 beamDir = normalize(vec2(-0.56 + sin(uTime * 0.22) * 0.04, -0.83));
      float along = max(0.0, dot(fromLamp, beamDir));
      float perp = abs(fromLamp.x * beamDir.y - fromLamp.y * beamDir.x);
      float coneWidth = 0.12 + along * 0.36;
      float shaft = (1.0 - smoothstep(0.0, coneWidth, perp)) * exp(-along * 1.25);
      darkColor += vec3(0.76, 0.43, 0.14) * shaft * 0.095;
      darkColor *= mix(1.0, 0.22, uBlur);
      finalColor = darkColor;
    }

    // Light Mode: Sunlit Roman Travertine Architectural Gallery (pixel-aligned with dark studio)
    if (uTheme > 0.005) {
      vec4 lc = sampleTex(uLightTexture, vUv);
      vec3 lightColor = lc.rgb * 1.02;

      // Subtle living morning sunlight bloom from tall right architectural opening
      vec2 sunSpot = vec2(0.74 + uMouse.x * 0.10, 0.68 + uMouse.y * 0.06);
      float sunGlow = 1.0 - smoothstep(0.08, 0.82, distance(vUv, sunSpot));
      lightColor += vec3(0.055, 0.046, 0.032) * sunGlow;

      // Gentle drifting natural window sheen
      float sway = sin(uTime * 0.26) * 0.022 + uMouse.x * 0.028;
      float diag = (vUv.x * 0.82 + vUv.y * 0.48) + sway;
      float shimmer = smoothstep(0.28, 0.72, 0.5 + 0.5 * sin(diag * 7.5));
      float windowMask = smoothstep(0.20, 0.88, vUv.x * 0.78 + vUv.y * 0.38);
      lightColor *= mix(1.0, mix(0.982, 1.028, shimmer), windowMask * 0.7);

      // Soft airy gallery edge balance & scroll dissolve into linear #EFECE6
      float softEdge = 1.0 - smoothstep(0.48, 1.08, distance(vUv, vec2(0.5, 0.5)));
      lightColor *= mix(0.94, 1.01, softEdge);
      lightColor = mix(lightColor, vec3(0.862, 0.839, 0.791), uBlur * 0.58);

      finalColor = uTheme >= 0.995 ? lightColor : mix(finalColor, lightColor, uTheme);
    }

    gl_FragColor = vec4(finalColor, uOpacity);
    #include <colorspace_fragment>
  }
`;

function createTypographyPlaneTexture(lineText) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '18px';
  ctx.font = '500 264px "Bodoni Moda", Georgia, serif';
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

function getHeightFitScale(camera, planeZ, imageAspect, heightFactor = 0.98) {
  const dist = Math.abs(camera.position.z - planeZ);
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const visH = 2 * Math.tan(vFov / 2) * dist;
  const h = visH * heightFactor;
  const w = h * imageAspect;
  return [w, h];
}

const DARK_WATERMARK_COLOR = new THREE.Color('#F2F0EB');
const LIGHT_WATERMARK_COLOR = new THREE.Color('#14171C');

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
    const bgLightUrl = tier.isMobile || tier.lowEnd ? '/images/hero-bg-light-mobile.webp' : '/images/hero-bg-light-2k.webp';
    const subjectUrl = tier.isMobile || tier.lowEnd ? '/images/hero-subject-mobile.webp' : '/images/hero-subject-2k.webp';

    const bgTex = loader.load(bgUrl);
    bgTex.colorSpace = THREE.SRGBColorSpace;
    bgTex.anisotropy = maxAniso;

    const bgLightTex = loader.load(bgLightUrl);
    bgLightTex.colorSpace = THREE.SRGBColorSpace;
    bgLightTex.anisotropy = maxAniso;

    const subjectTex = loader.load(subjectUrl);
    subjectTex.colorSpace = THREE.SRGBColorSpace;
    subjectTex.anisotropy = maxAniso;

    return { bgTex, bgLightTex, subjectTex };
  }, [gl, tier.isMobile, tier.lowEnd]);

  const titleTexture = useMemo(() => {
    if (!isDesktop || typeof document === 'undefined') return null;
    return createTypographyPlaneTexture('PORTFOLIO');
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
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if ('letterSpacing' in ctx) ctx.letterSpacing = '18px';
        ctx.font = '500 264px "Bodoni Moda", Georgia, serif';
        ctx.fillText('PORTFOLIO', canvas.width / 2, canvas.height / 2 + 12);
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
      textures.bgLightTex.dispose();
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
      uTheme: { value: scrollStore.themeMix || 0 },
    }),
    [textures]
  );

  const bgUniforms = useMemo(
    () => ({
      uTexture: { value: textures.bgTex },
      uLightTexture: { value: textures.bgLightTex },
      uBlur: { value: 0 },
      uOpacity: { value: 1 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uTheme: { value: scrollStore.themeMix || 0 },
      uTime: { value: 0 },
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
    const themeMix = scrollStore.themeMix;

    const blur = THREE.MathUtils.smoothstep(p, 0.1, 0.9);
    const opacity = 1 - THREE.MathUtils.smoothstep(p, 0.35, 0.98);
    const textFade = 1 - THREE.MathUtils.smoothstep(p, 0.08, 0.6);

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
      bgMatRef.current.uniforms.uTheme.value = themeMix;
      bgMatRef.current.uniforms.uTime.value = elapsed;
    }

    if (titleRef.current) {
      titleRef.current.position.x = -mx * 0.10;
      titleRef.current.position.y = 0.14 - my * 0.04 + p * 0.22;
      titleRef.current.position.z = -0.85;
      const tScale = 1 + p * 0.05;
      titleRef.current.scale.set(tScale, tScale, 1);
    }
    if (titleMatRef.current) {
      titleMatRef.current.color.lerpColors(DARK_WATERMARK_COLOR, LIGHT_WATERMARK_COLOR, themeMix);
      titleMatRef.current.opacity = textFade * THREE.MathUtils.lerp(0.16, 0.125, themeMix);
    }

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
      u.uTheme.value = themeMix;
    }
  });

  return (
    <group ref={groupRef}>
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

      {isDesktop && titleTexture && (
        <mesh ref={titleRef} position={[0, 0.14, -0.85]} renderOrder={4}>
          <planeGeometry args={[5.8, 1.45]} />
          <meshBasicMaterial
            ref={titleMatRef}
            map={titleTexture}
            color="#F2F0EB"
            opacity={0.16}
            transparent
            depthWrite={false}
          />
        </mesh>
      )}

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
