import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { clampReelIndex, dampValue, scrollStore } from '../../lib/scrollStore';
import { playHoverResonance, playShutterClick } from '../../lib/cinemaAudio';

const CARD_VERTEX_SHADER = /* glsl */ `
  uniform float uVelocity;
  uniform float uHover;
  uniform float uCurve;

  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Architectural curved cinema screen geometry along X
    float distFromCenter = (uv.x - 0.5) * 2.0;
    pos.z -= distFromCenter * distFromCenter * uCurve;

    // Tactile scroll-velocity wave & subtle lean
    float v = clamp(uVelocity, -1.6, 1.6);
    pos.z -= sin(uv.x * 3.14159265) * abs(v) * 0.16;
    pos.y += (uv.x - 0.5) * v * 0.085;

    // Lift cleanly toward viewer on hover
    pos.z += uHover * 0.18;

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

  float roundedBoxSDF(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  void main() {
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

    float zoom = 1.0 + uHover * 0.045;
    uv = (uv - 0.5) / zoom + 0.5;

    float shift = clamp(abs(uVelocity) * 0.0016, 0.0, 0.0032);
    float r = texture2D(uTexture, clamp(uv + vec2(shift, 0.0), 0.001, 0.999)).r;
    float g = texture2D(uTexture, clamp(uv, 0.001, 0.999)).g;
    float b = texture2D(uTexture, clamp(uv - vec2(shift, 0.0), 0.001, 0.999)).b;
    vec3 color = vec3(r, g, b);

    float brightness = mix(0.54, 1.06, uFocus);
    color *= brightness;

    // Travelling architectural glass specular sweep
    float sheen = smoothstep(0.65, 1.0, (1.0 - vUv.x) * 0.4 + vUv.y * 0.6);
    float sweepPos = fract(uTime * 0.13) * 2.6 - 0.8;
    float sweepBand = exp(-pow((vUv.x * 0.78 + vUv.y * 0.42 - sweepPos) * 5.0, 2.0));
    color += vec3(0.95, 0.92, 0.88) * sheen * (0.04 + uHover * 0.05) * uFocus;
    color += vec3(0.94, 0.86, 0.74) * sweepBand * (0.05 + uHover * 0.08) * smoothstep(0.4, 1.0, uFocus);

    vec2 p = vUv - 0.5;
    float d = roundedBoxSDF(p, vec2(0.495, 0.492), 0.022);
    float mask = 1.0 - smoothstep(-0.0025, 0.0025, d);
    float border = (1.0 - smoothstep(0.0, 0.0045, abs(d))) * mix(0.2, 0.65, uFocus);
    vec3 borderCol = mix(vec3(0.92, 0.92, 0.94), vec3(0.96, 0.76, 0.48), uHover);
    color = mix(color, borderCol, border);

    if (mask * uOpacity < 0.01) discard;
    gl_FragColor = vec4(color, mask * uOpacity);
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
      uCurve: { value: 0.18 },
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

    if (texture.image?.naturalWidth && texture.image?.naturalHeight) {
      u.uTexAspect.value.set(texture.image.naturalWidth, texture.image.naturalHeight);
    }

    const activeFloat = scrollStore.worksProgress * Math.max(0, total - 1);
    const rel = index - activeFloat;

    // Visible throughout camera flight into Main Cinema Hall, fading cleanly during Craft wipe or Sanctuary
    const inSanctuary = scrollStore.activeChapter === 5 || scrollStore.closingProgress > 0.05;
    const enter = scrollStore.worksPinnedActive
      ? 1.0
      : THREE.MathUtils.smoothstep(scrollStore.heroProgress, 0.42, 0.92);
    const exit = inSanctuary
      ? 0.0
      : 1 - THREE.MathUtils.smoothstep(scrollStore.craftProgress, 0.05, 0.48);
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
    const idleBob = Math.sin(elapsed * 0.85 + index * 1.15) * 0.025 * focus;

    // Positioned inside Station 2 Main Cinema Hall (z = -7.0) cleanly above reflective floor (y = -1.75)
    meshRef.current.position.x = rel * spacing - mx * 0.12;
    meshRef.current.position.y = 0.22 + idleBob + my * 0.04;
    meshRef.current.position.z = -7.0 - absRel * 0.95;
    meshRef.current.rotation.y = -rel * 0.24 + mx * 0.045 + Math.cos(elapsed * 0.5 + index) * 0.012 * focus;
    meshRef.current.rotation.x = -my * 0.025;

    const cardScale = 0.9 + focus * 0.12 + hoverSmoothRef.current * 0.03;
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
      position={[0, 0.22, -7.0]}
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
  const planeWidth = 3.25;
  const planeHeight = 2.0;
  const spacing = 3.72;

  return (
    <group>
      {projects.map((project, index) => (
        <ProjectCinemaPlane
          key={project.id}
          project={project}
          index={index}
          total={projects.length}
          planeWidth={planeWidth}
          planeHeight={planeHeight}
          spacing={spacing}
          onSelectProject={onSelectProject}
          onJumpToIndex={onJumpToIndex}
        />
      ))}
    </group>
  );
}
