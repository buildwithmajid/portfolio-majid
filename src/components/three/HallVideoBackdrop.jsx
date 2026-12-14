import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getProjectMood } from '../../lib/cameraPath';
import { clampReelIndex, scrollStore } from '../../lib/scrollStore';

const LED_WALL_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const LED_WALL_FRAGMENT = /* glsl */ `
  uniform sampler2D uVideo;
  uniform float uHasVideo;
  uniform float uTime;
  uniform vec3 uAccent;
  uniform vec3 uWallTint;
  uniform float uIntensity;
  uniform float uReveal;
  uniform float uSanctuaryMode;

  varying vec2 vUv;

  // Smooth procedural silk ribbon aurora fallback & atmospheric color blend
  float silkWave(vec2 uv, float t) {
    float w1 = sin(uv.x * 4.2 + t * 0.42 + sin(uv.y * 2.8 - t * 0.25));
    float w2 = cos(uv.y * 3.6 - t * 0.31 + cos(uv.x * 3.1 + t * 0.22));
    return 0.5 + 0.5 * (w1 * 0.55 + w2 * 0.45);
  }

  void main() {
    vec2 uv = vUv;
    float wave = silkWave(uv, uTime);
    float radial = 1.0 - smoothstep(0.08, 0.84, distance(uv, vec2(0.5, 0.52)));

    // Rich dark silk base colored unmistakably by active project mood
    vec3 procedural = mix(vec3(0.018, 0.022, 0.032), uWallTint * 2.1, radial * 0.9);
    procedural += uAccent * pow(wave, 2.1) * radial * 0.68;

    vec3 col = procedural;
    if (uHasVideo > 0.5) {
      vec3 vid = texture2D(uVideo, uv).rgb;
      float luma = dot(vid, vec3(0.299, 0.587, 0.114));
      float caustic = pow(smoothstep(0.14, 0.9, luma), 1.35);

      if (uSanctuaryMode > 0.5) {
        // Warm molten tungsten-amber grading with rich obsidian shadow floor for Act V Sanctuary
        vec3 warmBase = mix(vec3(0.022, 0.016, 0.012), uWallTint * 1.75, radial * 0.9);
        vec3 warmCaustics = uAccent * pow(caustic, 1.2) * 1.18 + vec3(0.98, 0.74, 0.42) * pow(caustic, 2.2) * 0.56;
        col = warmBase + warmCaustics + vid * vec3(0.26, 0.18, 0.12);
      } else {
        // Adaptive 6-mood jewel-toned glass caustics for Station 2 Main Hall
        vec3 moodBase = mix(vec3(0.015, 0.02, 0.03), uWallTint * 2.5, radial * 0.95);
        vec3 gradedVid = moodBase + vid * 0.16 + uAccent * caustic * 1.48 + uWallTint * luma * 0.95;
        col = mix(procedural, gradedVid, 0.86);
      }
    }

    // Architectural triple-panel mullion bevel shadows on Station 2; soft arch vignette on Sanctuary
    float edgeV = smoothstep(0.0, 0.1, uv.y) * smoothstep(1.0, 0.88, uv.y);
    float edgeH = smoothstep(0.0, 0.08, uv.x) * smoothstep(1.0, 0.92, uv.x);
    if (uSanctuaryMode < 0.5) {
      float seam1 = smoothstep(0.008, 0.026, abs(uv.x - 0.3333));
      float seam2 = smoothstep(0.008, 0.026, abs(uv.x - 0.6666));
      col *= seam1 * seam2 * mix(0.28, 1.0, edgeV * edgeH);
    } else {
      col *= mix(0.18, 1.0, edgeV * edgeH);
    }

    // Smooth chapter power-up reveal + selective bloom headroom
    col *= uIntensity * uReveal;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function useSafeVideoTexture(src) {
  const readyRef = useRef(false);

  const { video, texture } = useMemo(() => {
    if (typeof document === 'undefined') {
      return { video: null, texture: null };
    }
    const vid = document.createElement('video');
    vid.src = src;
    vid.crossOrigin = 'anonymous';
    vid.loop = true;
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'auto';

    const tex = new THREE.VideoTexture(vid);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return { video: vid, texture: tex };
  }, [src]);

  useEffect(() => {
    if (!video) return undefined;
    const onReady = () => {
      readyRef.current = true;
    };
    video.addEventListener('loadeddata', onReady);
    video.addEventListener('playing', onReady);
    video.play().catch(() => {
      // Autoplay blocked silently; GLSL silk shader renders seamlessly as fallback
    });

    return () => {
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('playing', onReady);
      video.pause();
      video.removeAttribute('src');
      video.load();
      texture?.dispose();
    };
  }, [video, texture]);

  return { texture, readyRef };
}

export default function HallVideoBackdrop({ projects }) {
  const hallMatRef = useRef(null);
  const sanctuaryMatRef = useRef(null);

  const accentRef = useRef(new THREE.Color('#D8A85B'));
  const targetAccentRef = useRef(new THREE.Color('#D8A85B'));
  const wallTintRef = useRef(new THREE.Color('#3D2B16'));
  const targetWallTintRef = useRef(new THREE.Color('#3D2B16'));

  const hallVideo = useSafeVideoTexture('/media/hall-backdrop.mp4');
  const sanctuaryVideo = useSafeVideoTexture('/media/ambient-finale.mp4');

  const hallUniforms = useMemo(
    () => ({
      uVideo: { value: hallVideo.texture },
      uHasVideo: { value: 0 },
      uTime: { value: 0 },
      uAccent: { value: new THREE.Color('#D8A85B') },
      uWallTint: { value: new THREE.Color('#3D2B16') },
      uIntensity: { value: 1.15 },
      uReveal: { value: 0.06 },
      uSanctuaryMode: { value: 0.0 },
    }),
    [hallVideo.texture]
  );

  const sanctuaryUniforms = useMemo(
    () => ({
      uVideo: { value: sanctuaryVideo.texture },
      uHasVideo: { value: 0 },
      uTime: { value: 0 },
      uAccent: { value: new THREE.Color('#E8A652') },
      uWallTint: { value: new THREE.Color('#281608') },
      uIntensity: { value: 1.28 },
      uReveal: { value: 0.0 },
      uSanctuaryMode: { value: 1.0 },
    }),
    [sanctuaryVideo.texture]
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    const total = projects?.length || 1;
    const idx = clampReelIndex(scrollStore.worksProgress * Math.max(0, total - 1), total);
    const mood = getProjectMood(projects?.[idx]?.id);

    targetAccentRef.current.set(mood.accent);
    targetWallTintRef.current.set(mood.wallTint);
    accentRef.current.lerp(targetAccentRef.current, Math.min(1, dt * 7.5));
    wallTintRef.current.lerp(targetWallTintRef.current, Math.min(1, dt * 7.5));

    // Keep Station 2 LED Wall quiet/dark during Act I Hero so Majid's silhouette stays clean,
    // then power it up dramatically as the camera flies through the glass corridor gates!
    const inSanctuary = scrollStore.activeChapter === 5 || scrollStore.closingProgress > 0.08;
    const hallReveal = inSanctuary
      ? 0.05
      : scrollStore.worksPinnedActive
        ? 1.0
        : 0.06 + 0.94 * THREE.MathUtils.smoothstep(scrollStore.heroProgress, 0.24, 0.78);

    const sanctuaryReveal =
      scrollStore.activeChapter === 5
        ? Math.max(0.85, scrollStore.closingProgress)
        : THREE.MathUtils.smoothstep(scrollStore.closingProgress, 0.02, 0.45);

    if (hallMatRef.current) {
      const u = hallMatRef.current.uniforms;
      u.uTime.value = t;
      u.uHasVideo.value = hallVideo.readyRef.current ? 1.0 : 0.0;
      u.uAccent.value.copy(accentRef.current);
      u.uWallTint.value.copy(wallTintRef.current);
      u.uReveal.value = hallReveal;
    }

    if (sanctuaryMatRef.current) {
      const u = sanctuaryMatRef.current.uniforms;
      u.uTime.value = t;
      u.uHasVideo.value = sanctuaryVideo.readyRef.current ? 1.0 : 0.0;
      u.uReveal.value = sanctuaryReveal;
    }
  });

  return (
    <group>
      {/* Station 2: Monumental Triple-Bay Backlit LED Wall */}
      <group position={[0, 0.85, -12.6]}>
        <mesh>
          <planeGeometry args={[14.4, 5.2]} />
          <shaderMaterial
            ref={hallMatRef}
            vertexShader={LED_WALL_VERTEX}
            fragmentShader={LED_WALL_FRAGMENT}
            uniforms={hallUniforms}
            toneMapped={false}
          />
        </mesh>

        {/* Anodized Vertical Panel Mullions splitting the Triple LED Wall */}
        {[-7.22, -2.4, 2.4, 7.22].map((x) => (
          <mesh key={`mullion-${x}`} position={[x, 0, 0.06]}>
            <boxGeometry args={[0.11, 5.26, 0.14]} />
            <meshStandardMaterial color="#12151a" metalness={0.85} roughness={0.28} />
          </mesh>
        ))}
        {/* Top & bottom header rail */}
        <mesh position={[0, 2.64, 0.06]}>
          <boxGeometry args={[14.56, 0.12, 0.16]} />
          <meshStandardMaterial color="#12151a" metalness={0.85} roughness={0.3} />
        </mesh>
        <mesh position={[0, -2.62, 0.06]}>
          <boxGeometry args={[14.56, 0.12, 0.16]} />
          <meshStandardMaterial color="#12151a" metalness={0.85} roughness={0.3} />
        </mesh>
      </group>

      {/* Station 5: Sanctuary Closing Glass Video Portal */}
      <group position={[0, 0.8, -21.2]}>
        <mesh>
          <planeGeometry args={[13.6, 5.1]} />
          <shaderMaterial
            ref={sanctuaryMatRef}
            vertexShader={LED_WALL_VERTEX}
            fragmentShader={LED_WALL_FRAGMENT}
            uniforms={sanctuaryUniforms}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}
