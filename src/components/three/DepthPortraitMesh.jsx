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

    // Photographic rim contour from silhouette alpha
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
    vec3 daylightRim = vec3(0.98, 0.95, 0.89);
    vec3 rimColor = mix(tungsten, daylightRim, uTheme);

    float keyGrad = clamp(dot(vUv - vec2(0.5, 0.55), lightDir) * 0.10 + 1.0, 0.96, 1.04);
    // Gentle daylight fill lift in Light Mode so charcoal jacket and skin stay crisp on bright gallery backdrop
    vec3 baseRgb = mix(tex.rgb, tex.rgb * 1.06 + vec3(0.015, 0.013, 0.01), uTheme);
    float rimIntensity = mix(mix(0.07, 0.16, smoothstep(0.05, 0.35, luma)), 0.13, uTheme);
    vec3 color = baseRgb * keyGrad + rimColor * rim * edgeMask * rimIntensity;

    // Clean bottom hem blend: dark shadow fade in Obsidian mode, crisp jacket + soft bottom mist in Daylight mode
    float bottomFade = smoothstep(0.0, 0.14, vUv.y);
    vec3 darkHem = color * mix(0.42, 1.0, bottomFade);
    vec3 lightHem = mix(vec3(0.935, 0.925, 0.902), color, mix(0.74, 1.0, bottomFade));
    color = mix(darkHem, lightHem, uTheme);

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
  uniform float uTheme;
  uniform float uTime;

  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    float r = 0.002 + uBlur * 0.011;
    vec4 c = texture2D(uTexture, vUv) * 0.36;
    c += texture2D(uTexture, clamp(vUv + vec2(r, 0.0), 0.001, 0.999)) * 0.16;
    c += texture2D(uTexture, clamp(vUv - vec2(r, 0.0), 0.001, 0.999)) * 0.16;
    c += texture2D(uTexture, clamp(vUv + vec2(0.0, r * 1.4), 0.001, 0.999)) * 0.16;
    c += texture2D(uTexture, clamp(vUv - vec2(0.0, r * 1.4), 0.001, 0.999)) * 0.16;

    // Dark Mode: Moody Studio Concrete + Volumetric Tungsten Light Beam from upper-right lamp
    vec2 center = vec2(0.5 + uMouse.x * 0.14, 0.46 + uMouse.y * 0.08);
    float radial = 1.0 - smoothstep(0.16, 0.84, distance(vUv, center));
    vec3 darkColor = c.rgb * (0.82 + radial * 0.24);
    float vig = 1.0 - smoothstep(0.32, 0.92, distance(vUv, vec2(0.5, 0.48)));
    darkColor *= mix(0.34, 1.0, vig);

    // Volumetric tungsten shaft falling diagonally from upper-right pull-cord lamp
    vec2 lampOrigin = vec2(0.86 + uMouse.x * 0.04, 1.06);
    vec2 fromLamp = vUv - lampOrigin;
    vec2 beamDir = normalize(vec2(-0.56 + sin(uTime * 0.22) * 0.04, -0.83));
    float along = max(0.0, dot(fromLamp, beamDir));
    float perp = abs(fromLamp.x * beamDir.y - fromLamp.y * beamDir.x);
    float coneWidth = 0.12 + along * 0.36;
    float shaft = (1.0 - smoothstep(0.0, coneWidth, perp)) * exp(-along * 1.25);
    float shimmer = 0.9 + 0.1 * sin(uTime * 0.55 + along * 4.0);
    darkColor += vec3(0.90, 0.68, 0.40) * shaft * shimmer * 0.15;
    darkColor *= mix(1.0, 0.22, uBlur);

    // Light Mode: Sunlit Architectural Limestone Atelier + Dappled Window Gobo Shadow
    float plaster = dot(c.rgb, vec3(0.299, 0.587, 0.114));
    vec3 ivoryBase = vec3(0.935, 0.922, 0.896);
    vec3 warmPlaster = vec3(0.858, 0.838, 0.802);
    vec3 lightColor = mix(warmPlaster, ivoryBase, clamp(0.45 + plaster * 1.25, 0.0, 1.0));

    // Soft sunlit glow from upper-right skylight
    vec2 skySpot = vec2(0.68 + uMouse.x * 0.12, 0.74 + uMouse.y * 0.08);
    float sunGlow = 1.0 - smoothstep(0.08, 0.85, distance(vUv, skySpot));
    lightColor += vec3(0.058, 0.048, 0.03) * sunGlow;

    // Architectural window gobo shadow (soft diagonal sunlit louvers gently drifting)
    float sway = sin(uTime * 0.28) * 0.028 + uMouse.x * 0.035;
    float diag = (vUv.x * 0.85 + vUv.y * 0.52) + sway;
    float louver = smoothstep(0.32, 0.68, 0.5 + 0.5 * sin(diag * 11.5));
    float crossBar = smoothstep(0.18, 0.82, 0.5 + 0.5 * sin((vUv.y * 1.15 - vUv.x * 0.28 + sway * 0.5) * 6.2));
    float windowMask = smoothstep(0.18, 0.85, vUv.x * 0.75 + vUv.y * 0.45);
    float dappledSun = mix(0.955, 1.028, louver * 0.75 + crossBar * 0.25);
    lightColor *= mix(1.0, dappledSun, windowMask * 0.85);

    float softEdge = 1.0 - smoothstep(0.45, 1.05, distance(vUv, vec2(0.5, 0.5)));
    lightColor *= mix(0.93, 1.01, softEdge);
    lightColor = mix(lightColor, vec3(0.918, 0.906, 0.882), uBlur * 0.55);

    vec3 finalColor = mix(darkColor, lightColor, uTheme);

    // Subtle 24fps cinema 35mm optical film grain (zero digital flatness)
    float grainStep = floor(uTime * 24.0);
    float grain = (hash12(vUv * 680.0 + grainStep * 13.7) - 0.5) * mix(0.018, 0.012, uTheme);
    finalColor += grain;

    gl_FragColor = vec4(finalColor, uOpacity);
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
      titleMatRef.current.opacity = textFade * THREE.MathUtils.lerp(0.16, 0.095, themeMix);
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
