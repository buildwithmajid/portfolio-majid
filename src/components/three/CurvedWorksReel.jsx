import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { clampReelIndex, dampValue, scrollStore } from '../../lib/scrollStore';
import { playHoverResonance, playShutterClick } from '../../lib/cinemaAudio';

const PROJECT_AMBIENT_COLORS = {
  kabarasa: '#3E2D1B',
  'pantai-moris': '#12283A',
  efgraphy: '#262930',
  studymate: '#16223D',
  'teduhhr': '#33221A',
  'sadewa-ai': '#112D24',
};

const CARD_VERTEX_SHADER = /* glsl */ `
  uniform float uVelocity;
  uniform float uHover;
  uniform float uCurve;

  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Gentle architectural cinema curvature along X
    float distFromCenter = (uv.x - 0.5) * 2.0;
    pos.z -= distFromCenter * distFromCenter * uCurve;

    // Tactile scroll-velocity wave & subtle aerodynamic lean
    float v = clamp(uVelocity, -1.6, 1.6);
    pos.z -= sin(uv.x * 3.14159265) * abs(v) * 0.14;
    pos.y += (uv.x - 0.5) * v * 0.085;

    // Subtle lift toward viewer on hover
    pos.z += uHover * 0.16;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const CARD_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTexture;
  uniform float uOpacity;
  uniform float uFocus;
  uniform float uHover;
  uniform float uVelocity;
  uniform float uTime;
  uniform vec2 uPlaneAspect;
  uniform vec2 uTexAspect;

  varying vec2 vUv;

  // Anti-aliased rounded cinema frame SDF
  float roundedBoxSDF(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  void main() {
    // Aspect-ratio cover fit
    float planeRatio = uPlaneAspect.x / max(uPlaneAspect.y, 0.001);
    float texRatio = uTexAspect.x / max(uTexAspect.y, 0.001);
    vec2 uv = vUv;
    if (planeRatio > texRatio) {
      float scale = texRatio / planeRatio;
      uv.y = (uv.y - 0.5) * scale + 0.5;
    } else {
      float scale = planeRatio / texRatio;
      uv.x = (uv.x - 0.5) * scale + 0.5;
    }

    // Gentle hover zoom
    float zoom = 1.0 + uHover * 0.045;
    uv = (uv - 0.5) / zoom + 0.5;

    // Subtle optical chromatic aberration proportional to scroll velocity
    float shift = clamp(abs(uVelocity) * 0.0042, 0.0, 0.008);
    float r = texture2D(uTexture, clamp(uv + vec2(shift, 0.0), 0.001, 0.999)).r;
    float g = texture2D(uTexture, clamp(uv, 0.001, 0.999)).g;
    float b = texture2D(uTexture, clamp(uv - vec2(shift, 0.0), 0.001, 0.999)).b;
    vec3 color = vec3(r, g, b);

    // Subtle tonal depth for off-center plates vs crisp bright center plate
    float brightness = mix(0.56, 1.06, uFocus);
    color *= brightness;

    // Soft glass specular sheen + travelling light sweep across focused/hovered plate
    float sheen = smoothstep(0.65, 1.0, (1.0 - vUv.x) * 0.4 + vUv.y * 0.6);
    float sweepPos = fract(uTime * 0.13) * 2.6 - 0.8;
    float sweepBand = exp(-pow((vUv.x * 0.78 + vUv.y * 0.42 - sweepPos) * 5.0, 2.0));
    color += vec3(0.95, 0.92, 0.88) * sheen * (0.04 + uHover * 0.05) * uFocus;
    color += vec3(0.92, 0.84, 0.72) * sweepBand * (0.045 + uHover * 0.075) * smoothstep(0.4, 1.0, uFocus);

    // Clean cinema rounded frame & subtle silver hairline border
    vec2 p = vUv - 0.5;
    float d = roundedBoxSDF(p, vec2(0.495, 0.492), 0.022);
    float mask = 1.0 - smoothstep(-0.0025, 0.0025, d);
    float border = (1.0 - smoothstep(0.0, 0.004, abs(d))) * mix(0.16, 0.48, uFocus);
    vec3 borderCol = mix(vec3(0.94, 0.93, 0.9), vec3(0.851, 0.643, 0.392), uHover);
    color = mix(color, borderCol, border);

    if (mask * uOpacity < 0.01) discard;
    gl_FragColor = vec4(color, mask * uOpacity);
  }
`;

const AMBIENT_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AMBIENT_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    float d = distance(vUv, vec2(0.5, 0.54));
    float glow = 1.0 - smoothstep(0.08, 0.62, d);
    vec3 col = mix(vec3(0.024, 0.027, 0.031), uColor, glow * 0.88);
    gl_FragColor = vec4(col, uOpacity);
  }
`;

function ProjectCinemaPlane({
  project,
  index,
  total,
  planeWidth,
  planeHeight,
  spacing,
  onSelectProject,
  onJumpToIndex,
}) {
  const { gl } = useThree();
  const meshRef = useRef(null);
  const matRef = useRef(null);
  const hoverTargetRef = useRef(0);
  const hoverSmoothRef = useRef(0);

  const texture = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const tex = loader.load(project.image);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy?.() || 4);
    return tex;
  }, [gl, project.image]);

  useEffect(() => {
    return () => texture.dispose();
  }, [texture]);

  const uniforms = useMemo(
    () => ({
      uTexture: { value: texture },
      uOpacity: { value: 0 },
      uFocus: { value: 0 },
      uHover: { value: 0 },
      uVelocity: { value: 0 },
      uTime: { value: 0 },
      uCurve: { value: 0.16 },
      uPlaneAspect: { value: new THREE.Vector2(planeWidth, planeHeight) },
      uTexAspect: { value: new THREE.Vector2(16, 10) },
    }),
    [texture, planeWidth, planeHeight]
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!meshRef.current || !matRef.current) return;

    const u = matRef.current.uniforms;
    const elapsed = state.clock.elapsedTime;

    // Update true texture aspect once loaded
    if (texture.image?.naturalWidth && texture.image?.naturalHeight) {
      u.uTexAspect.value.set(texture.image.naturalWidth, texture.image.naturalHeight);
    }

    const activeFloat = scrollStore.worksProgress * Math.max(0, total - 1);
    const rel = index - activeFloat;

    // Smooth entry/exit tied to hero dissolve, active Works pin, & craft curtain wipe
    const enter = scrollStore.worksPinnedActive
      ? 1.0
      : THREE.MathUtils.smoothstep(scrollStore.heroProgress, 0.6, 0.96);
    const exit = 1 - THREE.MathUtils.smoothstep(scrollStore.craftProgress, 0.05, 0.48);
    const visibility = enter * exit;

    const absRel = Math.abs(rel);
    const focus = THREE.MathUtils.clamp(1 - absRel * 0.72, 0, 1);

    hoverSmoothRef.current = dampValue(
      hoverSmoothRef.current,
      scrollStore.isDrawerOpen ? 0 : hoverTargetRef.current * focus,
      9,
      dt
    );

    const mx = scrollStore.mouseX;
    const my = scrollStore.mouseY;

    const idleBob = Math.sin(elapsed * 0.85 + index * 1.15) * 0.022 * focus;
    meshRef.current.position.x = rel * spacing - mx * 0.14;
    meshRef.current.position.y = 0.24 + idleBob + my * 0.06 - (1 - enter) * 0.4 + (1 - exit) * 0.38;
    meshRef.current.position.z = -absRel * 0.95 - (1 - enter) * 2.0 - (1 - exit) * 1.4;
    meshRef.current.rotation.y = -rel * 0.24 + mx * 0.055 + Math.cos(elapsed * 0.5 + index) * 0.012 * focus;
    meshRef.current.rotation.x = -my * 0.035;

    const cardScale = 0.9 + focus * 0.13 + hoverSmoothRef.current * 0.03;
    meshRef.current.scale.set(cardScale, cardScale, 1);

    u.uOpacity.value = visibility * THREE.MathUtils.clamp(1.25 - absRel * 0.42, 0, 1);
    u.uFocus.value = focus;
    u.uHover.value = hoverSmoothRef.current;
    u.uVelocity.value = scrollStore.velocity;
    u.uTime.value = elapsed;
    meshRef.current.visible = visibility > 0.01 && absRel < 2.6;
  });

  return (
    <mesh
      ref={meshRef}
      onPointerOver={(e) => {
        if (!scrollStore.worksPinnedActive || scrollStore.isDrawerOpen) return;
        e.stopPropagation();
        hoverTargetRef.current = 1;
        scrollStore.hoveredProjectIndex = index;
        document.body.style.cursor = 'pointer';
        playHoverResonance();
      }}
      onPointerOut={() => {
        hoverTargetRef.current = 0;
        if (scrollStore.hoveredProjectIndex === index) {
          scrollStore.hoveredProjectIndex = -1;
        }
        document.body.style.cursor = '';
      }}
      onClick={(e) => {
        if (!scrollStore.worksPinnedActive || scrollStore.isDrawerOpen) return;
        e.stopPropagation();
        playShutterClick();
        const activeIdx = clampReelIndex(
          scrollStore.worksProgress * Math.max(0, total - 1),
          total
        );
        if (Math.abs(index - activeIdx) <= 0.5) {
          onSelectProject(project.id);
        } else if (onJumpToIndex) {
          onJumpToIndex(index);
        }
      }}
    >
      <planeGeometry args={[planeWidth, planeHeight, 24, 16]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={CARD_VERTEX_SHADER}
        fragmentShader={CARD_FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}

export default function CurvedWorksReel({ projects, onSelectProject, onJumpToIndex }) {
  const { camera, size } = useThree();
  const groupRef = useRef(null);
  const ambientMatRef = useRef(null);
  const ambientColorRef = useRef(new THREE.Color('#262930'));
  const targetColorRef = useRef(new THREE.Color('#262930'));

  const ambientUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color('#262930') },
      uOpacity: { value: 0 },
    }),
    []
  );

  const viewportAspect = size.width / Math.max(size.height, 1);
  const dims = useMemo(() => {
    const dist = camera.position.z;
    const visH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * dist;
    const visW = visH * viewportAspect;
    const planeWidth = Math.min(Math.max(visW * 0.48, 2.75), 3.6);
    const planeHeight = planeWidth * 0.615;
    const spacing = planeWidth * 1.15;
    const bgH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * (dist + 3.6);
    const bgW = bgH * viewportAspect;
    return { planeWidth, planeHeight, spacing, bgW, bgH };
  }, [camera, viewportAspect]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const enter = scrollStore.worksPinnedActive
      ? 1.0
      : THREE.MathUtils.smoothstep(scrollStore.heroProgress, 0.58, 0.95);
    const exit = 1 - THREE.MathUtils.smoothstep(scrollStore.craftProgress, 0.05, 0.46);
    const activeOpacity = enter * exit;

    if (groupRef.current) {
      groupRef.current.visible = activeOpacity > 0.01;
    }
    if (activeOpacity <= 0.01) return;

    const idx = clampReelIndex(
      scrollStore.worksProgress * Math.max(0, projects.length - 1),
      projects.length
    );
    const activeProj = projects[idx];
    const targetHex = (activeProj && PROJECT_AMBIENT_COLORS[activeProj.id]) || '#262930';
    targetColorRef.current.set(targetHex);
    ambientColorRef.current.lerp(targetColorRef.current, Math.min(1, dt * 4.5));

    if (ambientMatRef.current) {
      ambientMatRef.current.uniforms.uColor.value.copy(ambientColorRef.current);
      ambientMatRef.current.uniforms.uOpacity.value = activeOpacity;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Smooth Adaptive Per-Project Ambient Theater Wash */}
      <mesh position={[0, 0, -3.6]} renderOrder={0}>
        <planeGeometry args={[dims.bgW * 1.1, dims.bgH * 1.1]} />
        <shaderMaterial
          ref={ambientMatRef}
          vertexShader={AMBIENT_VERTEX_SHADER}
          fragmentShader={AMBIENT_FRAGMENT_SHADER}
          uniforms={ambientUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>

      {projects.map((project, index) => (
        <ProjectCinemaPlane
          key={project.id}
          project={project}
          index={index}
          total={projects.length}
          planeWidth={dims.planeWidth}
          planeHeight={dims.planeHeight}
          spacing={dims.spacing}
          onSelectProject={onSelectProject}
          onJumpToIndex={onJumpToIndex}
        />
      ))}
    </group>
  );
}
