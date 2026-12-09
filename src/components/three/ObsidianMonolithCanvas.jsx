import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';

class WebGLFallbackBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

function StaticMonolithEmblem({ exploded, onToggleExplode, label }) {
  return (
    <button
      type="button"
      onClick={onToggleExplode}
      aria-label={label}
      className="relative w-full h-full flex items-center justify-center cursor-pointer group focus:outline-none"
    >
      <svg viewBox="0 0 360 360" className="w-[270px] sm:w-[320px] h-auto">
        <defs>
          <linearGradient id="obFace" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#242A2F" />
            <stop offset="55%" stopColor="#0E1114" />
            <stop offset="100%" stopColor="#1B2024" />
          </linearGradient>
          <linearGradient id="brassStroke" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E6CA92" />
            <stop offset="100%" stopColor="#8E6E3B" />
          </linearGradient>
        </defs>
        <circle cx="180" cy="180" r="146" fill="none" stroke="url(#brassStroke)" strokeOpacity="0.34" strokeWidth="1.2" />
        <circle cx="180" cy="180" r="118" fill="none" stroke="#C5A267" strokeOpacity="0.22" strokeWidth="1" strokeDasharray="3 6" />
        <polygon
          points="180,38 252,180 180,322 108,180"
          fill="url(#obFace)"
          stroke="url(#brassStroke)"
          strokeOpacity="0.7"
          strokeWidth="1.4"
        />
        {[-36, -12, 12, 36].map((offset, idx) => (
          <line
            key={idx}
            x1={134}
            x2={226}
            y1={180 + (exploded ? offset * 1.65 : offset)}
            y2={180 + (exploded ? offset * 1.65 : offset)}
            stroke="#DEC088"
            strokeOpacity={0.78 - idx * 0.08}
            strokeWidth="2.2"
          />
        ))}
      </svg>
    </button>
  );
}

function createEngravedBrassTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  // Fine brushed metallic striations + horological degree ticks
  for (let y = 0; y < 256; y += 2) {
    const lum = 120 + ((y * 17) % 24);
    ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    ctx.fillRect(0, y, 256, 1);
  }
  ctx.fillStyle = '#e8e8e8';
  for (let x = 0; x < 256; x += 8) {
    const tall = x % 32 === 0 ? 44 : 22;
    ctx.fillRect(x, 0, 2, tall);
    ctx.fillRect(x, 256 - tall, 2, tall);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.needsUpdate = true;
  return tex;
}

function createChamferedOctagonShape(radius) {
  const shape = new THREE.Shape();
  const sides = 8;
  for (let i = 0; i < sides; i += 1) {
    const angle = (i / sides) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function OpticalCameraRig() {
  const { camera, size } = useThree();
  useEffect(() => {
    camera.lookAt(0, 0, 0);
    // Subtle optical lens shift upward so monolith breathes cleanly above bottom HUD
    const shiftY = Math.round(size.height * 0.025);
    camera.setViewOffset(size.width, size.height, 0, shiftY, size.width, size.height);
    camera.updateProjectionMatrix();
    return () => {
      camera.clearViewOffset();
      camera.updateProjectionMatrix();
    };
  }, [camera, size.width, size.height]);
  return null;
}

function HorologicalMonolithMesh({ exploded, dragStateRef, reducedMotion }) {
  const rootRef = useRef(null);
  const topCapRef = useRef(null);
  const bottomCapRef = useRef(null);
  const strataRefs = useRef([]);
  const outerRingRef = useRef(null);
  const innerRingRef = useRef(null);
  const haloDotsRef = useRef(null);

  const brassBumpMap = useMemo(() => createEngravedBrassTexture(), []);

  const geometries = useMemo(() => {
    const capShape = createChamferedOctagonShape(0.84);
    const capGeo = new THREE.ExtrudeGeometry(capShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.055,
      bevelSegments: 3,
    });
    capGeo.center();
    capGeo.rotateX(Math.PI / 2);

    const strataShape = createChamferedOctagonShape(0.68);
    const strataGeo = new THREE.ExtrudeGeometry(strataShape, {
      depth: 0.065,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 2,
    });
    strataGeo.center();
    strataGeo.rotateX(Math.PI / 2);

    const coreSpindleGeo = new THREE.CylinderGeometry(0.055, 0.055, 2.35, 20);
    const cornerPillarGeo = new THREE.CylinderGeometry(0.022, 0.022, 1.95, 12);
    const outerRingGeo = new THREE.TorusGeometry(1.56, 0.022, 16, 96);
    const innerRingGeo = new THREE.TorusGeometry(1.26, 0.015, 14, 80);

    return {
      capGeo,
      strataGeo,
      coreSpindleGeo,
      cornerPillarGeo,
      outerRingGeo,
      innerRingGeo,
    };
  }, []);

  useEffect(() => {
    return () => {
      brassBumpMap.dispose();
      Object.values(geometries).forEach((g) => g.dispose());
    };
  }, [brassBumpMap, geometries]);

  const materials = useMemo(() => {
    const obsidian = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#101317'),
      metalness: 0.24,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      reflectivity: 1.0,
    });
    const smokedGlass = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#191F24'),
      metalness: 0.15,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.88,
    });
    const brushedBrass = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#C9A568'),
      metalness: 0.92,
      roughness: 0.24,
      bumpMap: brassBumpMap,
      bumpScale: 0.012,
    });
    const brightBrass = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E3C58D'),
      metalness: 0.95,
      roughness: 0.18,
    });
    const gunmetal = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#272D33'),
      metalness: 0.82,
      roughness: 0.28,
    });
    return { obsidian, smokedGlass, brushedBrass, brightBrass, gunmetal };
  }, [brassBumpMap]);

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [materials]);

  const pillarOffsets = useMemo(
    () => [
      [0.64, 0, 0.64],
      [-0.64, 0, 0.64],
      [0.64, 0, -0.64],
      [-0.64, 0, -0.64],
    ],
    []
  );

  const markerAngles = useMemo(
    () => Array.from({ length: 12 }, (_, idx) => (idx / 12) * Math.PI * 2),
    []
  );

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const drag = dragStateRef.current;

    // Gentle inertia damping on drag velocity
    if (!drag.dragging) {
      drag.rotY += drag.velX;
      drag.rotX += drag.velY;
      drag.velX *= 0.92;
      drag.velY *= 0.92;
      if (!reducedMotion) {
        drag.rotY += delta * 0.22;
      }
    }
    drag.rotX = THREE.MathUtils.clamp(drag.rotX, -0.58, 0.58);

    const pointerTargetY = reducedMotion ? 0 : state.pointer.x * 0.26;
    const pointerTargetX = reducedMotion ? 0 : -state.pointer.y * 0.18;

    if (rootRef.current) {
      rootRef.current.rotation.y = THREE.MathUtils.lerp(
        rootRef.current.rotation.y,
        drag.rotY + pointerTargetY,
        0.09
      );
      rootRef.current.rotation.x = THREE.MathUtils.lerp(
        rootRef.current.rotation.x,
        drag.rotX + pointerTargetX + 0.14,
        0.09
      );
      rootRef.current.position.y = reducedMotion ? 0 : Math.sin(t * 1.1) * 0.07;
    }

    // Smooth exploded vs assembled horological strata animation
    const targetCapY = exploded ? 1.26 : 0.9;
    if (topCapRef.current) {
      topCapRef.current.position.y = THREE.MathUtils.lerp(
        topCapRef.current.position.y,
        targetCapY,
        0.1
      );
    }
    if (bottomCapRef.current) {
      bottomCapRef.current.position.y = THREE.MathUtils.lerp(
        bottomCapRef.current.position.y,
        -targetCapY,
        0.1
      );
    }

    const baseSlots = [-0.42, -0.14, 0.14, 0.42];
    const expandedSlots = [-0.72, -0.24, 0.24, 0.72];
    strataRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const goalY = exploded ? expandedSlots[idx] : baseSlots[idx];
      const breathe = reducedMotion ? 0 : Math.sin(t * 1.5 + idx * 0.9) * 0.018;
      mesh.position.y = THREE.MathUtils.lerp(mesh.position.y, goalY + breathe, 0.1);
      mesh.rotation.y = THREE.MathUtils.lerp(
        mesh.rotation.y,
        exploded ? (idx % 2 === 0 ? 0.35 : -0.35) : 0,
        0.08
      );
    });

    if (outerRingRef.current && !reducedMotion) {
      outerRingRef.current.rotation.z = t * 0.16;
    }
    if (innerRingRef.current && !reducedMotion) {
      innerRingRef.current.rotation.z = -t * 0.24;
    }
    if (haloDotsRef.current && !reducedMotion) {
      haloDotsRef.current.rotation.y = -t * 0.12;
    }
  });

  return (
    <group ref={rootRef}>
      {/* Upper & lower chamfered smoked-obsidian architectural monolith caps */}
      <mesh ref={topCapRef} geometry={geometries.capGeo} material={materials.obsidian} position={[0, 0.94, 0]}>
        <mesh position={[0, 0.27, 0]} material={materials.brightBrass}>
          <cylinderGeometry args={[0.38, 0.42, 0.024, 8]} />
        </mesh>
      </mesh>

      <mesh ref={bottomCapRef} geometry={geometries.capGeo} material={materials.obsidian} position={[0, -0.94, 0]}>
        <mesh position={[0, -0.27, 0]} material={materials.brightBrass}>
          <cylinderGeometry args={[0.42, 0.38, 0.024, 8]} />
        </mesh>
      </mesh>

      {/* Vertical central brass spindle & 4 slim precision structural corner rods */}
      <mesh geometry={geometries.coreSpindleGeo} material={materials.brushedBrass} />
      {pillarOffsets.map((pos, idx) => (
        <mesh
          key={idx}
          geometry={geometries.cornerPillarGeo}
          material={materials.gunmetal}
          position={pos}
        />
      ))}

      {/* 4 suspended engineering strata (Interface, API/Edge, Data/Security, Applied AI) */}
      {[0, 1, 2, 3].map((idx) => (
        <group
          key={idx}
          ref={(el) => {
            strataRefs.current[idx] = el;
          }}
          position={[0, -0.45 + idx * 0.3, 0]}
        >
          <mesh
            geometry={geometries.strataGeo}
            material={idx % 2 === 0 ? materials.smokedGlass : materials.gunmetal}
          />
          {/* Perimeter champagne-brass rim around each stratum */}
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.brightBrass}>
            <torusGeometry args={[0.7, 0.012, 10, 8]} />
          </mesh>
        </group>
      ))}

      {/* Counter-rotating horological brass gimbal rings */}
      <group rotation={[Math.PI * 0.36, 0.25, 0]}>
        <mesh ref={outerRingRef} geometry={geometries.outerRingGeo} material={materials.brushedBrass} />
      </group>
      <group rotation={[-Math.PI * 0.32, -0.35, 0.2]}>
        <mesh ref={innerRingRef} geometry={geometries.innerRingGeo} material={materials.brightBrass} />
      </group>

      {/* 12 precision horological brass index markers orbiting the equatorial plane */}
      <group ref={haloDotsRef}>
        {markerAngles.map((ang, idx) => (
          <mesh
            key={idx}
            position={[Math.cos(ang) * 1.42, 0, Math.sin(ang) * 1.42]}
            material={idx % 3 === 0 ? materials.brightBrass : materials.brushedBrass}
          >
            <boxGeometry args={[idx % 3 === 0 ? 0.08 : 0.035, 0.018, 0.018]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export default function ObsidianMonolithCanvas({
  active = true,
  exploded = false,
  onToggleExplode,
  tier,
  fallbackLabel,
}) {
  const [webglReady, setWebglReady] = useState(true);
  const dragStateRef = useRef({
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    rotX: 0.06,
    rotY: 0.45,
    velX: 0,
    velY: 0,
  });

  useEffect(() => {
    try {
      const testCanvas = document.createElement('canvas');
      const ok = Boolean(
        window.WebGLRenderingContext &&
          (testCanvas.getContext('webgl2') || testCanvas.getContext('webgl'))
      );
      setWebglReady(ok);
    } catch {
      setWebglReady(false);
    }
  }, []);

  const handlePointerDown = (e) => {
    dragStateRef.current.dragging = true;
    dragStateRef.current.moved = false;
    dragStateRef.current.startX = e.clientX;
    dragStateRef.current.startY = e.clientY;
    dragStateRef.current.velX = 0;
    dragStateRef.current.velY = 0;
  };

  const handlePointerMove = (e) => {
    const drag = dragStateRef.current;
    if (!drag.dragging) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) drag.moved = true;
    drag.startX = e.clientX;
    drag.startY = e.clientY;
    drag.rotY += dx * 0.0085;
    drag.rotX += dy * 0.0065;
    drag.velX = dx * 0.0022;
    drag.velY = dy * 0.0018;
  };

  const handlePointerUp = () => {
    const drag = dragStateRef.current;
    if (!drag.dragging) return;
    drag.dragging = false;
    if (!drag.moved && onToggleExplode) {
      onToggleExplode();
    }
  };

  const fallbackNode = (
    <StaticMonolithEmblem
      exploded={exploded}
      onToggleExplode={onToggleExplode}
      label={fallbackLabel}
    />
  );

  if (!webglReady) return fallbackNode;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={fallbackLabel}
      aria-pressed={exploded}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onToggleExplode?.();
        }
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => {
        dragStateRef.current.dragging = false;
      }}
      className="relative w-full h-full cursor-grab active:cursor-grabbing select-none touch-pan-y focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A267]/70 rounded-2xl"
    >
      <WebGLFallbackBoundary fallback={fallbackNode}>
        <Canvas
          frameloop={active ? 'always' : 'demand'}
          dpr={tier?.dpr || [1, 1.5]}
          camera={{ position: [0, 0.35, 6.2], fov: 35, near: 0.1, far: 40 }}
          gl={{
            antialias: !tier?.lowEnd || window.devicePixelRatio < 2,
            alpha: true,
            powerPreference: tier?.lowEnd ? 'default' : 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
          }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', (evt) => {
              evt.preventDefault();
              setWebglReady(false);
            });
          }}
        >
          <OpticalCameraRig />
          <ambientLight intensity={0.45} color="#D8D2C5" />
          <directionalLight position={[4.5, 6, 4.5]} intensity={2.2} color="#F3D8A8" />
          <directionalLight position={[-4.5, -2.5, 3]} intensity={0.95} color="#A8B8C8" />
          <pointLight position={[0, 1.8, 2.8]} intensity={1.4} color="#E6C78E" distance={9} />

          <Environment resolution={tier?.lowEnd ? 128 : 256} frames={1}>
            <Lightformer
              form="rect"
              intensity={2.8}
              color="#F5DFB5"
              scale={[6, 2.4, 1]}
              position={[4, 3.5, 3]}
              target={[0, 0, 0]}
            />
            <Lightformer
              form="rect"
              intensity={1.6}
              color="#B7C8D8"
              scale={[5, 3, 1]}
              position={[-4.5, 1.5, 2]}
              target={[0, 0, 0]}
            />
            <Lightformer
              form="ring"
              intensity={1.2}
              color="#DEC088"
              scale={[4, 4, 1]}
              position={[0, 5, 0]}
              rotation={[Math.PI / 2, 0, 0]}
            />
          </Environment>

          <HorologicalMonolithMesh
            exploded={exploded}
            dragStateRef={dragStateRef}
            reducedMotion={Boolean(tier?.reducedMotion)}
          />

          <ContactShadows
            position={[0, -1.95, 0]}
            frames={1}
            resolution={tier?.lowEnd ? 256 : 384}
            scale={5.2}
            blur={2.4}
            opacity={0.62}
            color="#000000"
          />
        </Canvas>
      </WebGLFallbackBoundary>
    </div>
  );
}
