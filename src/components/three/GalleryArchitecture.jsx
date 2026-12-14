import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { getProjectMood } from '../../lib/cameraPath';
import { clampReelIndex, scrollStore } from '../../lib/scrollStore';

const CORRIDOR_GATES = [
  { z: 5.4, x: -3.25, rotY: 0.12, width: 2.1 },
  { z: 5.4, x: 3.25, rotY: -0.12, width: 2.1 },
  { z: 2.7, x: -3.85, rotY: 0.08, width: 2.35 },
  { z: 2.7, x: 3.85, rotY: -0.08, width: 2.35 },
  { z: 0.1, x: -3.15, rotY: 0.14, width: 2.05 },
  { z: 0.1, x: 3.15, rotY: -0.14, width: 2.05 },
  { z: -2.6, x: -4.2, rotY: 0.06, width: 2.45 },
  { z: -2.6, x: 4.2, rotY: -0.06, width: 2.45 },
];

const CEILING_BAYS = [6.4, 3.2, 0.0, -3.2, -6.4, -9.6, -12.8, -16.0, -19.2];

function GlassGatePanel({ position, rotationY, width }) {
  const height = 5.1;
  const frameT = 0.055;
  const frameD = 0.08;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Smoked Architectural Glass Sheet */}
      <mesh>
        <planeGeometry args={[width - frameT * 2, height - frameT * 2]} />
        <meshPhysicalMaterial
          color="#9cb4d6"
          transparent
          opacity={0.17}
          roughness={0.07}
          metalness={0.22}
          clearcoat={1}
          clearcoatRoughness={0.06}
          envMapIntensity={1.9}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Slim Anodized Dark Bronze-Titanium Perimeter Frame */}
      <mesh position={[0, height / 2, 0]}>
        <boxGeometry args={[width, frameT, frameD]} />
        <meshStandardMaterial color="#1d2027" metalness={0.86} roughness={0.28} />
      </mesh>
      <mesh position={[0, -height / 2, 0]}>
        <boxGeometry args={[width, frameT, frameD]} />
        <meshStandardMaterial color="#1d2027" metalness={0.86} roughness={0.28} />
      </mesh>
      <mesh position={[-width / 2, 0, 0]}>
        <boxGeometry args={[frameT, height, frameD]} />
        <meshStandardMaterial color="#272b34" metalness={0.88} roughness={0.24} />
      </mesh>
      <mesh position={[width / 2, 0, 0]}>
        <boxGeometry args={[frameT, height, frameD]} />
        <meshStandardMaterial color="#272b34" metalness={0.88} roughness={0.24} />
      </mesh>

      {/* Subtle Warm Tungsten Edge Accent Strip on Inner Pillar */}
      <mesh position={[position[0] < 0 ? width / 2 - 0.035 : -width / 2 + 0.035, 0, 0.045]}>
        <boxGeometry args={[0.012, height - 0.4, 0.012]} />
        <meshBasicMaterial color={[1.35, 1.05, 0.72]} toneMapped={false} />
      </mesh>
    </group>
  );
}

export default function GalleryArchitecture({ projects }) {
  const { gl } = useThree();
  const hallLeftLightRef = useRef(null);
  const hallRightLightRef = useRef(null);
  const moodColorRef = useRef(new THREE.Color('#D8A85B'));
  const targetColorRef = useRef(new THREE.Color('#D8A85B'));

  const floorMaps = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy?.() || 4);

    const normalMap = loader.load('/textures/floor-normal.webp');
    normalMap.wrapS = THREE.RepeatWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;
    normalMap.repeat.set(8, 12);
    normalMap.anisotropy = maxAniso;

    const roughnessMap = loader.load('/textures/floor-roughness.webp');
    roughnessMap.wrapS = THREE.RepeatWrapping;
    roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(8, 12);
    roughnessMap.anisotropy = maxAniso;

    return { normalMap, roughnessMap };
  }, [gl]);

  useEffect(() => {
    return () => {
      floorMaps.normalMap.dispose();
      floorMaps.roughnessMap.dispose();
    };
  }, [floorMaps]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const total = projects?.length || 1;
    const idx = clampReelIndex(scrollStore.worksProgress * Math.max(0, total - 1), total);
    const activeProj = projects?.[idx];
    const mood = getProjectMood(activeProj?.id);

    targetColorRef.current.set(mood.lightHex);
    moodColorRef.current.lerp(targetColorRef.current, Math.min(1, dt * 3.8));

    if (hallLeftLightRef.current) {
      hallLeftLightRef.current.color.copy(moodColorRef.current);
    }
    if (hallRightLightRef.current) {
      hallRightLightRef.current.color.copy(moodColorRef.current);
    }
  });

  return (
    <group>
      {/* Atmospheric Distance Fog blending far gallery walls smoothly into dark obsidian */}
      <fog attach="fog" args={['#06070a', 12, 34]} />

      {/* Station 1 Atrium Lighting: Midnight Sapphire Architectural Fill + Warm Tungsten Key */}
      <ambientLight intensity={0.11} color="#9bb0d0" />
      <pointLight position={[-4.5, 2.8, 5.2]} intensity={8} distance={15} color="#2858a8" />
      <pointLight position={[4.5, 2.5, 4.4]} intensity={6.5} distance={14} color="#d9a464" />

      {/* Station 2 Main Cinema Hall Dynamic Mood Spotlights */}
      <pointLight
        ref={hallLeftLightRef}
        position={[-5.0, 2.5, -7.2]}
        intensity={28}
        distance={22}
        color="#F2C172"
      />
      <pointLight
        ref={hallRightLightRef}
        position={[5.0, 2.3, -8.8]}
        intensity={24}
        distance={22}
        color="#F2C172"
      />

      {/* Station 5 Sanctuary Chamber Warm Molten Tungsten + Cool Sapphire Rim */}
      <pointLight position={[0, 2.5, -17.4]} intensity={20} distance={18} color="#e8a454" />
      <pointLight position={[-4.5, 1.8, -19.0]} intensity={8} distance={14} color="#2b5599" />

      {/* Real-Time Wet Mirror Obsidian Stone Floor (CC0 Poly Haven Normal Map) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.75, -7.5]}>
        <planeGeometry args={[46, 56]} />
        <MeshReflectorMaterial
          resolution={512}
          blur={[140, 36]}
          mixBlur={0.48}
          mixStrength={2.8}
          roughness={0.18}
          metalness={0.86}
          depthScale={0.45}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.35}
          color="#020305"
          normalMap={floorMaps.normalMap}
          normalScale={[0.09, 0.09]}
          roughnessMap={floorMaps.roughnessMap}
          mirror={0.84}
        />
      </mesh>

      {/* Architectural Dark Matte Side Gallery Walls */}
      <mesh position={[-8.6, 1.4, -7.5]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[52, 7.5]} />
        <meshStandardMaterial color="#090b0f" roughness={0.86} metalness={0.18} />
      </mesh>
      <mesh position={[8.6, 1.4, -7.5]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[52, 7.5]} />
        <meshStandardMaterial color="#090b0f" roughness={0.86} metalness={0.18} />
      </mesh>

      {/* Twin Staggered Rows of Tall Architectural Glass Corridor Partitions */}
      {CORRIDOR_GATES.map((gate, i) => (
        <GlassGatePanel
          key={`gate-${i}`}
          position={[gate.x, 0.8, gate.z]}
          rotationY={gate.rotY}
          width={gate.width}
        />
      ))}

      {/* Recessed Architectural Ceiling Ribs & Blooming Linear Light Strips */}
      {CEILING_BAYS.map((zPos, i) => {
        const isSapphireBay = i % 2 === 0;
        const lightColor = isSapphireBay ? [1.25, 1.55, 2.25] : [2.1, 1.72, 1.25];
        return (
          <group key={`ceiling-${zPos}`} position={[0, 3.35, zPos]}>
            {/* Dark structural ceiling beam */}
            <mesh position={[0, 0.14, 0]}>
              <boxGeometry args={[17.5, 0.24, 0.28]} />
              <meshStandardMaterial color="#0b0d11" roughness={0.7} metalness={0.45} />
            </mesh>
            {/* Left & Right recessed linear LED tubes catching selective Bloom */}
            <mesh position={[-3.2, 0, 0]}>
              <boxGeometry args={[1.4, 0.032, 0.045]} />
              <meshBasicMaterial color={lightColor} toneMapped={false} />
            </mesh>
            <mesh position={[3.2, 0, 0]}>
              <boxGeometry args={[1.4, 0.032, 0.045]} />
              <meshBasicMaterial color={lightColor} toneMapped={false} />
            </mesh>
            {/* Subtle floor expansion-joint metallic line directly beneath ceiling bay */}
            <mesh position={[0, -5.095, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[14.5, 0.014]} />
              <meshBasicMaterial color="#2a2f3a" transparent opacity={0.45} />
            </mesh>
          </group>
        );
      })}

      {/* Sanctuary Portal Side Columns framing Station 5 with Warm Tungsten Edge Lines */}
      <group position={[-4.05, 0.85, -19.0]}>
        <mesh>
          <boxGeometry args={[0.3, 5.2, 0.3]} />
          <meshStandardMaterial color="#14171d" metalness={0.88} roughness={0.24} />
        </mesh>
        <mesh position={[0.16, 0, 0.14]}>
          <boxGeometry args={[0.02, 4.9, 0.02]} />
          <meshBasicMaterial color={[1.85, 1.32, 0.72]} toneMapped={false} />
        </mesh>
      </group>
      <group position={[4.05, 0.85, -19.0]}>
        <mesh>
          <boxGeometry args={[0.3, 5.2, 0.3]} />
          <meshStandardMaterial color="#14171d" metalness={0.88} roughness={0.24} />
        </mesh>
        <mesh position={[-0.16, 0, 0.14]}>
          <boxGeometry args={[0.02, 4.9, 0.02]} />
          <meshBasicMaterial color={[1.85, 1.32, 0.72]} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}
